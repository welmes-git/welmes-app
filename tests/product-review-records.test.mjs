import test from 'node:test';import assert from 'node:assert/strict';
import {productReviewFixture,reviewActors,reviewDates,clearanceBody,reviewTerms,reviewShipping} from './fixtures/product-review-db.mjs';
const save=(overrides={})=>({action:'save',product_id:1,kind:'facts',expected_revision:0,request_key:crypto.randomUUID(),...reviewDates(),body:{origin:{status:'VERIFIED',value:'JP',evidence:'Synthetic origin certificate'},ingredients:{status:'UNKNOWN',value:'unverified supplier draft',evidence:''}},...overrides});
test('action/body dispatch and nullable member flags fail closed before any product review write',async()=>{
 const f=await productReviewFixture();try{
  const missing=save();delete missing.action;
  for(const body of [missing,save({action:null}),save({action:'unsupported'}),save({action:17}),save({action:{save:true}}),save({action:['save']}),null,[],['save'],'save',17,true,save({padding:'x'.repeat(150001)})]){
   await assert.rejects(f.call('buyer',body),/REVIEW_(ACTION|BODY)_INVALID/);
  }
  await assert.rejects(f.call('buyer',save()),/ADMIN_ONLY/);
  await f.as('admin');await f.db.query('update members set status=null,is_admin=null where id=$1',[reviewActors.other]);
  await assert.rejects(f.call('other',{action:'list',product_id:1}),/MEMBER_NOT_APPROVED/);
  await assert.rejects(f.call('other',save()),/MEMBER_NOT_APPROVED/);
  await f.as('admin');await f.db.query('update members set status=$1,is_admin=null where id=$2',['approved',reviewActors.other]);
  assert.equal((await f.call('other',{action:'list',product_id:1})).product.id,1);
  await assert.rejects(f.call('other',save()),/ADMIN_ONLY/);
  await f.as('admin');assert.equal((await f.db.query('select count(*) n from product_review_records')).rows[0].n,0);
  for(const override of [{checked_at:'-infinity'},{valid_until:'infinity'}])await assert.rejects(f.call('admin',save(override)),/REVIEW_DATES_INVALID/);
  assert.equal((await f.call('admin',save())).revision,1);
 }finally{await f.db.close();}
});
test('facts require evidence and valid dates, stay immutable, and buyer projections exclude unverified values and internal references',async()=>{
 const f=await productReviewFixture();try{
  const body=save();const first=await f.call('admin',body);assert.equal(first.revision,1);assert.equal((await f.call('admin',body)).record_id,first.record_id);
  await assert.rejects(f.call('admin',{...body,body:{origin:{status:'VERIFIED',value:'JP',evidence:'changed source'}}}),/IDEMPOTENCY_CONFLICT/);
  await assert.rejects(f.call('admin',save()),/REVISION_CONFLICT/);
  const view=await f.call('buyer',{action:'list',product_id:1});assert.equal(view.reviews[0].body.origin.value,'JP');assert.equal(view.reviews[0].body.ingredients.value,null);assert.doesNotMatch(JSON.stringify(view),/Synthetic origin certificate|unverified supplier draft|actor_id/);
  await f.as('buyer','authenticated');assert.equal((await f.db.query('select * from product_review_records')).rows.length,0);await assert.rejects(f.db.query('select product_review_api($1)',[JSON.stringify(save({expected_revision:1}))]),/ADMIN_ONLY/);
  await f.as('admin','authenticated');await assert.rejects(f.db.exec("update product_review_records set body='{}'"),/permission denied/);
  await f.as('admin');await assert.rejects(f.db.exec("delete from product_review_records"),/REVIEW_IMMUTABLE/);
  await assert.rejects(f.call('pending',{action:'list',product_id:1}),/MEMBER_NOT_APPROVED/);
 }finally{await f.db.close();}
});
test('country, numeric weight, evidence, input shape and future timestamp errors cannot become verified data',async()=>{
 const f=await productReviewFixture();try{
  for(const body of [save({checked_at:new Date(Date.now()+3600000).toISOString()}),save({valid_until:'2020-01-01T00:00:00Z'}),save({body:{origin:{status:'VERIFIED',value:'ZZ',evidence:'Synthetic reference'}}}),save({body:{net_weight_kg:{status:'VERIFIED',value:'NaN',evidence:'Synthetic reference'}}}),save({body:{origin:{status:'VERIFIED',value:'JP',evidence:''}}}),save({body:{supplier_cost:{status:'VERIFIED',value:'1',evidence:'Synthetic reference'}}}),save({kind:'clearance',destination:'ZZ',transport_mode:'air',body:clearanceBody()})])await assert.rejects(f.call('admin',body),/REVIEW_/);
  assert.equal((await f.db.query('select count(*) n from product_review_records')).rows[0].n,0);
  const q=await f.call('admin',{action:'queue'});assert.deepEqual(q.items[0].blockers,['FACTS_UNREVIEWED']);
 }finally{await f.db.close();}
});
test('catalogue changes invalidate current projections without rewriting recorded evidence',async()=>{
 const f=await productReviewFixture();try{
  await f.call('admin',save());await f.db.exec("update products set name='Changed identity' where id=1");
  const view=await f.call('buyer',{action:'list',product_id:1});assert.equal(view.reviews[0].current,false);assert.equal(view.reviews[0].body.origin.status,'NEEDS_REVIEW');assert.equal(view.reviews[0].body.origin.value,null);
  assert.equal((await f.db.query("select body#>>'{origin,status}' state from product_review_records")).rows[0].state,'VERIFIED');
 }finally{await f.db.close();}
});
test('translated catalogue names, descriptions and review statuses invalidate prior source fingerprints',async()=>{
 const f=await productReviewFixture();try{
  const fields=[['name_en','Changed translated name'],['name_i18n',JSON.stringify({zh:'Changed translated name'})],['name_en_status','human_locked'],['description_i18n',JSON.stringify({ko:'Changed translated description'})],['description_i18n_status','human_locked']];
  for(const [index,[field,value]]of fields.entries()){
   await f.call('admin',save({expected_revision:index,body:{translation:{status:'VERIFIED',value:'Synthetic reviewed translation '+index,evidence:'Synthetic translation review source '+index}}}));
   assert.equal((await f.call('buyer',{action:'list',product_id:1})).reviews[0].current,true);
   await f.as('admin');await f.db.query(`update products set ${field}=$1 where id=1`,[value]);
   const stale=(await f.call('buyer',{action:'list',product_id:1})).reviews[0];assert.equal(stale.current,false,field);assert.equal(stale.body.translation.status,'NEEDS_REVIEW',field);assert.equal(stale.body.translation.value,null,field);
   await f.as('admin');assert.equal((await f.db.query("select count(*) n from product_review_records where body#>>'{translation,status}'='VERIFIED'")).rows[0].n,index+1);
  }
 }finally{await f.db.close();}
});
test('quote-bound import and carriage reviews require exact current versions and freeze a safe order snapshot',async()=>{
 const f=await productReviewFixture();try{
  const request=await f.rfq('buyer',{action:'request',key:crypto.randomUUID(),destination:'KR',items:[{product_id:1,quantity:2}]});
  const quote=await f.rfq('admin',{action:'draft',rfq_id:request.rfq_id,expected_revision:0,prices:[{product_id:1,unit_price:100,supply_reference:'Synthetic supply'}],terms:reviewTerms,expires_at:new Date(Date.now()+3600000).toISOString()});
  const bind={action:'bind_quotation',quotation_id:quote.quotation_id,transport_mode:'air',carrier:'Fixture Carrier'};
  await assert.rejects(f.call('admin',bind),/PRODUCT_REVIEW_REQUIRED/);
  const input=save({kind:'clearance',destination:'KR',transport_mode:'air',body:clearanceBody()});await f.call('admin',input);
  const bound=await f.call('admin',bind);assert.ok(bound.bundle_id);
  await f.rfq('admin',{action:'issue',rfq_id:request.rfq_id,quotation_id:quote.quotation_id});
  assert.equal((await f.call('buyer',{action:'quotation',quotation_id:quote.quotation_id})).state,'LINKED_CURRENT');
  await assert.rejects(f.call('other',{action:'quotation',quotation_id:quote.quotation_id}),/QUOTATION_NOT_FOUND/);
  await f.rfq('buyer',{action:'accept',rfq_id:request.rfq_id,quotation_id:quote.quotation_id});await f.as('buyer');
  const order=(await f.db.query('select convert_commercial_rfq($1,$2) result',[quote.quotation_id,JSON.stringify(reviewShipping)])).rows[0].result;
  const snapshot=(await f.db.query('select product_review_snapshot s from orders where id=$1',[order.order_id])).rows[0].s;
  assert.equal(snapshot.records[0].body.import_status,'VERIFIED');assert.doesNotMatch(JSON.stringify(snapshot),/Synthetic import evidence|actor_id/);
  await f.call('admin',{...save({kind:'clearance',destination:'KR',transport_mode:'air',expected_revision:1,body:{...clearanceBody(),carriage_status:'RESTRICTED'}})});
  await f.as('buyer');await assert.rejects(f.db.query("select assert_product_review_for_order($1,'air','Fixture Carrier')",[order.order_id]),/PRODUCT_REVIEW_REQUIRED/);
  await assert.rejects(f.db.query("update orders set status='shipped',tracking_carrier='Fixture Carrier' where id=$1",[order.order_id]),/PRODUCT_REVIEW_REQUIRED/);
  await assert.rejects(f.db.query("update orders set product_review_snapshot=null where id=$1",[order.order_id]),/ORDER_REVIEW_SNAPSHOT_IMMUTABLE/);
  assert.deepEqual((await f.db.query('select product_review_snapshot s from orders where id=$1',[order.order_id])).rows[0].s,snapshot);
 }finally{await f.db.close();}
});
