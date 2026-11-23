import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
let pg;
const admin='11111111-1111-4111-8111-111111111111',buyer='22222222-2222-4222-8222-222222222222';
const supplier='33333333-3333-4333-8333-333333333333',internal='44444444-4444-4444-8444-444444444444';
const run=async(actor,sql,args=[])=>{await pg.query("select set_config('test.uid',$1,false)",[actor]);return pg.query(sql,args);};
const receive=async(po,lines,key=crypto.randomUUID(),actor=admin)=>(await run(actor,'select receive_purchase_order($1,$2::jsonb,$3) data',[po,JSON.stringify(lines),key])).rows[0].data;
const generate=async(id,actor=admin)=>(await run(actor,'select generate_purchase_orders($1) n',[id])).rows[0].n;
async function fixture(status='accepted') {const po=crypto.randomUUID(),a=crypto.randomUUID(),b=crypto.randomUUID();await pg.query('insert into purchase_orders(id,order_id,supplier_id,status) values($1,$2,$3,$4)',[po,'sales',supplier,status]);await pg.query("insert into purchase_order_items(id,purchase_order_id,product_name,qty,unit_cost) values($1,$3,'A',10,100),($2,$3,'B',5,200)",[a,b,po]);return {po,a,b};}
before(async()=>{
 pg=new PGlite();await pg.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table members(id uuid primary key,auth_id uuid,is_admin boolean);insert into members values('${admin}','${admin}',true),('${buyer}','${buyer}',false);
 create function is_admin() returns boolean language sql security definer as $$select exists(select 1 from members where auth_id=auth.uid() and is_admin)$$;
 create table products(id bigint primary key,stock integer);insert into products values(1,100),(2,100);
 create table orders(id text primary key,status text);insert into orders values('sales','pending');
 create table order_items(id bigint generated always as identity,order_id text,product_snapshot jsonb,set_option jsonb,quantity integer);
 create table suppliers(id uuid primary key,name text,status text,is_internal boolean);insert into suppliers values('${supplier}','Supplier','active',false),('${internal}','Held stock','active',true);
 create table product_supply(product_id bigint primary key,supplier_id uuid,cost_price numeric);insert into product_supply values(1,'${supplier}',100);
 create table smily_price_rules(product_id bigint);
 create table purchase_orders(id uuid primary key default gen_random_uuid(),order_id text,supplier_id uuid,status text default 'draft' constraint purchase_orders_status_check check(status in('draft','sent','accepted','received','cancelled')),received_at timestamptz,unique(order_id,supplier_id));
 create table purchase_order_items(id uuid primary key default gen_random_uuid(),purchase_order_id uuid,product_id bigint,product_name text,set_label text,qty integer,qty_received integer,unit_cost numeric);
 `);await pg.exec(await fs.readFile(new URL('../supabase/migrations/20261108_atomic_receiving.sql',import.meta.url),'utf8'));
});
after(async()=>pg?.close());
test('partial receipts append deltas atomically, retry once, and close only fully received lines',async()=>{
 const {po,a,b}=await fixture();const key=crypto.randomUUID(),partial=[{item_id:a,qty:4},{item_id:b,qty:0}];const first=await receive(po,partial,key);assert.equal(first.status,'partially_received');assert.equal((await receive(po,partial,key)).receipt_id,first.receipt_id);
 await assert.rejects(receive(po,[{item_id:a,qty:5},{item_id:b,qty:0}],key),/RECEIPT_IDEMPOTENCY_CONFLICT/);
 assert.equal((await pg.query('select count(*) n from purchase_receipt_lines where receipt_id=$1',[first.receipt_id])).rows[0].n,1);
 const done=await receive(po,[{item_id:a,qty:10},{item_id:b,qty:5}]);assert.equal(done.status,'received');const ledger=(await pg.query('select sum(received_delta) n from purchase_receipt_lines where item_id=$1',[a])).rows[0].n;assert.equal(Number(ledger),10);
 assert.equal((await pg.query('select stock from products where id=1')).rows[0].stock,100);
});
test('foreign lines, overreceipt, decreases, empty quantities and unauthorized calls leave no partial state',async()=>{
 // Isolate supplier uniqueness by using a distinct order identity for each test PO.
 await pg.exec("update purchase_orders set order_id='finished' where order_id='sales'");
 const {po,a,b}=await fixture();
 const invalids=[[{item_id:a,qty:4},{item_id:b,qty:6}],[{item_id:a,qty:4},{item_id:crypto.randomUUID(),qty:1}],[{item_id:a,qty:4},{item_id:a,qty:2}],[{item_id:a,qty:4},{item_id:b,qty:1.5}]];
 for(const lines of invalids)await assert.rejects(receive(po,lines),/RECEIPT_/);
 assert.equal((await pg.query('select count(*) n from purchase_receipts where purchase_order_id=$1',[po])).rows[0].n,0);assert.equal((await pg.query('select qty_received from purchase_order_items where id=$1',[a])).rows[0].qty_received,null);
 await assert.rejects(receive(po,[{item_id:a,qty:4},{item_id:b,qty:0}],crypto.randomUUID(),buyer),/ADMIN_ONLY/);
 await receive(po,[{item_id:a,qty:4},{item_id:b,qty:0}]);await assert.rejects(receive(po,[{item_id:a,qty:3},{item_id:b,qty:1}]),/RECEIPT_CANNOT_DECREASE/);
 await assert.rejects(pg.query('update purchase_order_items set qty_received=10 where id=$1',[a]),/RECEIPT_RPC_REQUIRED/);
 await assert.rejects(pg.query("update purchase_orders set status='received' where id=$1",[po]),/RECEIPT_RPC_REQUIRED/);
});
test('unmapped and paused suppliers are explicit exceptions; internal stock and PO retries remain distinct',async()=>{
 await pg.exec(`insert into orders values('unmapped','pending'),('paused','pending'),('internal','pending'),('mapped','pending'),('closed','cancelled');
 insert into order_items(order_id,product_snapshot,quantity) values('unmapped','{"id":2,"name":"Unmapped"}',1),('paused','{"id":1,"name":"Paused"}',1),('internal','{"id":2,"name":"Internal"}',1),('mapped','{"id":1,"name":"Mapped"}',2);`);
 await assert.rejects(generate('unmapped'),/SUPPLY_UNMAPPED/);
 await pg.query("update suppliers set status='paused' where id=$1",[supplier]);await assert.rejects(generate('paused'),/SUPPLY_PAUSED/);assert.equal((await pg.query("select count(*) n from purchase_orders where order_id='paused'")).rows[0].n,0);
 await pg.query("update suppliers set status='active' where id=$1",[supplier]);await pg.query('insert into product_supply values(2,$1,100)',[internal]);assert.equal(await generate('internal'),0);assert.equal(await generate('mapped'),1);assert.equal(await generate('mapped'),0);
 await assert.rejects(generate('closed'),/SUPPLY_ORDER_CLOSED/);await assert.rejects(generate('mapped',buyer),/ADMIN_ONLY/);
});
