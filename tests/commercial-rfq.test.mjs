import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
let pg;
const buyer='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',admin='33333333-3333-4333-8333-333333333333',pending='44444444-4444-4444-8444-444444444444';
const call=async(actor,body)=>{await pg.query("select set_config('test.uid',$1,false)",[actor]);return (await pg.query('select commercial_rfq_api($1::jsonb) data',[JSON.stringify(body)])).rows[0].data;};
const convert=async(actor,id,shipping)=>{await pg.query("select set_config('test.uid',$1,false)",[actor]);return (await pg.query('select convert_commercial_rfq($1::uuid,$2::jsonb) data',[id,JSON.stringify(shipping)])).rows[0].data;};
const terms=()=>({currency:'JPY',payment_method:'bank_transfer',import_duties_responsibility:'Fixture importer confirms duties',insurance_terms:'Fixture insurance terms confirmed',freight_amount:600,tax_amount:0,incoterm:'FCA',incoterm_version:'2020',named_place:'Warehouse example, Japan',exporter:'Example exporter',importer:'Example buyer',payment_terms:'Buyer-approved test terms',lead_time:'Supplier-confirmed test lead time',checks:Object.fromEntries(['supply','freight','regulatory','tax','payment'].map(k=>[k,{confirmed:true,evidence:`fixture evidence ${k}`}]))});
const shipping={countryCode:'KR',country:'South Korea',recipient:'Buyer',phone:'+821000000000',addressLine1:'1 Test Street',city:'Seoul',zipCode:'12345'};
const request=(overrides={})=>({action:'request',key:crypto.randomUUID(),destination:'KR',note:'Test fixture RFQ',items:[{product_id:1,quantity:2,set_option_id:'SET'}],...overrides});
async function draft(r,expected=0,overrides={}){return call(admin,{action:'draft',rfq_id:r.rfq_id,expected_revision:expected,prices:[{product_id:1,set_option_id:'SET',unit_price:1200,supply_reference:'fixture reference'}],terms:terms(),expires_at:new Date(Date.now()+3600000).toISOString(),...overrides});}
async function issued(overrides={}){const r=await call(buyer,request());const q=await draft(r,0,overrides);await call(admin,{action:'issue',rfq_id:r.rfq_id,quotation_id:q.quotation_id});return {...r,...q};}
before(async()=>{
 pg=new PGlite();await pg.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table members(id uuid primary key,auth_id uuid,status text,is_admin boolean,company_name text,email text);
 insert into members values('${buyer}','${buyer}','approved',false,'Buyer Co','buyer@example.test'),('${other}','${other}','approved',false,'Other','other@example.test'),('${admin}','${admin}','approved',true,'Staff','staff@example.test'),('${pending}','${pending}','pending',false,'Pending','pending@example.test');
 grant usage on schema auth to authenticated;grant select on members to authenticated;alter table members enable row level security;create policy member_own on members using(auth_id=auth.uid());
 create function is_admin() returns boolean language sql security definer as $$select exists(select 1 from members where auth_id=auth.uid() and is_admin)$$;
 create table products(id bigint primary key,name text,brand text,image text,status text,set_options jsonb,stock integer,cost_price integer);
 insert into products values(1,'Server product','Example','test.jpg','active','[{"id":"SET","unitsPerSet":3,"description":"Three pieces","supplierCost":999}]',1000,999);
 create table orders(id text primary key,member_id uuid,member_name text,subtotal integer,vat integer,total integer,status text,date date,notes text,shipping_address jsonb,payment_method text,payment_status text,payment_provider text,charge_currency text,charge_amount numeric,fx_rate numeric,shipping_fee integer,incoterms text,ship_to_country text);
 create table order_items(id bigint generated always as identity,order_id text,product_snapshot jsonb,quantity integer,set_option jsonb);
 `);await pg.exec(await fs.readFile(new URL('../supabase/migrations/20261107_commercial_rfq.sql',import.meta.url),'utf8'));
});
after(async()=>pg?.close());
test('RFQ requests use authoritative safe snapshots, bind retries and reject unapproved/foreign actors',async()=>{
 const body=request();const r=await call(buyer,body);assert.equal((await call(buyer,body)).rfq_id,r.rfq_id);
 await assert.rejects(call(buyer,{...body,destination:'US'}),/RFQ_IDEMPOTENCY_CONFLICT/);
 await assert.rejects(call(pending,request()),/RFQ_MEMBER_NOT_APPROVED/);
 await assert.rejects(call('',request()),/RFQ_UNAUTHORIZED/);
 const mine=await call(buyer,{action:'snapshot',rfq_id:r.rfq_id});const line=mine.rfqs[0].lines[0];assert.equal(line.product_snapshot.name,'Server product');assert.equal(line.units_per_set,3);assert.ok(!JSON.stringify(line).includes('999'));assert.ok(!JSON.stringify(line).includes('supplierCost'));
 assert.equal((await call(other,{action:'snapshot',rfq_id:r.rfq_id})).rfqs.length,0);
 await assert.rejects(call(other,{action:'accept',rfq_id:r.rfq_id,quotation_id:crypto.randomUUID()}),/RFQ_NOT_FOUND/);
 await assert.rejects(call(buyer,{action:'snapshot',admin:true}),/RFQ_FORBIDDEN/);
 await assert.rejects(call(buyer,{action:'review',rfq_id:r.rfq_id}),/RFQ_FORBIDDEN/);
 for(const items of [[],[{product_id:1,quantity:0}],[{product_id:1,quantity:1,set_option_id:'missing'}],[{product_id:1,quantity:1},{product_id:1,quantity:1}]])await assert.rejects(call(buyer,request({items})),/RFQ_/);
});
test('drafts stay private, issuance requires evidence, exact revision and confirmed integer JPY amounts',async()=>{
 const r=await call(buyer,request());const incomplete=terms();incomplete.checks.freight={confirmed:false,evidence:''};const q=await draft(r,0,{terms:incomplete});
 assert.equal((await call(buyer,{action:'snapshot',rfq_id:r.rfq_id})).rfqs[0].quotations.length,0);
 await assert.rejects(call(admin,{action:'issue',rfq_id:r.rfq_id,quotation_id:q.quotation_id}),/RFQ_TERMS_PENDING:freight/);
 await assert.rejects(draft(r,0),/RFQ_REVISION_CONFLICT/);
 const revised=await draft(r,1);await call(admin,{action:'issue',rfq_id:r.rfq_id,quotation_id:revised.quotation_id});
 const view=(await call(buyer,{action:'snapshot',rfq_id:r.rfq_id})).rfqs[0];assert.equal(view.quotations[0].subtotal,2400);assert.equal(view.quotations[0].total,3000);
 await assert.rejects(pg.query('update commercial_quotations set total=1 where id=$1',[revised.quotation_id]),/RFQ_ISSUED_IMMUTABLE/);
 await assert.rejects(draft(r,2,{prices:[{product_id:1,set_option_id:'SET',unit_price:1.2}]}),/RFQ_INVALID_JPY_PRICE/);
 const invalid=await draft(r,2,{terms:{...terms(),freight_amount:-1}});await assert.rejects(call(admin,{action:'issue',rfq_id:r.rfq_id,quotation_id:invalid.quotation_id}),/RFQ_INVALID_CHARGES/);
});
test('an issued revision is superseded safely; expired and stale quotations cannot be accepted',async()=>{
 const r=await issued();const revised=await draft(r,1);
 await assert.rejects(call(buyer,{action:'accept',rfq_id:r.rfq_id,quotation_id:r.quotation_id}),/RFQ_REVISION_CONFLICT/);
 await call(admin,{action:'issue',rfq_id:r.rfq_id,quotation_id:revised.quotation_id});
 assert.equal((await pg.query('select status from commercial_quotations where id=$1',[r.quotation_id])).rows[0].status,'superseded');
 const expired=await call(buyer,request());const q=await draft(expired,0,{expires_at:'2020-01-01T00:00:00Z'});await assert.rejects(call(admin,{action:'issue',rfq_id:expired.rfq_id,quotation_id:q.quotation_id}),/RFQ_EXPIRED/);
 await call(buyer,{action:'accept',rfq_id:r.rfq_id,quotation_id:revised.quotation_id});
 assert.equal((await call(buyer,{action:'accept',rfq_id:r.rfq_id,quotation_id:revised.quotation_id})).reused,true);
 await assert.rejects(draft(r,2),/RFQ_STATE_CONFLICT/);
 await assert.rejects(pg.query("update commercial_quotations set terms='{}' where id=$1",[revised.quotation_id]),/RFQ_ISSUED_IMMUTABLE/);
});
test('accepted RFQ converts once with immutable quoted money, ownership, destination and atomic stock reservation',async()=>{
 const r=await issued();await call(buyer,{action:'accept',rfq_id:r.rfq_id,quotation_id:r.quotation_id});
 const stockBefore=(await pg.query('select stock from products where id=1')).rows[0].stock;
 await assert.rejects(convert(other,r.quotation_id,shipping),/RFQ_NOT_FOUND/);
 await assert.rejects(convert(buyer,r.quotation_id,{...shipping,countryCode:'US'}),/RFQ_DESTINATION_MISMATCH/);
 const order=await convert(buyer,r.quotation_id,shipping);assert.equal(order.total,3000);assert.equal(order.charge_amount,3000);assert.equal((await pg.query('select stock from products where id=1')).rows[0].stock,stockBefore-6);
 assert.equal((await convert(buyer,r.quotation_id,shipping)).order_id,order.order_id);assert.equal((await pg.query('select stock from products where id=1')).rows[0].stock,stockBefore-6);
 const stored=(await pg.query('select * from orders where id=$1',[order.order_id])).rows[0];assert.equal(stored.payment_status,'unpaid');assert.equal(stored.rfq_acceptance.total,3000);assert.equal(stored.subtotal+stored.vat+stored.shipping_fee,stored.total);
 const item=(await pg.query('select * from order_items where order_id=$1',[order.order_id])).rows[0];assert.equal(item.product_snapshot.wholesalePrice,1200);assert.equal(item.set_option.wholesalePrice,1200);assert.ok(!JSON.stringify(item).includes('supplierCost'));
 await assert.rejects(pg.query('update orders set total=1 where id=$1',[order.order_id]),/RFQ_ORDER_IMMUTABLE/);
});
test('option changes and insufficient stock roll back conversion and reserve no orphan order',async()=>{
 const r=await issued();await call(buyer,{action:'accept',rfq_id:r.rfq_id,quotation_id:r.quotation_id});
 await pg.exec('update products set stock=1 where id=1');await assert.rejects(convert(buyer,r.quotation_id,shipping),/RFQ_INSUFFICIENT_STOCK/);
 assert.equal((await pg.query('select count(*) n from orders where rfq_quotation_id=$1',[r.quotation_id])).rows[0].n,0);
 await pg.exec(`update products set stock=1000,set_options='[{"id":"SET","unitsPerSet":4}]' where id=1`);await assert.rejects(convert(buyer,r.quotation_id,shipping),/RFQ_OPTION_CHANGED/);
 assert.equal((await pg.query('select stock from products where id=1')).rows[0].stock,1000);
 await pg.exec(`update products set set_options='[{"id":"SET","unitsPerSet":3}]' where id=1`);
});
test('table grants and RLS deny buyer writes and another buyer quotations',async()=>{
 const r=await issued();await pg.query("select set_config('test.uid',$1,false)",[other]);await pg.exec('set role authenticated');
 try{assert.equal((await pg.query('select count(*) n from commercial_quotations where rfq_id=$1',[r.rfq_id])).rows[0].n,0);await assert.rejects(pg.exec("update commercial_quotations set status='accepted'"),/permission denied/);}finally{await pg.exec('reset role');}
 await pg.exec('set role anon');try{await assert.rejects(pg.query("select commercial_rfq_api('{\"action\":\"snapshot\"}')"),/permission denied/);}finally{await pg.exec('reset role');}
});
