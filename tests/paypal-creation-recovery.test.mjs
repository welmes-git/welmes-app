import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import * as crypto from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import * as payments from '../server/payments.mjs';
const read=name=>fs.readFile(new URL('../'+name,import.meta.url),'utf8');
const hash='a'.repeat(64),otherHash='b'.repeat(64);
test('creation guard preserves one request hash, original retry deadline, service authority and uncertain reservation',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create table orders(id text primary key,status text,payment_status text,payment_provider text,payment_review_required boolean default false,paypal_order_id text);insert into orders values('O','pending','unpaid','paypal',false,null);grant select,update on orders to authenticated;`);
  await db.exec(await read('supabase/migrations/20261114_paypal_creation_recovery.sql'));
  const begin=async(h=hash,reused=false)=>db.query('select begin_paypal_order_creation($1,$2,$3) as result',['O',h,reused]);
  await assert.rejects(()=>begin(hash,true),/CHECKOUT_CREATION_REVIEW_REQUIRED/);
  await begin();const first=(await db.query("select paypal_creation_started_at::text at from orders where id='O'")).rows[0].at;
  await begin(hash,true);assert.equal((await db.query("select paypal_creation_started_at::text at from orders where id='O'")).rows[0].at,first);
  await assert.rejects(()=>begin(otherHash,true),/CHECKOUT_IDEMPOTENCY_CONFLICT/);
  await assert.rejects(()=>db.exec("update orders set status='cancelled' where id='O'"),/PAYPAL_CREATION_OUTCOME_UNKNOWN/);
  await db.exec("set role authenticated");await assert.rejects(()=>begin(),/permission denied/);await assert.rejects(()=>db.exec("update orders set paypal_creation_inflight=false"),/SETTLEMENT_SERVICE_REQUIRED/);
  await db.exec("reset role;update orders set paypal_creation_started_at=now()-interval '7 hours'");await assert.rejects(()=>begin(hash,true),/CHECKOUT_CREATION_REVIEW_REQUIRED/);
  await db.query('select bind_paypal_order($1,$2)',['O','PP']);assert.equal((await begin(hash,true)).rows[0].result.paypal_order_id,'PP');
  assert.equal((await db.query("select paypal_creation_inflight from orders where id='O'")).rows[0].paypal_creation_inflight,false);
  await db.exec("update orders set payment_status='refunded',status='cancelled'");await assert.rejects(()=>begin(hash,true),/PAYMENT_RECONCILIATION_REQUIRED/);
 }finally{await db.close();}
});
const shipping={company:'Fixture',recipient:'Fixture buyer',phone:'+81000000000',addressLine1:'1 Test Street',city:'Test City',zipCode:'10000',country:'Japan',countryCode:'JP'};
const body={items:[{product_id:1,quantity:1}],shipping,idempotencyKey:'attempt-key'};
async function fixture(){
 const source=await read('api/paypal.ts');const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const state={user:'A',order:null,providerFailure:true,providerStatus:'CREATED',version:1,calls:[],rpcs:[],creates:0};
 const frozen={order_id:'O',subtotal:100,vat:0,total:100,charge_currency:'JPY',charge_amount:100,fx_rate:1};
 const client={auth:{getUser:async()=>({data:{user:{id:state.user}},error:null})},from:table=>{
  if(table==='fx_rates')return {select:async()=>({data:payments.TRACKED_CURRENCIES.map(currency=>({currency,rate_jpy:1,source:'manual',fetched_at:new Date().toISOString()})),error:null})};
  const filters={};const q={select:()=>q,eq:(key,value)=>{filters[key]=value;return q;},maybeSingle:async()=>({data:table==='members'?{id:state.user}:state.order&&Object.entries(filters).every(([key,value])=>state.order[key]===value)?structuredClone(state.order):null,error:null})};return q;
 },rpc:async(name,args)=>{
  state.rpcs.push({name,args});let data=null,error=null;
  if(name==='payment_integrity_version')data=1;
  if(name==='paypal_creation_recovery_version')data=state.version;
  if(name==='place_order'){if(!state.order){state.creates++;state.order={...frozen,id:'O',member_id:state.user,idempotency_key:args.p_idempotency_key,payment_provider:'paypal',status:'pending',payment_status:'unpaid',paypal_creation_inflight:false};data={...frozen,reused:false};}else data={...frozen,reused:true};}
  if(name==='begin_paypal_order_creation'){
   if(state.order.paypal_create_request_hash&&state.order.paypal_create_request_hash!==args.p_request_hash)error={message:'CHECKOUT_IDEMPOTENCY_CONFLICT'};
   else if(state.order.paypal_order_id)data={paypal_order_id:state.order.paypal_order_id};
   else if(state.expired)error={message:'CHECKOUT_CREATION_REVIEW_REQUIRED'};
   else{state.order.paypal_create_request_hash=args.p_request_hash;state.order.paypal_creation_inflight=true;state.order.paypal_creation_started_at=new Date().toISOString();data={retry_allowed:true};}
  }
  if(name==='bind_paypal_order')state.order.paypal_order_id=args.p_paypal_order_id;
  return {data,error};
 }};
 const exports={};vm.runInNewContext(js,{exports,Buffer,URL,Headers,Request,Response,process:{env:{SUPABASE_URL:'https://db.test',SUPABASE_SERVICE_ROLE_KEY:'fixture',SUPABASE_ANON_KEY:'fixture',PAYPAL_CLIENT_ID:'fixture',PAYPAL_CLIENT_SECRET:'fixture'}},require:name=>name==='@supabase/supabase-js'?{createClient:()=>client}:name==='node:crypto'?crypto:payments,fetch:async(url,init={})=>{
  state.calls.push({url,method:init.method||'GET',headers:init.headers});if(url.endsWith('/token'))return new Response('{"access_token":"fixture"}');
  if(init.method==='POST'){if(state.providerFailure)throw Error('lost create response');return new Response('{"id":"PP","status":"CREATED"}');}
  return new Response(JSON.stringify({id:'PP',status:state.providerStatus}));
 }});
 const call=async(action,payload=body)=>{const response=await exports.default(new Request('https://test/api/paypal?action='+action,{method:'POST',headers:{authorization:'Bearer fixture'},body:JSON.stringify(payload)}));return {status:response.status,body:await response.json()};};return {state,call};
}
test('lost provider create preserves reservation; same request resumes once and an existing binding causes no provider POST',async()=>{
 const {state,call}=await fixture();const first=await call('create');assert.equal(first.status,202);assert.equal(first.body.code,'PAYMENT_PENDING');assert.equal(state.creates,1);assert.equal(state.rpcs.some(r=>r.name.includes('cancel')),false);
 const recovered=await call('recover',{idempotencyKey:'attempt-key'});assert.equal(recovered.body.found,true);assert.equal(recovered.body.retryAllowed,true);
 state.providerFailure=false;const resumed=await call('resume_create',{idempotencyKey:'attempt-key'});assert.equal(resumed.status,200);assert.equal(resumed.body.paypalOrderId,'PP');
 const posts=state.calls.filter(r=>r.method==='POST'&&!r.url.endsWith('/token'));assert.equal(posts.length,2);assert.equal(posts[0].headers['PayPal-Request-Id'],posts[1].headers['PayPal-Request-Id']);
 const count=state.calls.length;assert.equal((await call('create')).status,200);assert.equal(state.calls.length,count);assert.equal(state.creates,1);
 assert.equal((await call('create',{...body,shipping:{...shipping,city:'Changed destination'}})).status,409);
 const before=state.calls.filter(r=>r.method==='POST').length;const lookup=await call('recover',{orderId:'O'});assert.equal(lookup.body.providerStatus,'CREATED');assert.equal(state.calls.filter(r=>r.method==='POST'&&!r.url.endsWith('/token')).length,2);assert.ok(state.calls.filter(r=>r.method==='POST').length>=before);
});
test('owner-scoped lookup cannot recover another buyer; missing migration and expired retry cause no provider creation',async()=>{
 const {state,call}=await fixture();state.version=null;assert.equal((await call('create')).status,503);assert.equal(state.creates,0);assert.equal(state.calls.length,0);
 state.version=1;await call('create');state.user='B';assert.deepEqual((await call('recover',{idempotencyKey:'attempt-key'})).body,{found:false});
 state.user='A';state.expired=true;const n=state.calls.length;assert.equal((await call('resume_create',{orderId:'O'})).status,409);assert.equal(state.calls.length,n);
});
