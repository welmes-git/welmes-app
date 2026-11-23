import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import {createCommerceMeasurementFixture,admin,buyer,buyer2} from './commerce-measurement.fixture.mjs';
const row=async(pg,id,{member=buyer,created='2026-10-16',paid='2026-10-16',amount=100,currency='JPY',status='processing',payment='paid',refund=0,refundCurrency=null,country='KR',address={},review=false,dispute=null,provider='bank',quotation=null}={})=>pg.query(`insert into orders(id,member_id,status,payment_status,payment_provider,created_at,paid_at,paid_amount,paid_currency,charge_amount,charge_currency,refunded_amount,refund_currency,payment_review_required,dispute_status,ship_to_country,shipping_address,rfq_quotation_id) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,[id,member,status,payment,provider,created,paid,amount,currency,refund,refundCurrency,review,dispute,country,JSON.stringify(address),quotation]);

test('measurement is admin-only, read-only, bounded, half-open and does not substitute order dates or current approval for historical conversion',async()=>{
 const {pg,as,measure}=await createCommerceMeasurementFixture();try{
  await row(pg,'before',{created:'2026-10-13T23:59:59Z',paid:'2026-10-13T23:59:59Z'});await row(pg,'at-start',{created:'2026-10-14T00:00:00Z',paid:'2026-10-14T00:00:00Z'});await row(pg,'at-end',{created:'2026-10-21T00:00:00Z',paid:'2026-10-21T00:00:00Z'});await row(pg,'missing-paid',{paid:null});await row(pg,'unpaid',{payment:'unpaid',paid:null});
  await as(null);await assert.rejects(()=>measure(),/permission denied/);await as(buyer);await assert.rejects(()=>measure(),/ADMIN_REQUIRED/);
  await as(admin);const data=await measure();assert.equal(data.orders.createdInPeriod,3);assert.equal(data.orders.capturedInPeriod,1);assert.equal(data.membership.memberRowsCreated,2);assert.equal(data.membership.currentApprovalShareOfCreatedCohort,0.5);assert.equal(data.quality.captureStateWithoutPaidAt,1);assert.equal(data.period.boundary,'[from,until)');assert.equal(data.readOnly,true);assert.ok(data.notMeasurable.includes('accounting_net_revenue'));assert.ok(data.notMeasurable.includes('historical_business_approval_rate'));
  await assert.rejects(()=>measure(8),/INVALID_MEASUREMENT_PERIOD/);await assert.rejects(()=>measure(7,'2099-01-01'),/INVALID_MEASUREMENT_PERIOD/);await assert.rejects(()=>measure(null),/INVALID_MEASUREMENT_PERIOD/);
  await pg.exec("set timezone='America/New_York'");const dst=await measure(7,'2026-03-10T00:00:00Z');assert.equal((Date.parse(dst.period.until)-Date.parse(dst.period.from))/1000,604800);
  await assert.rejects(pg.exec("update orders set paid_amount=1"),/permission denied/);
 }finally{await pg.close();}
});
test('captures and refunds retain currency, frozen destination, repeated payer semantics and unknown refund states without claiming revenue',async()=>{
 const {pg,as,measure}=await createCommerceMeasurementFixture();try{
  await row(pg,'prior',{paid:'2026-10-01',created:'2026-10-01'});
  await row(pg,'J1',{amount:1000,refund:100,refundCurrency:'JPY',provider:'paypal',review:true});
  await pg.exec("insert into paypal_refunds values('R1','J1','COMPLETED',100,'JPY','2026-10-17','2026-10-17'),('PENDING','J1','PENDING',99,'JPY','2026-10-17','2026-10-17')");
  await row(pg,'J2',{amount:200,status:'cancelled',payment:'refunded',refund:200,refundCurrency:'JPY',provider:'paypal'});await pg.exec("insert into paypal_refunds values('R2','J2','COMPLETED',200,'JPY','2026-10-18','2026-10-18')");
  await row(pg,'USD',{member:buyer2,amount:'10.25',currency:'USD',country:null,address:{countryCode:'TW'}});
  await row(pg,'UNKNOWN',{member:buyer2,amount:50,currency:'JPY',country:null,refund:2,refundCurrency:'USD'});
  await row(pg,'CONFLICT',{amount:30,country:'KR',address:{countryCode:'TW'},dispute:'open'});
  await row(pg,'legacy-refund',{amount:80,payment:'refunded',status:'cancelled',refund:0});
  await row(pg,'ledger-mismatch',{amount:10,refund:1,refundCurrency:'JPY',provider:'paypal'});
  await row(pg,'no-member',{member:null,amount:5});
  const before=(await pg.query('select jsonb_agg(o order by id) data from orders o')).rows[0].data;
  await as(admin);const data=await measure();assert.equal(data.orders.capturedInPeriod,8);assert.equal(data.orders.firstRecordedPayersInPeriod,1);assert.equal(data.orders.repeatRecordedPayersInPeriod,2);assert.equal(data.orders.distinctRecordedPayers,2);
  const jpy=data.captureCurrencyCountry.find(x=>x.currency==='JPY'&&x.country==='KR');assert.equal(jpy.recordedCaptureAmount,'1295');assert.equal(jpy.comparableRecordedRefundAmount,'300');assert.equal(jpy.retainedOnKnownRows,'905');assert.equal(jpy.unknownRefundStateOrders,2);assert.equal(jpy.cancelledOrdersWithCapture,2);assert.equal(jpy.reviewOrders,1);
  const usd=data.captureCurrencyCountry.find(x=>x.currency==='USD');assert.equal(usd.recordedCaptureAmount,'10.25');assert.equal(usd.country,'TW');assert.equal(usd.retainedOnKnownRows,'10.25');assert.equal(data.quality.capturedOrdersWithUnknownCountry,1);assert.equal(data.quality.capturedOrdersWithConflictingCountry,1);assert.equal(data.quality.capturedOrdersWithoutMember,1);
  assert.deepEqual(data.refundRecordsByProviderUpdate,[{currency:'JPY',records:2,recordedAmount:'300'}]);assert.equal(data.captureCurrencyCountry.some(x=>'totalJPY' in x),false);
  await pg.exec('reset role');assert.deepEqual((await pg.query('select jsonb_agg(o order by id) data from orders o')).rows[0].data,before);
  await as(admin);assert.deepEqual((await measure()).refundRecordsByProviderUpdate,data.refundRecordsByProviderUpdate);
 }finally{await pg.close();}
});
test('RFQ conversion uses distinct real order links for the same owner and request cohort rather than accepted labels or duplicate revisions',async()=>{
 const {pg,as,measure}=await createCommerceMeasurementFixture();try{
  const r1='10000000-0000-4000-8000-000000000001',r2='10000000-0000-4000-8000-000000000002',r3='10000000-0000-4000-8000-000000000003';
  const q1='20000000-0000-4000-8000-000000000001',q2='20000000-0000-4000-8000-000000000002',q3='20000000-0000-4000-8000-000000000003';
  await pg.query('insert into commercial_rfqs values($1,$4,$5,$6),($2,$4,$5,$6),($3,$4,$5,$7)',[r1,r2,r3,buyer,'accepted','2026-10-15','2026-10-01']);
  await pg.query("insert into commercial_quotations values($1,$4,'accepted','2026-10-15','2026-10-16'),($2,$4,'accepted','2026-10-16','2026-10-17'),($3,$5,'accepted','2026-10-15','2026-10-16')",[q1,q2,q3,r1,r2]);
  await row(pg,'valid1',{quotation:q1});await row(pg,'valid2',{quotation:q2});await row(pg,'other-owner',{member:buyer2,quotation:q3});
  await as(admin);const d=await measure();assert.equal(d.rfq.requestedCohort,2);assert.equal(d.rfq.currentlyAcceptedOfCohort,2);assert.equal(d.rfq.linkedOrderRfqOfCohort,1);assert.equal(d.rfq.linkedOrderShareOfRfqCohort,0.5);assert.equal(d.rfq.issuedRevisionsInPeriod,3);
 }finally{await pg.close();}
});
test('quality and consent sample expose missing/future/invalid data without PII, financial fallbacks or false zero denominators',async()=>{
 const {pg,as,measure}=await createCommerceMeasurementFixture();try{
  await row(pg,'future',{paid:'2099-01-01',created:'2099-01-01'});await row(pg,'bad-currency',{currency:'JPy'});await row(pg,'nan',{amount:'NaN'});await row(pg,'no-created',{created:null,paid:null});
  await pg.exec(`insert into traffic_events values(gen_random_uuid(),'${buyer}','page_view','2026-10-16'),(gen_random_uuid(),'${buyer}','page_view','2026-10-16'),(gen_random_uuid(),'${buyer2}','application_submitted','2026-10-17');insert into paypal_refunds values('NO-TIME','no-created','COMPLETED',1,'JPY',null,'2026-10-17'),('FUTURE','no-created','COMPLETED',1,'JPY','2099-01-01','2026-10-17')`);
  await as(admin);const d=await measure();assert.equal(d.orders.capturedInPeriod,0);assert.equal(d.rfq.linkedOrderShareOfRfqCohort,null);assert.equal(d.quality.captureStateWithFuturePaidAt,1);assert.equal(d.quality.captureStateWithInvalidAmountOrCurrency,2);assert.equal(d.quality.completedRefundsWithoutProviderTime,1);assert.equal(d.quality.completedRefundsWithFutureProviderTime,1);assert.equal(d.trafficSample.pageViewEvents,2);assert.equal(d.trafficSample.sessionsWithPageView,1);assert.equal(d.trafficSample.applicationSubmittedEvents,1);assert.equal(d.trafficSample.sample,'consented_collector_records_not_all_visitors');assert.doesNotMatch(JSON.stringify(d),new RegExp(buyer+'|'+buyer2+'|paid_amount|email|company_name|access_token'));
  await pg.exec('reset role;drop table traffic_events');await as(admin);assert.deepEqual((await measure()).trafficSample,{availability:'unavailable',reason:'TRAFFIC_SOURCE_UNAVAILABLE'});
 }finally{await pg.close();}
});
test('pending records are an as-observed request ledger and mismatched completed refunds never become known zero refunds',async()=>{
 const {pg,as,measure}=await createCommerceMeasurementFixture();try{
  await row(pg,'pending-owner',{provider:'paypal'});await row(pg,'bad-completed',{provider:'paypal'});await row(pg,'negative-infinity-time',{paid:'-infinity'});
  await pg.exec("insert into paypal_refunds values('P1','pending-owner','PENDING',12.25,'JPY','2026-10-17','2026-01-01'),('P2','pending-owner','PENDING',2,'USD','2026-10-17','2026-10-17'),('P-future','pending-owner','PENDING',1000,'JPY',null,'2099-01-01'),('P-null','pending-owner','PENDING',1000,'JPY',null,null),('P-bad','pending-owner','PENDING','NaN','JPY',null,'2026-10-17'),('wrong-completed','bad-completed','COMPLETED',1,'USD','2026-10-17','2026-10-17')");
  await as(admin);const d=await measure();assert.deepEqual(d.pendingRefundRecordsAsOfObservation,[{currency:'JPY',country:'KR',pendingRecords:1,recordedRequestedAmount:'12.25'},{currency:'USD',country:'KR',pendingRecords:1,recordedRequestedAmount:'2'}]);assert.equal(d.quality.pendingRefundsWithUnusableCreatedAt,2);assert.equal(d.quality.invalidPendingRefundRecords,1);assert.equal(d.quality.captureStateWithInvalidPaidAt,1);assert.equal(d.captureCurrencyCountry[0].unknownRefundStateOrders,1);assert.equal(d.captureCurrencyCountry[0].retainedOnKnownRows,'100');assert.equal(d.orders.currentlyUnreversedOrders,1);
 }finally{await pg.close();}
});
test('client contract accepts the actual SQL output, retains decimal precision and rejects malformed or ambiguous financial snapshots',async()=>{
 const {pg,as,measure}=await createCommerceMeasurementFixture();try{
  await row(pg,'precision',{amount:'99999999999999999.123456789',currency:'USD'});await as(admin);const snapshot=await measure();
  const source=await fs.readFile(new URL('../src/lib/commerceMetrics.ts',import.meta.url),'utf8');const exports={};vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,{exports,require:()=>({supabase:{}})});
  assert.equal(exports.parseCommerceMetrics(snapshot).orders.capturedInPeriod,1);assert.equal(exports.formatRecordedDecimal('USD',snapshot.captureCurrencyCountry[0].recordedCaptureAmount),'USD 99,999,999,999,999,999.123456789');
  const invalid=[x=>{x.captureCurrencyCountry[0].recordedCaptureAmount=999;},x=>{x.captureCurrencyCountry.push({...x.captureCurrencyCountry[0]});},x=>{x.membership.currentApprovalShareOfCreatedCohort=2;},x=>{x.membership.memberRowsCreated=Number.MAX_SAFE_INTEGER+1;},x=>{x.orders.unsupportedMetric=1;},x=>{x.notMeasurable=[];},x=>{x.period.from=x.period.until;},x=>{x.pendingRefundRecordsAsOfObservation=[{currency:'JPY',country:'KR',pendingRecords:1,recordedRequestedAmount:'NaN'}];}];
  for(const mutate of invalid){const malformed=structuredClone(snapshot);mutate(malformed);assert.throws(()=>exports.parseCommerceMetrics(malformed),/INVALID_COMMERCE_METRICS/);}
 }finally{await pg.close();}
});
