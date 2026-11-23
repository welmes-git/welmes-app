import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import * as payments from '../server/payments.mjs';

const completed={id:'PP',status:'COMPLETED',purchase_units:[{custom_id:'O',payments:{captures:[{id:'CAP',status:'COMPLETED',amount:{value:'100',currency_code:'JPY'}}]}}]};
async function fixture({postError=true,getError=false,providerResult=completed,begun={already_paid:false,requery_first:false},beginError=null,payError=null,version=1,adminAllowed=true}={}){
 const source=await fs.readFile(new URL('../api/paypal.ts',import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const exported={},calls=[],rpc=[];
 const client={auth:{getUser:async()=>({data:{user:{id:'00000000-0000-0000-0000-000000000001'}},error:null})},rpc:async(name,args)=>{rpc.push({name,args});return {data:name==='begin_paypal_capture'?begun:name==='payment_integrity_version'?version:name==='is_admin'?adminAllowed:null,error:name==='begin_paypal_capture'?beginError:name==='mark_order_paid'?payError:null};},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{id:'O',paypal_order_id:'PP',refunded_amount:0,dispute_status:null,status:'pending',charge_amount:100,charge_currency:'JPY',payment_status:'unpaid',total:100,subtotal:100,vat:0},error:null})})})})};
 vm.runInNewContext(js,{exports:exported,Buffer,Headers,Request,Response,URL,process:{env:{SUPABASE_URL:'https://db.test',SUPABASE_SERVICE_ROLE_KEY:'service',SUPABASE_ANON_KEY:'anon',PAYPAL_CLIENT_ID:'client',PAYPAL_CLIENT_SECRET:'secret'}},require:name=>name==='@supabase/supabase-js'?{createClient:()=>client}:payments,fetch:async(url,init={})=>{
  calls.push({url,init});
  if(url.endsWith('/token'))return new Response(JSON.stringify({access_token:'provider-token'}));
  if(url.endsWith('/capture')&&postError)throw new Error('network response lost');
  if(!url.endsWith('/capture')&&getError)throw new Error('provider unavailable');
  return new Response(JSON.stringify(providerResult));
 }});
 return {handler:exported.default,calls,rpc};
}
const capture=async f=>{const res=await f.handler(new Request('https://test/api/paypal?action=capture',{method:'POST',headers:{authorization:'Bearer buyer-token','content-type':'application/json'},body:JSON.stringify({orderId:'O',paypalOrderId:'PP'})}));return {status:res.status,body:await res.json()};};

test('capture response loss is recovered by provider GET without releasing stock or recapturing',async()=>{
 const f=await fixture();const res=await capture(f);assert.equal(res.status,200);assert.equal(res.body.captureId,'CAP');
 assert.deepEqual(f.rpc.map(c=>c.name),['begin_paypal_capture','mark_order_paid']);
 assert.ok(f.calls.some(c=>c.url.endsWith('/PP')&&!c.init.method));
 assert.equal(f.calls.filter(c=>c.url.endsWith('/capture')).length,1);
 assert.equal(f.calls.find(c=>c.url.endsWith('/capture')).init.headers['PayPal-Request-Id'],'cap-O');
});

test('unknown provider result stays pending with durable reservation and no failure/cancellation/refund calls',async()=>{
 const f=await fixture({getError:true});const res=await capture(f);assert.equal(res.status,202);assert.equal(res.body.code,'PAYMENT_PENDING');
 assert.deepEqual(f.rpc.map(c=>c.name),['begin_paypal_capture']);
 const pending=await fixture({postError:false,providerResult:{status:'PENDING',purchase_units:[{payments:{captures:[{id:'CAP',status:'PENDING'}]}}]}});
 assert.equal((await capture(pending)).status,202);assert.deepEqual(pending.rpc.map(c=>c.name),['begin_paypal_capture']);
});

test('retry queries provider before attempting capture and never repeats a completed capture',async()=>{
 const f=await fixture({begun:{already_paid:false,requery_first:true,retry_capture_allowed:true}});assert.equal((await capture(f)).status,200);
 assert.equal(f.calls.filter(c=>c.url.endsWith('/capture')).length,0);
 const expired=await fixture({begun:{requery_first:true,retry_capture_allowed:false},providerResult:{status:'APPROVED'}});
 assert.equal((await capture(expired)).status,202);assert.equal(expired.calls.filter(c=>c.url.endsWith('/capture')).length,0);
});

test('missing migration/invalid binding fail closed before any provider capture',async()=>{
 const f=await fixture({beginError:{message:'function missing'}});assert.equal((await capture(f)).status,503);assert.equal(f.calls.length,0);
 const missing=await fixture({version:null});const res=await missing.handler(new Request('https://test/api/paypal?action=create',{method:'POST',headers:{authorization:'Bearer buyer-token'},body:'{}'}));
 assert.equal(res.status,503);assert.deepEqual(missing.rpc.map(c=>c.name),['payment_integrity_version']);assert.equal(missing.calls.length,0);
});

test('verified capture settlement failure and amount mismatch persist manual review without releasing stock',async()=>{
 const f=await fixture({postError:false,payError:{message:'PAYMENT_RECONCILIATION_REQUIRED'}});assert.equal((await capture(f)).status,503);assert.equal(f.rpc.at(-1).name,'review_paypal_payment');
 const mismatched=structuredClone(completed);mismatched.purchase_units[0].payments.captures[0].amount.value='1';
 const mismatch=await fixture({postError:false,providerResult:mismatched});assert.equal((await capture(mismatch)).status,409);
 assert.deepEqual(mismatch.rpc.map(c=>c.name),['begin_paypal_capture','review_paypal_payment']);
 assert.equal(mismatch.calls.some(c=>c.url.endsWith('/refund')),false);
});


test('administrator reconciliation verifies provider data and records evidence; a buyer cannot invoke it',async()=>{
 const request=()=>new Request('https://test/api/paypal?action=reconcile',{method:'POST',headers:{authorization:'Bearer caller-token'},body:JSON.stringify({orderId:'O',reason:'PayPal transaction checked',amount:1,paypalOrderId:'FORGED'})});
 const buyer=await fixture({adminAllowed:false});assert.equal((await buyer.handler(request())).status,403);assert.equal(buyer.calls.length,0);
 const admin=await fixture();const response=await admin.handler(request());assert.equal(response.status,200);assert.equal((await response.json()).reconciled,true);
 assert.equal(admin.calls.filter(c=>c.url.endsWith('/capture')||c.url.endsWith('/refund')).length,0);
 const saved=admin.rpc.find(c=>c.name==='reconcile_paypal_capture').args;
 assert.equal(saved.p_amount,100);assert.equal(saved.p_evidence.paypal_order_id,'PP');assert.equal(saved.p_evidence.capture_status,'COMPLETED');
});

test('a concurrent already-paid capture returns the full frozen checkout summary',async()=>{
 const f=await fixture({begun:{already_paid:true}});const res=await capture(f);
 assert.equal(res.status,200);assert.equal(res.body.alreadyPaid,true);
 assert.deepEqual({subtotal:res.body.subtotal,vat:res.body.vat,total:res.body.total,chargeCurrency:res.body.chargeCurrency,chargeAmount:res.body.chargeAmount},{subtotal:100,vat:0,total:100,chargeCurrency:'JPY',chargeAmount:100});
 assert.equal(f.calls.length,0);
});
