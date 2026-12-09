import test from 'node:test';
import assert from 'node:assert/strict';
import {runAffiliateWorker,deliverAffiliateAlerts} from '../server/affiliate-worker.mjs';

test('shared worker skips an overlapping lease and records bounded batches with partial errors',async()=>{
 const calls=[];let batch=0;
 const rpc=async(name,args)=>{calls.push([name,args]);return {data:name==='begin_affiliate_worker'?'run':name==='claim_affiliate_outbox'?(batch++===0?Array.from({length:25},(_,id)=>({id})):[{id:26}]):name==='finish_affiliate_outbox'?{ok:args.p_id!==3}:name==='evaluate_affiliate_alerts'?{}:null,error:null};};
 const result=await runAffiliateWorker(rpc);
 assert.equal(result.claimed,26);assert.equal(result.processed,25);assert.equal(result.deferred,1);
 const finish=calls.find(([n])=>n==='finish_affiliate_worker')[1];
 assert.deepEqual([finish.p_claimed,finish.p_processed,finish.p_deferred],[26,25,1]);
 const overlap=await runAffiliateWorker(async()=>({data:null,error:null}));
 assert.equal(overlap.skipped,true);
});
test('worker transport failure is recorded before health evaluation and never reported successful',async()=>{
 const calls=[];
 const result=await runAffiliateWorker(async(name,args)=>{calls.push([name,args]);return name==='begin_affiliate_worker'?{data:'run'}:name==='claim_affiliate_outbox'?{error:{message:'private database error'}}:{data:{}};});
 assert.equal(result.ok,false);assert.equal(calls.find(([n])=>n==='finish_affiliate_worker')[1].p_error_code,'WORKER_PROCESSING_FAILED');
 assert.equal(JSON.stringify(result).includes('private database error'),false);
});
test('alerts require an explicit destination, preserve retry identity, and distinguish provider acceptance from receipt',async()=>{
 let requests=0;const calls=[];
 const rpc=async(name,args)=>{calls.push([name,args]);return {data:[{id:'alert-delivery',attempt:2,kind:'opened',alert_key:'queue_old'}]};};
 assert.equal((await deliverAffiliateAlerts(rpc,{})).configured,false);assert.equal(calls.length,0);
 const result=await deliverAffiliateAlerts(rpc,{apiKey:'test-only-secret',from:'ops@example.test',to:'qa@example.test',fetchImpl:async(url,init)=>{
  requests++;assert.equal(url,'https://api.resend.com/emails');assert.equal(init.headers['Idempotency-Key'],'affiliate-alert-alert-delivery');
  assert.deepEqual(JSON.parse(init.body).to,['qa@example.test']);return Response.json({id:'provider-receipt'});
 }});
 assert.equal(result.sent,1);assert.equal(result.received,0);assert.equal(requests,1);
 assert.equal(calls.find(([n])=>n==='finish_affiliate_alert_delivery')[1].p_reference,'provider-receipt');
});
