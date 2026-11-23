import test from 'node:test';
import assert from 'node:assert/strict';
import {fulfilmentDatabase,ids,seedFulfilment} from './helpers/fulfilment-database.mjs';
import {interpretEvent} from '../server/webhook.mjs';
test('real installed SQL: purchase-unit partial dispatch, ownership, immutable facts, CAS and receipt accounting',async()=>{
 const f=await fulfilmentDatabase();const {db,as,api}=f;
 try {
  const x=await seedFulfilment(f);const body=x.ship(2);const first=await api(body);assert.equal(first.remaining_purchase_quantity,2);assert.equal(first.revision,1);
  assert.equal((await api(body)).reused,true);
  await assert.rejects(api({...body,lines:[{...body.lines[0],quantity:1}]}),/IDEMPOTENCY_CONFLICT/);
  await assert.rejects(api(x.ship(1)),/REVISION_CONFLICT/);
  await assert.rejects(api(x.ship(3,1)),/EXCEEDS_ORDER/);
  await assert.rejects(api({...x.ship(1,1),tracking_number:body.tracking_number}),/duplicate key/);
  await assert.rejects(api({...x.ship(1,1),lines:[{...body.lines[0],quantity:0.5}]}),/LINE_MISMATCH/);
  await assert.rejects(db.query("select admin_update_order($1,'shipped','processing','Fixture carrier','INVALID')",[x.order]),/FULFILMENT_PARTIAL_ORDER/);
  await assert.rejects(db.query("update order_shipment_lines set purchase_quantity=1"),/permission denied/);
  await db.exec('reset role');await assert.rejects(db.query('update order_items set quantity=100 where id=$1',[x.item]),/ORDER_LINE_IMMUTABLE/);await assert.rejects(db.exec('delete from order_shipment_lines'),/RECORD_IMMUTABLE/);
  await as(ids.other);await assert.rejects(api({action:'snapshot',order_id:x.order}),/ORDER_NOT_FOUND/);assert.equal((await db.query('select * from order_shipment_lines')).rows.length,0);
  await as(ids.buyer);await assert.rejects(api(x.ship(1,1)),/ADMIN_REQUIRED/);
  let snap=await api({action:'snapshot',order_id:x.order});assert.equal(snap.shipments[0].lines[0].base_units,4);assert.doesNotMatch(JSON.stringify(snap),/sourcePrice|allocation_reference|Synthetic verified|supply_evidence_id/);
  const sl=snap.shipments[0].lines[0].id;
  const request={action:'return_request',order_id:x.order,expected_revision:1,request_key:crypto.randomUUID(),reason:'Synthetic incorrect item review',lines:[{shipment_line_id:sl,quantity:2}]};const ret=await api(request);assert.equal((await api(request)).reused,true);
  await assert.rejects(api({...request,request_key:crypto.randomUUID(),expected_revision:2}),/RETURN_EXCEEDS_SHIPPED/);
  await as(ids.admin);snap=await api({action:'snapshot',order_id:x.order});const rl=snap.returns[0].lines[0].id;
  const receive={action:'return_receive',order_id:x.order,return_id:ret.return_id,expected_revision:2,request_key:crypto.randomUUID(),occurred_at:new Date().toISOString(),evidence_reference:'Synthetic physical parcel count',lines:[{return_line_id:rl,quantity:1}]};await api(receive);assert.equal((await api(receive)).reused,true);
  await assert.rejects(api({...receive,request_key:crypto.randomUUID(),expected_revision:3,lines:[{return_line_id:rl,quantity:2}]}),/RETURN_EXCEEDS_REQUESTED/);
  await api({action:'return_close',order_id:x.order,return_id:ret.return_id,expected_revision:3,request_key:crypto.randomUUID(),occurred_at:new Date().toISOString(),evidence_reference:'Synthetic review closed; remaining item not physically received'});
  await as(ids.buyer);await api({...request,request_key:crypto.randomUUID(),expected_revision:4,lines:[{shipment_line_id:sl,quantity:1}]});
  await db.exec('reset role');const stock=(await db.query('select stock from products where id=900002')).rows[0].stock;assert.equal(stock,100);assert.equal((await db.query('select payment_status from orders where id=$1',[x.order])).rows[0].payment_status,'paid');assert.equal((await db.query('select count(*) n from paypal_refunds')).rows[0].n,0);
  await as(ids.admin);const second=await api(x.ship(2,5));assert.equal(second.remaining_purchase_quantity,0);
  await assert.rejects(db.query("select admin_update_order($1,'completed','shipped',null,null)",[x.order]),/DELIVERY_CONFIRMATION_REQUIRED/);
  snap=await api({action:'snapshot',order_id:x.order});let rev=snap.revision;
  for(const packageRow of snap.shipments){await api({action:'delivery',order_id:x.order,shipment_id:packageRow.id,expected_revision:rev++,request_key:crypto.randomUUID(),status:'delivered',event_at:new Date().toISOString(),evidence_reference:'Synthetic signed delivery receipt'});}
  await db.query("select admin_update_order($1,'completed','shipped',null,null)",[x.order]);
  assert.equal((await db.query('select status from orders where id=$1',[x.order])).rows[0].status,'completed');
 }finally{await db.close();}
});
test('supply/state gates, evidence capacity across orders, payment refund replay and restored shipment history',async()=>{
 const f=await fulfilmentDatabase();const {db,as,api}=f;
 try{
  const x=await seedFulfilment(f,'REFUND');const firstBody=x.ship(1);await api(firstBody);
  for(const [column,value] of [['payment_review_required',true],['dispute_status','open'],['dispute_status','lost']]){
   await db.exec('reset role');await db.query(`update orders set ${column}=$2 where id=$1`,[x.order,value]);await as(ids.admin);await assert.rejects(api(x.ship(1,1)),/REVIEW_REQUIRED/);await db.exec('reset role');await db.query(`update orders set ${column}=$2 where id=$1`,[x.order,column==='payment_review_required'?false:null]);
  }
  await as(ids.admin);const y=await seedFulfilment(f,'CAPACITY');const otherBody=y.ship(4);otherBody.lines[0].supply_evidence_id=x.evidence;await assert.rejects(api(otherBody),/EVIDENCE_CAPACITY_EXCEEDED/);
  await db.exec('reset role');await db.query("update orders set payment_status='unpaid' where id=$1",[y.order]);await as(ids.admin);await assert.rejects(api(y.ship(1)),/PAYMENT_OR_STATE/);
  await db.exec('reset role');await db.query("update orders set payment_status='paid',status='shipped',tracking_carrier='Old carrier',tracking_number='LEGACY' where id=$1",[y.order]);await as(ids.admin);assert.equal((await api({action:'snapshot',order_id:y.order})).legacy_shipment,true);await assert.rejects(api(y.ship(1)),/PAYMENT_OR_STATE/);
  // Model a reservation made at order creation: eight pieces were removed.
  await db.exec('reset role');await db.query('update products set stock=92 where id=900002');
  const refund={id:'WH-LOCAL-FULL',event_type:'PAYMENT.CAPTURE.REFUNDED',resource:{id:'LOCAL-FULL',status:'COMPLETED',amount:{value:'400',currency_code:'JPY'},links:[{rel:'up',href:'https://api.paypal.com/v2/payments/captures/CAP-REFUND'}]}};
  await as(null,'service_role');const apply=async()=>(await db.query('select apply_paypal_webhook_event($1,$2) result',[JSON.stringify(refund),JSON.stringify(interpretEvent(refund))])).rows[0].result;
  assert.equal((await apply()).outcome,'refunded');assert.equal((await db.query('select stock from products where id=900002')).rows[0].stock,98,'only six undispatched pieces return; two shipped pieces remain removed');assert.equal((await apply()).duplicate,true);assert.equal((await db.query('select stock from products where id=900002')).rows[0].stock,98);
  const order=(await db.query('select status,payment_status from orders where id=$1',[x.order])).rows[0];assert.deepEqual(order,{status:'processing',payment_status:'refunded'});
  await as(ids.admin);await assert.rejects(api(x.ship(1,1)),/PAYMENT_OR_STATE/);assert.equal((await api(firstBody)).reused,true,'an existing request replay returns its immutable result without resending');
  await db.exec('reset role');const dump=await db.dumpDataDir('gzip');const {PGlite}=await import('@electric-sql/pglite');const {pg_trgm}=await import('@electric-sql/pglite/contrib/pg_trgm');const {pgcrypto}=await import('@electric-sql/pglite/contrib/pgcrypto');const restored=new PGlite({extensions:{pg_trgm,pgcrypto},loadDataDir:dump});
  try{await restored.query("select set_config('request.jwt.sub',$1,false)",[ids.admin]);await restored.exec('set role authenticated');assert.equal((await restored.query('select order_fulfilment_api($1) result',[JSON.stringify(firstBody)])).rows[0].result.reused,true);assert.equal((await restored.query('select count(*) n from order_shipments where order_id=$1',[x.order])).rows[0].n,1);await restored.exec('reset role');assert.equal((await restored.query('select stock from products where id=900002')).rows[0].stock,98);}finally{await restored.close();}
 }finally{await db.close();}
});
test('concurrent revisions, frozen original units and withdrawn evidence cannot duplicate or reallocate a package',async()=>{
 const f=await fulfilmentDatabase();const {db,as,api}=f;
 try{
  const x=await seedFulfilment(f,'CONCURRENT');
  const results=await Promise.allSettled([api(x.ship(1)),api(x.ship(1))]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.match(results.find(r=>r.status==='rejected').reason.message,/REVISION_CONFLICT/);
  await assert.rejects(db.query("update orders set status='shipped' where id=$1",[x.order]),/FULFILMENT_PARTIAL_ORDER/);
  await db.exec('reset role');await assert.rejects(db.query("insert into order_items(order_id,product_snapshot,quantity) values($1,'{}',1)",[x.order]),/ORDER_LINE_IMMUTABLE/);
  await as(ids.admin);await db.query('select supply_evidence_api($1)',[JSON.stringify({action:'revoke',record_id:x.evidence,key:crypto.randomUUID(),reason:'Synthetic withdrawn physical count'})]);await assert.rejects(api(x.ship(1,1)),/PHYSICAL_CONDITION_REQUIRED/);
  const y=await seedFulfilment(f,'PACK');await db.exec('reset role');await db.exec(`update products set set_options='[{"id":"S","unitsPerSet":3,"wholesalePrice":100}]' where id=900002`);await as(ids.admin);await assert.rejects(api(y.ship(1)),/PHYSICAL_CONDITION_REQUIRED/);
  await db.exec('reset role');assert.equal((await db.query('select count(*) n from order_shipments where order_id=$1',[y.order])).rows[0].n,0);assert.equal((await db.query('select fulfilment_revision from orders where id=$1',[y.order])).rows[0].fulfilment_revision,0);
  const source=(await db.query("select pg_get_functiondef('public.order_fulfilment_api(jsonb)'::regprocedure) source")).rows[0].source;assert.ok(source.includes('pg_advisory_xact_lock'));assert.ok(source.includes('where id=oid for update'));
 }finally{await db.close();}
});
