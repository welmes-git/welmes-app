import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { interpretEvent } from '../server/webhook.mjs';

async function fixture() {
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table members(id uuid,auth_id uuid,is_admin boolean);
 insert into members values('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',true);
 create table orders(id text primary key,status text,payment_status text,payment_provider text default 'paypal',payment_reference text,charge_amount numeric,charge_currency text,paid_amount numeric,paid_currency text,paid_at timestamptz,payment_error text,dispute_status text,dispute_reason text,disputed_at timestamptz);
 create table order_items(order_id text,quantity integer,product_snapshot jsonb,set_option jsonb);
 create table products(id integer primary key,stock integer);
 insert into products values(7,8);
 insert into orders(id,status,payment_status,charge_amount,charge_currency,paid_amount,paid_currency,payment_reference) values('O','processing','paid',100,'JPY',100,'JPY','CAP');
 insert into order_items values('O',1,'{"id":7}','{"unitsPerSet":2,"sourcePrice":50,"wholesalePrice":100}');`);
 await db.exec(await fs.readFile(new URL('../supabase/migrations/20261004_paypal_webhooks.sql',import.meta.url),'utf8'));
 const secure=await fs.readFile(new URL('../supabase/migrations/20260926_secure_checkout.sql',import.meta.url),'utf8');
 await db.exec(secure.match(/create or replace function public\.cancel_unpaid_order[\s\S]*?\n\$\$;/)[0]);
 await db.exec(await fs.readFile(new URL('../supabase/migrations/20261105_payment_integrity.sql',import.meta.url),'utf8'));
 return db;
}
const refund=(id,amount=1,currency='JPY',status='COMPLETED')=>({id:'EV-'+id,event_type:'PAYMENT.CAPTURE.REFUNDED',create_time:'2026-10-19T01:00:00Z',resource:{id,amount:{value:String(amount),currency_code:currency},status,links:[{rel:'up',href:'https://api.paypal.com/v2/payments/captures/CAP'}]}});
const dispute=(id,status,time)=>({id,event_type:'CUSTOMER.DISPUTE.'+(status==='open'?'CREATED':'RESOLVED'),create_time:time,resource:{dispute_id:'D',disputed_transactions:[{seller_transaction_id:'CAP'}],...(status==='open'?{}:{dispute_outcome:{outcome_code:status==='won'?'RESOLVED_SELLER_FAVOUR':'RESOLVED_BUYER_FAVOUR'}})}});
const apply=async(db,event)=>(await db.query('select apply_paypal_webhook_event($1,$2) as result',[JSON.stringify(event),JSON.stringify(interpretEvent(event))])).rows[0].result;
const order=async db=>(await db.query("select * from orders where id='O'")).rows[0];

test('partial refunds record exact provider amounts, preserve fulfilment/stock and block shipping',async()=>{
 const db=await fixture();try{
  assert.equal((await db.query('select set_option from order_items')).rows[0].set_option.sourcePrice,undefined);
  assert.equal((await apply(db,refund('R1'))).outcome,'partially_refunded');
  let o=await order(db);assert.equal(o.payment_status,'paid');assert.equal(o.status,'processing');assert.equal(o.refunded_amount,'1');assert.equal(o.payment_review_required,true);
  assert.equal((await db.query('select stock from products')).rows[0].stock,8);
  await assert.rejects(db.query("update orders set status='shipped' where id='O'"),/PAYMENT_REVIEW_REQUIRED/);
  assert.equal((await apply(db,refund('R1'))).duplicate,true);
  assert.equal((await apply(db,{...refund('R1'),id:'DIFFERENT-EVENT'})).outcome,'already_refunded');
  assert.equal((await order(db)).refunded_amount,'1');
  assert.equal((await apply(db,refund('R2',99))).outcome,'refunded');
  o=await order(db);assert.equal(o.payment_status,'refunded');assert.equal(o.status,'cancelled');assert.equal(o.refunded_amount,'100');
  assert.equal((await db.query('select stock from products')).rows[0].stock,10);
  await apply(db,refund('R2',99));assert.equal((await db.query('select stock from products')).rows[0].stock,10);
 }finally{await db.close();}
});

test('currency mismatch, excess totals, missing reference/status and refund identity conflicts roll back atomically',async()=>{
 const db=await fixture();try{
  for(const event of [refund('BAD-CURRENCY',1,'USD'),refund('TOO-MUCH',101),refund('NO-STATUS',1,'JPY',''),{...refund('NO-LINK'),resource:{...refund('NO-LINK').resource,links:[]}}]){
   await assert.rejects(apply(db,event));
   assert.equal((await db.query('select event_id from paypal_webhook_events where event_id=$1',[event.id])).rows.length,0);
  }
  await apply(db,refund('R1',5));
  await assert.rejects(apply(db,{...refund('R1',6),id:'OTHER-EVENT'}),/REFUND_DETAILS_MISMATCH/);
  assert.equal((await order(db)).refunded_amount,'5');
  assert.equal((await db.query('select count(*) from paypal_refunds')).rows[0].count,1);
 }finally{await db.close();}
});

test('pending refunds do not count as refunded; completion by a new event counts once',async()=>{
 const db=await fixture();try{
  await apply(db,refund('R',10,'JPY','PENDING'));assert.equal((await order(db)).refunded_amount,'0');
  await apply(db,{...refund('R',10),id:'COMPLETED-EVENT'});assert.equal((await order(db)).refunded_amount,'10');
  await apply(db,{...refund('R',10,'JPY','PENDING'),id:'OLD-PENDING'});assert.equal((await order(db)).refunded_amount,'10');
 }finally{await db.close();}
});

test('dispute delivery ordering cannot reopen a resolved dispute and independent disputes remain held',async()=>{
 const db=await fixture();try{
  const resolved=dispute('RESOLVED','won','2026-10-19T02:00:00Z');await apply(db,resolved);
  assert.equal((await apply(db,dispute('OLD','open','2026-10-19T01:00:00Z'))).outcome,'stale_dispute_ignored');
  assert.equal((await order(db)).dispute_status,'won');
  await apply(db,dispute('SAME-TIME','open','2026-10-19T02:00:00Z'));assert.equal((await order(db)).dispute_status,'won');
  const reopened=await apply(db,dispute('NEW-OPEN','open','2026-10-19T03:00:00Z'));assert.equal(reopened.outcome,'dispute_requires_reconciliation');assert.equal((await order(db)).payment_review_required,true);
  const second=dispute('SECOND','open','2026-10-19T04:00:00Z');second.resource.dispute_id='D2';await apply(db,second);assert.equal((await order(db)).dispute_status,'open');
  assert.equal((await apply(db,resolved)).duplicate,true);
 }finally{await db.close();}
});

test('incomplete legacy claim recovers in one transaction and a failure after order mutation rolls back',async()=>{
 const db=await fixture();try{
  const event=dispute('RECOVER','open','2026-10-19T01:00:00Z');
  await db.query('select claim_webhook_event($1,$2,null,$3)',[event.id,event.event_type,JSON.stringify(event)]);
  assert.equal((await apply(db,event)).outcome,'dispute_open');
  await db.exec(`create function reject_outcome() returns trigger language plpgsql as $$begin if new.outcome is not null then raise exception 'INJECTED';end if;return new;end $$;create trigger reject_outcome before update on paypal_webhook_events for each row execute function reject_outcome();`);
  await assert.rejects(apply(db,refund('ROLLBACK',1)),/INJECTED/);
  assert.equal((await order(db)).refunded_amount,'0');assert.equal((await db.query('select count(*) from paypal_refunds')).rows[0].count,0);
 }finally{await db.close();}
});

test('durable capture reservation prevents cancellation and late settlement of cancelled/refunded orders',async()=>{
 const db=await fixture();try{
  await db.exec("update orders set payment_status='unpaid',status='pending',payment_reference=null,paid_amount=null,paid_currency=null where id='O'");
  await db.query("select bind_paypal_order('O','PP')");
  assert.equal((await db.query("select begin_paypal_capture('O','PP') as r")).rows[0].r.requery_first,false);
  assert.equal((await db.query("select begin_paypal_capture('O','PP') as r")).rows[0].r.requery_first,true);
  await assert.rejects(db.query("select cancel_unpaid_order('O','test')"),/CAPTURE_OUTCOME_UNKNOWN/);
  assert.equal((await db.query('select stock from products')).rows[0].stock,8,'the stock increments before the guarded update also roll back');
  await assert.rejects(db.query("select begin_paypal_capture('O','FOREIGN')"),/PAYPAL_ORDER_MISMATCH/);
  await db.query("select mark_order_paid('O','CAP',100,'JPY')");
  assert.equal((await order(db)).payment_capture_inflight,false);assert.equal((await order(db)).status,'processing');
  await db.exec("update orders set payment_status='unpaid',status='cancelled' where id='O'");
  await assert.rejects(db.query("select mark_order_paid('O','CAP',100,'JPY')"),/PAYMENT_RECONCILIATION_REQUIRED/);
  await assert.rejects(db.query("update orders set payment_status='paid' where id='O'"),/PAYMENT_RECONCILIATION_REQUIRED/);
 }finally{await db.close();}
});

test('capture completed webhook reconciles response loss; legacy unsafe refund/dispute RPCs fail closed',async()=>{
 const db=await fixture();try{
  await db.exec("update orders set payment_status='unpaid',status='pending',payment_reference=null,paid_amount=null,paid_currency=null,paypal_order_id='PP',payment_capture_inflight=true where id='O'");
  const event={id:'PAID',event_type:'PAYMENT.CAPTURE.COMPLETED',resource:{id:'CAP',custom_id:'O',amount:{value:'100',currency_code:'JPY'},supplementary_data:{related_ids:{order_id:'PP'}}}};
  assert.equal((await apply(db,event)).outcome,'paid');assert.equal((await order(db)).payment_status,'paid');
  await assert.rejects(db.query("select refund_order('CAP',1)"),/ATOMIC_PAYPAL_WEBHOOK_REQUIRED/);
  await assert.rejects(db.query("select flag_order_dispute('CAP','open')"),/ATOMIC_PAYPAL_WEBHOOK_REQUIRED/);
  await db.exec('set role authenticated');
  await assert.rejects(db.query('select payment_integrity_version()'),/permission denied/);
  await assert.rejects(db.query('select * from paypal_refunds'),/permission denied/);
 }finally{await db.close();}
});

test('administrator reconciliation requires matching provider evidence, writes audit, and cannot release refund/dispute/cancel holds',async()=>{
 const db=await fixture();const actor='00000000-0000-0000-0000-000000000001';
 const evidence={paypal_order_id:'PP',capture_id:'CAP',custom_id:'O',capture_status:'COMPLETED'};
 const reconcile=(body=evidence)=>db.query('select reconcile_paypal_capture($1,$2,$3,$4,$5,$6,$7)',['O','CAP',100,'JPY',actor,'Provider order checked',JSON.stringify(body)]);
 try{
  await db.exec("update orders set paypal_order_id='PP',payment_review_required=true where id='O'");
  await assert.rejects(reconcile({...evidence,custom_id:'OTHER'}),/RECONCILIATION_EVIDENCE_MISMATCH/);
  assert.equal((await order(db)).payment_review_required,true);
  await reconcile();assert.equal((await order(db)).payment_review_required,false);
  assert.equal((await db.query('select actor_id,reason from payment_reconciliation_events')).rows[0].actor_id,actor);
  for(const status of ['open','lost','resolved']){
   await db.query("update orders set dispute_status=$1,payment_review_required=true where id='O'",[status]);
   await assert.rejects(reconcile(),/MANUAL_FULFILMENT_REVIEW_REQUIRED/);
   assert.equal((await order(db)).payment_review_required,true);
  }
  await db.exec("update orders set dispute_status=null,refunded_amount=1 where id='O'");
  await assert.rejects(reconcile(),/MANUAL_FULFILMENT_REVIEW_REQUIRED/);
  await db.exec("update orders set payment_status='refunded',status='cancelled',refunded_amount=100 where id='O'");
  await assert.rejects(reconcile(),/MANUAL_FULFILMENT_REVIEW_REQUIRED/);
  await db.exec('set role authenticated');await assert.rejects(reconcile(),/permission denied/);
 }finally{await db.close();}
});
