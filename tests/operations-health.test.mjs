import test from 'node:test';
import assert from 'node:assert/strict';
import {createOperationsHealthFixture,admin,buyer} from './fixtures/operations-health-fixture.mjs';
test('stored-state health is admin-only, empty ages remain unknown, and later schema is explicitly unavailable',async()=>{
 const {pg,as,health}=await createOperationsHealthFixture();try{
  await as(null,'anon');await assert.rejects(health,/permission denied/);
  await as(buyer);await assert.rejects(health,/ADMIN_ONLY/);
  await as(null);await assert.rejects(health,/ADMIN_ONLY/);
  await as(admin);const data=await health();assert.equal(data.readOnly,true);assert.equal(data.scope,'stored_database_state_only');
  assert.equal(data.sections.memberMail.metrics.totalCount,0);assert.equal(data.sections.memberMail.metrics.oldestUnsentAgeSeconds,null);
  assert.equal(data.sections.webhooks.metrics.oldestIncompleteAgeSeconds,null);assert.equal(data.sections.fx.metrics.oldestObservationAgeSeconds,null);
  assert.equal(data.sections.paypalCreation.availability,'unavailable');assert.deepEqual(data.sections.paypalCreation.missingFields,['paypal_creation_inflight','paypal_creation_started_at']);
  await assert.rejects(pg.exec("update member_mail_outbox set attempts=0"),/permission denied/);
 }finally{await pg.close();}
});
test('mail observations use checked-in worker bounds without modifying queues, claiming messages or exposing payloads',async()=>{
 const {pg,as,health}=await createOperationsHealthFixture();try{
  await pg.exec(`insert into member_mail_outbox values
  ('pending',now()-interval '3 hours',now()-interval '1 hour',null,0,null,'{"email":"private@example.test","token":"PRIVATE_SECRET"}'),
  ('processing',now()-interval '20 minutes',now(),now()-interval '10 minutes',3,now()-interval '20 minutes','{}'),
  ('failed',now()-interval '25 hours',now(),null,8,now()-interval '25 hours','{}'),
  ('pending',now()+interval '1 hour',now()+interval '1 hour',null,0,null,'{}'),
  ('failed',now()-interval '24 hours',now(),null,2,now()-interval '24 hours','{}'),
  ('processing',null,now(),null,1,now()-interval '1 hour','{}');
  insert into buyer_support_mail values('processing',now()-interval '2 hours',now(),now()-interval '1 hour',2,'{"email":"private@example.test"}'),('failed',now(),now(),null,8,'{}');`);
  const original=(await pg.query('select jsonb_agg(t) as rows from member_mail_outbox t')).rows[0].rows;
  await as(admin);const data=await health(),m=data.sections.memberMail.metrics,s=data.sections.supportMail.metrics;
  assert.equal(m.totalCount,6);assert.equal(m.workerEligibleCount,2);assert.equal(m.attemptLimitCount,1);assert.equal(m.deliveryWindowElapsedCount,2);
  assert.equal(m.processingLeasePastWorkerRecoveryCount,1);assert.equal(m.processingWithoutLockCount,1);assert.equal(m.missingCreatedAtCount,1);assert.equal(m.futureCreatedAtCount,1);
  assert.ok(m.oldestUnsentAgeSeconds>=90000);assert.equal(s.workerEligibleCount,1);assert.equal(s.attemptLimitCount,1);
  const serialized=JSON.stringify(data);assert.doesNotMatch(serialized,/private@example|PRIVATE_SECRET|payload|last_error/);
  const again=(await health()).sections.memberMail.metrics;for(const [name,value] of Object.entries(m))if(!name.endsWith('Seconds'))assert.equal(again[name],value);
  await pg.exec('reset role');assert.deepEqual((await pg.query('select jsonb_agg(t) as rows from member_mail_outbox t')).rows[0].rows,original);
 }finally{await pg.close();}
});
test('webhook duplicates, payment holds, FX ages, expired quotations and procurement waits are independent observations',async()=>{
 const {pg,as,health}=await createOperationsHealthFixture();try{
  await pg.exec(`insert into paypal_webhook_events values('DUP',null,now()-interval '2 hours','{"token":"PRIVATE_SECRET"}'),('DONE','paid',now(),'{}');
  insert into paypal_webhook_events values('DUP',null,now(),'{}') on conflict do nothing;
  insert into orders values('cancelled','paid','paypal',true,true,now()-interval '2 hours',null,'open',now()-interval '1 day','private@example.test',123456),
  ('pending','unpaid','bank_transfer',true,false,null,now()-interval '1 minute',null,now()-interval '2 days',null,98765),
  ('pending','unpaid','paypal',false,true,null,null,null,now(),null,0),
  ('pending','unpaid','paypal',false,true,now()+interval '1 hour',null,null,now(),null,0);
  insert into paypal_disputes values('open',now()-interval '1 hour'),('open',now()),('won',now());
  insert into fx_rates values('JPY',now()-interval '5 days',1),('USD',now()-interval '4 days',0.01),('EUR',now()+interval '1 hour',0.005);
  insert into commercial_rfqs values('requested',now()-interval '2 days','{"email":"private@example.test"}'),('under_review',now()-interval '1 hour','{}'),('accepted',now(),'{}');
  insert into commercial_quotations values('issued',now()-interval '1 hour',123456),('accepted',now()-interval '1 hour',123456),('issued',null,123456);
  insert into purchase_orders values('partially_received',now()-interval '3 days',now()-interval '2 days'),('sent',now(),null),('received',now()-interval '8 days',now()-interval '7 days');`);
  await as(admin);const data=await health();const m=data.sections;
  assert.equal(m.webhooks.metrics.receivedCount,2);assert.equal(m.webhooks.metrics.incompleteCount,1);assert.ok(m.webhooks.metrics.oldestIncompleteAgeSeconds>=7200);
  assert.equal(m.payments.metrics.reviewRequiredCount,2);assert.equal(m.payments.metrics.captureInflightCount,3);assert.equal(m.payments.metrics.captureWithoutStartedAtCount,1);assert.equal(m.payments.metrics.captureStartInFutureCount,1);
  assert.equal(m.payments.metrics.cancelledPaidCount,1);assert.equal(m.payments.metrics.bankUnpaidPastDueCount,1);assert.equal(m.disputes.metrics.openCount,2);assert.equal(m.payments.metrics.openDisputeOrderCount,1);
  assert.equal(m.fx.metrics.olderThanCheckout72HoursCount,1);assert.equal(m.fx.metrics.futureFetchedAtCount,1);assert.ok(m.fx.metrics.currencies.find(c=>c.currency==='EUR').ageSeconds<0);
  assert.equal(m.quotations.metrics.issuedPastExpiryCount,1);assert.equal(m.quotations.metrics.issuedWithoutExpiryCount,1);assert.equal(m.rfqs.metrics.requestedCount,1);
  assert.equal(m.procurement.metrics.partiallyReceivedCount,1);assert.equal(m.procurement.metrics.sentWithoutTimestampCount,1);
  assert.doesNotMatch(JSON.stringify(data),/private@example|PRIVATE_SECRET|123456|98765|rate_jpy|charge_amount/);
 }finally{await pg.close();}
});
test('missing columns never become healthy zero counts; later PayPal creation state is observed once present',async()=>{
 const {pg,as,health}=await createOperationsHealthFixture();try{
  await pg.exec('alter table member_mail_outbox drop column first_attempt_at;drop table buyer_support_mail;alter table orders add paypal_creation_inflight boolean,add paypal_creation_started_at timestamptz;');
  await pg.exec("insert into orders(paypal_creation_inflight,paypal_creation_started_at) values(true,now()-interval '1 hour'),(true,null),(false,now())");
  await as(admin);const data=await health();
  assert.deepEqual(data.sections.memberMail,{availability:'unavailable',reason:'SCHEMA_COLUMNS_UNAVAILABLE',missingFields:['first_attempt_at']});
  assert.deepEqual(data.sections.supportMail,{availability:'unavailable',reason:'RELATION_UNAVAILABLE'});
  assert.equal(data.sections.paypalCreation.availability,'observed');assert.equal(data.sections.paypalCreation.metrics.creationInflightCount,2);assert.equal(data.sections.paypalCreation.metrics.creationWithoutStartedAtCount,1);assert.ok(data.sections.paypalCreation.metrics.oldestCreationAgeSeconds>=3600);
 }finally{await pg.close();}
});
