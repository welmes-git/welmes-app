import test from 'node:test';import assert from 'node:assert/strict';
import {createSupplyFixture,ids} from './fixtures/supply-evidence-db.mjs';
const availability={basis:'physical',observed_quantity:100,available_quantity:80,reserved_quantity:20,incoming_quantity:null,public_note:'Recorded test condition'};
const rule={minimum_order_units:6,order_multiple:2,case_pack_base_units:20};
test('unknown is preserved; confirmed supply/MOQ units are explicit, scoped, and do not modify legacy stock or costs',async()=>{
 const f=await createSupplyFixture();try{
  const unknown=await f.check(ids.buyer,1,null);assert.equal(unknown.valid,false);assert.deepEqual(unknown.blockers,['AVAILABILITY_UNKNOWN']);
  const draft=await f.rpc(ids.admin,f.save('save_availability',{status:'draft',data:{basis:'unknown',available_quantity:null},checked_at:null,valid_until:null,evidence_reference:null}));
  assert.equal((await f.check(ids.buyer,1,draft.record_id)).valid,false);
  await assert.rejects(()=>f.rpc(ids.admin,f.save('save_availability',{source_key:'bad',data:{basis:'unknown',available_quantity:50}})),/SUPPLY_UNKNOWN_CANNOT_PROMISE/);
  const a=await f.rpc(ids.admin,f.save('save_availability',{expected_revision:1,data:availability}));
  let c=await f.check(ids.buyer,6,a.record_id);assert.equal(c.valid,false);assert.ok(c.blockers.includes('PURCHASE_RULE_UNKNOWN'));
  await f.rpc(ids.admin,f.save('save_rule',{data:rule}));c=await f.check(ids.buyer,6,a.record_id);assert.equal(c.valid,true);assert.equal(c.snapshot.requested_base_units,60);assert.equal(c.snapshot.minimum_order_units,6);
  for(const [qty,reason] of [[4,'MINIMUM_ORDER_NOT_MET'],[7,'ORDER_MULTIPLE_NOT_MET'],[10,'SUPPLY_QUANTITY_EXCEEDED']])assert.ok((await f.check(ids.buyer,qty,a.record_id)).blockers.includes(reason));
  assert.equal((await f.check(ids.buyer,2,a.record_id,null,false)).valid,true,'partial fulfilment does not reapply original MOQ');
  await f.actor(ids.admin,'postgres');assert.equal((await f.pg.query('select stock from products where id=1')).rows[0].stock,50);assert.equal((await f.pg.query('select cost_price from product_supply where product_id=1')).rows[0].cost_price,'50');
 }finally{await f.pg.close();}
});
test('immutable revisions, request binding, expiry, revocation and pack changes invalidate a condition without guessing new values',async()=>{
 const f=await createSupplyFixture();try{
  await f.rpc(ids.admin,f.save('save_rule',{data:rule}));const body=f.save('save_availability',{data:availability});const a=await f.rpc(ids.admin,body);assert.equal((await f.rpc(ids.admin,body)).record_id,a.record_id);
  await assert.rejects(()=>f.rpc(ids.admin,{...body,data:{...availability,available_quantity:70}}),/SUPPLY_IDEMPOTENCY_CONFLICT/);
  await assert.rejects(()=>f.rpc(ids.admin,f.save('save_availability',{data:availability})),/SUPPLY_REVISION_CONFLICT/);
  const b=await f.rpc(ids.admin,f.save('save_availability',{expected_revision:1,data:availability}));assert.ok((await f.check(ids.buyer,6,a.record_id)).blockers.includes('AVAILABILITY_REVISION_CHANGED'));
  await f.rpc(ids.admin,{action:'revoke',record_id:b.record_id,key:crypto.randomUUID(),reason:'Fixture superseded source'});assert.ok((await f.check(ids.buyer,6,b.record_id)).blockers.includes('AVAILABILITY_REVOKED'));
  const old=await f.rpc(ids.admin,f.save('save_availability',{source_key:'expired',data:availability,checked_at:'2026-01-01T00:00:00Z',valid_until:'2026-01-02T00:00:00Z'}));assert.ok((await f.check(ids.buyer,6,old.record_id)).blockers.includes('AVAILABILITY_EXPIRED_OR_TIME_UNKNOWN'));
  await f.actor(ids.admin,'postgres');await assert.rejects(()=>f.pg.query("update supply_condition_records set status='paused' where id=$1",[a.record_id]),/SUPPLY_RECORD_IMMUTABLE/);
  await f.pg.exec(`update products set set_options='[{"id":"S","unitsPerSet":5}]' where id=1`);assert.ok((await f.check(ids.buyer,6,a.record_id)).blockers.includes('SUPPLY_PACK_CHANGED'));
 }finally{await f.pg.close();}
});
test('multiple supplier offers stay private and paused or mismatched sources cannot approve a condition',async()=>{
 const f=await createSupplyFixture();try{
  const offer={unit_cost:35,currency:'JPY',units_per_purchase:10,lead_time_note:'Fixture confirmed lead time'};
  const oa=await f.rpc(ids.admin,f.save('save_offer',{supplier_id:ids.supplier,data:offer}));const ob=await f.rpc(ids.admin,f.save('save_offer',{supplier_id:ids.supplierB,data:{...offer,unit_cost:40}}));assert.notEqual(oa.record_id,ob.record_id);
  await assert.rejects(()=>f.rpc(ids.admin,f.save('save_offer',{supplier_id:ids.paused,data:offer})),/SUPPLIER_PAUSED/);
  const a=await f.rpc(ids.admin,f.save('save_availability',{supplier_id:ids.supplier,data:{...availability,basis:'supplier'}}));await f.rpc(ids.admin,f.save('save_rule',{data:rule}));assert.equal((await f.check(ids.buyer,6,a.record_id,oa.record_id)).valid,true);assert.ok((await f.check(ids.buyer,6,a.record_id,ob.record_id)).blockers.includes('SUPPLY_SOURCE_MISMATCH'));
  const buyer=await f.rpc(ids.buyer,{action:'snapshot',product_id:1,set_option_id:'S'});assert.equal(buyer.records,undefined);assert.equal(buyer.suppliers,undefined);assert.doesNotMatch(JSON.stringify(buyer),/unit_cost|currency|evidence_reference|cost_price|supplier_id/);
  await f.actor(ids.buyer);assert.equal((await f.pg.query('select * from supply_condition_records')).rows.length,0);await assert.rejects(()=>f.rpc(ids.buyer,f.save('save_rule',{data:rule})),/SUPPLY_ADMIN_REQUIRED/);
  await assert.rejects(()=>f.check(ids.pending,6,a.record_id),/SUPPLY_MEMBER_NOT_APPROVED/);await f.actor(null,'anon');await assert.rejects(()=>f.pg.query('select check_supply_condition(1,\'S\',6,null)'),/permission denied/);
  await f.actor(ids.admin,'postgres');await f.pg.query("update suppliers set status='paused' where id=$1",[ids.supplier]);assert.ok((await f.check(ids.buyer,6,a.record_id,oa.record_id)).blockers.includes('SUPPLIER_PAUSED'));
 }finally{await f.pg.close();}
});
test('draft quote binding snapshots reviewed versions, and stale issue/accept/order conversion is blocked atomically',async()=>{
 const f=await createSupplyFixture();try{
  await f.rpc(ids.admin,f.save('save_rule',{data:rule}));const a=await f.rpc(ids.admin,f.save('save_availability',{data:availability}));
  const bind={action:'bind_quotation',quotation_id:ids.quote,expected_revision:1,product_id:1,set_option_id:'S',evidence_id:a.record_id,key:crypto.randomUUID()};await f.rpc(ids.admin,bind);
  await f.actor(ids.admin,'postgres');let q=(await f.pg.query('select * from commercial_quotations where id=$1',[ids.quote])).rows[0];assert.equal(q.lines[0].supply_condition.evidence_id,a.record_id);assert.doesNotMatch(JSON.stringify(q.lines),/unit_cost|evidence_reference|supplier_id/);
  await f.pg.query("update commercial_quotations set status='issued' where id=$1",[ids.quote]);await assert.rejects(()=>f.rpc(ids.admin,{...bind,key:crypto.randomUUID()}),/SUPPLY_QUOTATION_IMMUTABLE/);
  await f.rpc(ids.admin,f.save('save_availability',{data:{...availability,available_quantity:70},expected_revision:1}));await f.actor(ids.admin,'postgres');await assert.rejects(()=>f.pg.query("update commercial_quotations set status='accepted' where id=$1",[ids.quote]),/SUPPLY_CONDITION_REVIEW_REQUIRED/);
  await assert.rejects(()=>f.pg.query('insert into orders values($1,$2)', ['BOUND',JSON.stringify({lines:q.lines})]),/SUPPLY_CONDITION_REVIEW_REQUIRED/);assert.equal((await f.pg.query('select count(*) n from orders')).rows[0].n,0);
  await f.pg.query('insert into orders values($1,$2)',['LEGACY',JSON.stringify({lines:[{product_id:1,quantity:1}]})]);assert.equal((await f.pg.query('select count(*) n from orders')).rows[0].n,1,'unbound legacy flow is not assigned a made-up MOQ');
 }finally{await f.pg.close();}
});
test('source uncertainty, contradictory physical counts, units, direct writes and overlapping stream updates fail closed',async()=>{
 const f=await createSupplyFixture();try{
  for(const data of [{basis:'physical',available_quantity:10},{basis:'physical',available_quantity:11,observed_quantity:10}])await assert.rejects(()=>f.rpc(ids.admin,f.save('save_availability',{data})),/SUPPLY_EVIDENCE_PENDING|SUPPLY_PHYSICAL_QUANTITY_CONFLICT/);
  await assert.rejects(()=>f.rpc(ids.admin,f.save('save_availability',{data:{...availability,reserved_quantity:-1}})),/SUPPLY_INVALID_QUANTITY/);
  await assert.rejects(()=>f.rpc(ids.admin,f.save('save_availability',{data:availability,checked_at:new Date(Date.now()+60000).toISOString()})),/SUPPLY_INVALID_TIME/);
  await assert.rejects(()=>f.rpc(ids.admin,f.save('save_availability',{data:availability,evidence_reference:'UNKNOWN'})),/SUPPLY_EVIDENCE_PENDING/);
  await assert.rejects(()=>f.rpc(ids.admin,f.save('save_rule',{data:{minimum_order_units:6,order_multiple:0}})),/SUPPLY_INVALID_PURCHASE_RULE/);
  await f.rpc(ids.admin,f.save('save_rule',{data:{minimum_order_units:6,order_multiple:2,case_pack_base_units:5}}));
  const a=await f.rpc(ids.admin,f.save('save_availability',{data:availability}));assert.equal((await f.check(ids.buyer,6,a.record_id)).valid,true,'an order unit may contain several evidenced smaller cases; do not invent a case/order-unit restriction');
  await assert.rejects(()=>f.check(ids.buyer,0,a.record_id),/SUPPLY_INVALID_QUANTITY/);await assert.rejects(()=>f.check(ids.buyer,1,a.record_id,null,true,1,'missing'),/SUPPLY_OPTION_UNAVAILABLE/);
  const competing=await Promise.allSettled([1,2].map(()=>f.rpc(ids.admin,f.save('save_availability',{source_key:'overlapping-review',data:availability}))));assert.equal(competing.filter(r=>r.status==='fulfilled').length,1);assert.match(competing.find(r=>r.status==='rejected').reason.message,/SUPPLY_REVISION_CONFLICT/);
  await f.actor(ids.admin);await assert.rejects(()=>f.pg.exec("update supply_condition_heads set revision=99"),/permission denied/);
  await f.actor(ids.admin,'postgres');await f.pg.exec("update products set status='inactive' where id=1");await assert.rejects(()=>f.check(ids.buyer,6,a.record_id),/SUPPLY_PRODUCT_UNAVAILABLE/);
 }finally{await f.pg.close();}
});
