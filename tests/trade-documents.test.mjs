import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
let pg;
const buyer='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',admin='33333333-3333-4333-8333-333333333333';
const accepted={destination:'KR',quotation_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',revision:1,terms:{currency:'JPY',payment_method:'bank_transfer',import_duties_responsibility:'Fixture importer confirms duties',insurance_terms:'Fixture insurance terms confirmed',freight_amount:600,tax_amount:0,incoterm:'FCA',incoterm_version:'2020',named_place:'Verified warehouse',exporter:'Issuer Co',importer:'Buyer Co',payment_terms:'Verified terms'},lines:[{product_id:1,quantity:2,set_option_id:'SET',units_per_set:3,unit_price:1200,product_snapshot:{id:1,name:'Frozen goods',brand:'Example'},set_option:{id:'SET',unitsPerSet:3}}]};
const data=()=>({issue_date:'2026-10-19',shipment_date:'2026-10-20',shipment_reference:'FIXTURE-SHIPMENT',issuer:{legal_name:'Issuer Co',address:'Verified issuer address',country_code:'JP',registration_number:'TEST-REG'},consignee:{legal_name:'Buyer Co',address:'Verified consignee address',country_code:'KR'},review:{confirmed:true,evidence:'fixture legal review reference'},lines:[{product_id:1,set_option_id:'SET',hs_code:'330499',country_of_origin:'JP',net_weight_kg:0.8,gross_weight_kg:1,cartons:1,classification_evidence:'fixture HS evidence',origin_evidence:'fixture origin evidence',weight_evidence:'fixture weighing record',packaging_evidence:'fixture packing record'}]});
const call=async(actor,body)=>{await pg.query("select set_config('test.uid',$1,false)",[actor]);return (await pg.query('select commercial_trade_document_api($1::jsonb) data',[JSON.stringify(body)])).rows[0].data;};
const draft=(kind='proforma',expected=0,overrides={})=>call(admin,{action:'draft',order_id:'ORDER-1',kind,expected_revision:expected,document_number:`FIXTURE-${kind}`,data:data(),...overrides});
const issue=id=>call(admin,{action:'issue',document_id:id});
before(async()=>{pg=new PGlite();await pg.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table members(id uuid primary key,auth_id uuid,status text,is_admin boolean);insert into members values('${buyer}','${buyer}','approved',false),('${other}','${other}','approved',false),('${admin}','${admin}','approved',true);
 create function is_admin() returns boolean language sql security definer as $$select exists(select 1 from members where auth_id=auth.uid() and is_admin)$$;
 create table orders(id text primary key,member_id uuid,member_name text,date date,status text,subtotal integer,vat integer,shipping_fee integer,total integer,charge_currency text,charge_amount numeric,shipping_address jsonb,rfq_acceptance jsonb);
 create table order_items(id bigint generated always as identity,order_id text,product_snapshot jsonb,quantity integer,set_option jsonb);
 grant usage on schema auth to authenticated;grant select on members,orders to authenticated;alter table members enable row level security;create policy member_own on members using(auth_id=auth.uid());alter table orders enable row level security;create policy order_own on orders using(member_id=auth.uid());
 `);await pg.query("insert into orders values('ORDER-1',$1,'Buyer Co','2026-10-19','pending',2400,0,600,3000,'JPY',3000,'{\"countryCode\":\"KR\",\"addressLine1\":\"Frozen delivery address\"}',$2)",[buyer,JSON.stringify(accepted)]);await pg.query("insert into orders values('LEGACY',$1,'Buyer Co','2026-10-19','pending',2400,0,600,3000,'JPY',3000,'{}',null)",[buyer]);await pg.exec("insert into order_items(order_id,product_snapshot,quantity) values('ORDER-1','{\"id\":999,\"name\":\"Tampered later item\",\"wholesalePrice\":1}',1)");await pg.exec(await fs.readFile(new URL('../supabase/migrations/20261110_trade_documents.sql',import.meta.url),'utf8'));});
after(async()=>pg?.close());
test('trade documents freeze accepted RFQ facts, hide drafts and reject buyer authoring',async()=>{
 await assert.rejects(call(buyer,{action:'draft',order_id:'ORDER-1'}),/TRADE_FORBIDDEN/);await assert.rejects(call(admin,{action:'draft',order_id:'LEGACY',kind:'proforma'}),/TRADE_ACCEPTED_RFQ_REQUIRED/);
 const d=await draft();assert.equal((await call(buyer,{action:'snapshot'})).documents.length,0);const view=(await call(admin,{action:'snapshot',admin:true,document_id:d.document_id})).documents[0];assert.equal(view.order_snapshot.items[0].product_snapshot.name,'Frozen goods');assert.equal(view.order_snapshot.items[0].quantity,2);assert.equal(view.order_snapshot.items[0].product_snapshot.wholesalePrice,1200);assert.ok(!JSON.stringify(view.order_snapshot).includes('Tampered'));
 await issue(d.document_id);const buyerDoc=(await call(buyer,{action:'snapshot',document_id:d.document_id})).documents[0];assert.equal(buyerDoc.document_number,'FIXTURE-proforma');assert.equal(buyerDoc.order_snapshot.order.total,3000);assert.equal((await call(other,{action:'snapshot'})).documents.length,0);await assert.rejects(call(buyer,{action:'snapshot',admin:true}),/TRADE_FORBIDDEN/);
 assert.equal((await issue(d.document_id)).reused,true);await assert.rejects(pg.query("update commercial_trade_documents set data='{}' where id=$1",[d.document_id]),/TRADE_ISSUED_IMMUTABLE/);await assert.rejects(pg.query('delete from commercial_trade_documents where id=$1',[d.document_id]),/TRADE_ISSUED_IMMUTABLE/);
});
test('unknown identity, HS, origin, weights, packaging or review block issue and preserve draft',async()=>{
 let revision=1;
 const invalids=[d=>d.issuer.address='UNKNOWN',d=>d.lines[0].hs_code='',d=>d.lines[0].country_of_origin='UNKNOWN',d=>d.lines[0].gross_weight_kg=0.1,d=>d.lines[0].cartons=0,d=>d.review.confirmed=false,d=>d.lines[0].origin_evidence='UNKNOWN',d=>d.consignee.country_code='US',d=>d.issuer.legal_name='Different company'];
 for(const mutate of invalids){const body=data();mutate(body);const d=await draft('proforma',revision,{data:body});revision++;await assert.rejects(issue(d.document_id),/TRADE_/);assert.equal((await pg.query('select status from commercial_trade_documents where id=$1',[d.document_id])).rows[0].status,'draft');}
});
test('new document revisions use CAS, issued revisions remain immutable and all three kinds reconcile',async()=>{
 await assert.rejects(draft('proforma',0),/TRADE_REVISION_CONFLICT/);
 const current=(await pg.query("select max(revision) revision from commercial_trade_documents where kind='proforma'")).rows[0].revision;const latest=await draft('proforma',current);await issue(latest.document_id);
 for(const kind of ['commercial_invoice','packing_list']){const d=await draft(kind);await issue(d.document_id);const snapshot=(await call(buyer,{action:'snapshot',document_id:d.document_id})).documents[0].order_snapshot;assert.equal(snapshot.order.subtotal+snapshot.order.vat+snapshot.order.shipping_fee,snapshot.order.total);}
 const oldDraft=(await pg.query("select id from commercial_trade_documents where kind='proforma' and status='draft' order by revision limit 1")).rows[0].id;await assert.rejects(issue(oldDraft),/TRADE_REVISION_CONFLICT/);
});
test('RLS and grants protect foreign documents and prevent direct buyer writes',async()=>{
 await pg.query("select set_config('test.uid',$1,false)",[other]);await pg.exec('set role authenticated');try{assert.equal((await pg.query('select count(*) n from commercial_trade_documents')).rows[0].n,0);await assert.rejects(pg.exec("update commercial_trade_documents set status='issued'"),/permission denied/);}finally{await pg.exec('reset role');}
});
