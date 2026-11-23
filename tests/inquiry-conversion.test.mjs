import test from 'node:test';
import assert from 'node:assert/strict';
import { issueInquiryReceipt, inquiryConversion, inquiryGuestIdentity } from '../server/inquiry-conversion.mjs';
import { collectTraffic } from '../api/traffic.ts';
import { buyerSupport } from '../server/buyer-support.mjs';
import { attribution } from '../server/traffic-attribution.mjs';
const key = 'test-server-secret', cookie = `__Host-welmes_support=${'a'.repeat(64)}`;
const room = '11111111-1111-4111-8111-111111111111';
const identity = inquiryGuestIdentity(cookie);
const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: key, TRAFFIC_ANALYTICS_ENABLED: '1' };
const event = receipt => ({ event:'inquiry_submitted',page:'/support',language:'zh-TW',device:'mobile',event_id:'22222222-2222-4222-8222-222222222222',session_id:'33333333-3333-4333-8333-333333333333',attribution:attribution('', 'https://www.google.com'),receipt });
const request = (receipt, overrides={}) => new Request('https://www.welmes.business/api/traffic', { method:'POST',headers:{origin:'https://www.welmes.business','content-type':'application/json',cookie,...overrides},body:JSON.stringify(event(receipt)) });

test('proof expires, binds to the buyer and inquiry, and deduplicates retries/replies by room', () => {
  const proof = issueInquiryReceipt(room, identity, key, 1_000_000);
  const conversion = inquiryConversion(proof, identity, key, 1_000_001);
  assert.ok(conversion);
  assert.equal(inquiryConversion(issueInquiryReceipt(room, identity, key, 1_000_100), identity, key, 1_000_101), conversion);
  for (const [p, who, secret, now] of [[proof,'other',key,1_000_001],[proof,identity,'other',1_000_001],[proof,identity,key,1_300_001],[proof,identity,key,900_000],[proof+'.extra',identity,key,1_000_001],[proof.slice(0,-1)+'z',identity,key,1_000_001]]) assert.equal(inquiryConversion(p,who,secret,now),null);
  assert.equal(issueInquiryReceipt('invalid',identity,key),undefined);
});

test('guest conversion requires a saved-inquiry proof; proof and contact data never enter analytics storage', async () => {
  const saved=[];
  const db={rpc:async(name,args)=>{saved.push({name,args});return {error:null};}};
  const proof=issueInquiryReceipt(room,identity,key);
  assert.equal((await collectTraffic(request(proof),env,{db})).status,204);
  assert.equal(saved.length,1);
  assert.equal(saved[0].args.p_event.language,'zh-TW');
  assert.ok(saved[0].args.p_conversion);
  assert.equal(JSON.stringify(saved).includes(proof),false);
  assert.equal((await collectTraffic(request(proof,{cookie:''}),env,{db})).status,403);
  assert.equal((await collectTraffic(request(undefined),env,{db})).status,401);
  assert.equal((await collectTraffic(request(proof,{origin:'https://evil.example'}),env,{db})).status,403);
  assert.equal((await collectTraffic(request(proof,{dnt:'1'}),env,{db})).status,204);
  assert.equal((await collectTraffic(request(proof,{'sec-gpc':'1'}),env,{db})).status,204);
  assert.equal(saved.length,1);
});

test('support issues a proof only after a new inquiry is durably saved, never for failures or replies', async () => {
  let fail=false;
  const db={rpc:async(name)=>name==='buyer_support_api'?{data:{roomId:room,message:{id:room}},error:fail?{message:'unavailable'}:null}:{data:true,error:null}};
  const send=existing=>new Request('https://www.welmes.business/api/support',{method:'POST',headers:{origin:'https://www.welmes.business','content-type':'application/json',cookie},body:JSON.stringify({action:'send',key:'aaaaaaa-bbbbbbb-ccccccc',email:'buyer@example.test',content:'Request product availability',...(existing?{roomId:room}:{})})});
  const result=await (await buyerSupport(send(false),env,{db})).json();
  assert.ok(inquiryConversion(result.analyticsReceipt,identity,key));
  assert.equal((await (await buyerSupport(send(true),env,{db})).json()).analyticsReceipt,undefined);
  fail=true;
  const failure=await buyerSupport(send(false),env,{db});
  assert.equal(failure.status,503);
  assert.equal((await failure.json()).analyticsReceipt,undefined);
});
