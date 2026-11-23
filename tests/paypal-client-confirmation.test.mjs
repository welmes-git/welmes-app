import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
async function fixture(status,payload){
 const source=await fs.readFile(new URL('../src/lib/paypal.ts',import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const exports={};vm.runInNewContext(js,{exports,require:name=>name==='./supabase'?{supabase:{auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})}}}:{toOrderLines:()=>[]},fetch:async()=>new Response(JSON.stringify(payload),{status}),Response});return exports;
}
const complete={orderId:'O',subtotal:100,vat:0,total:100,chargeCurrency:'JPY',chargeAmount:100,alreadyPaid:false};
test('browser transport never treats HTTP202 or pending payload as completed payment',async()=>{
 for(const [status,payload] of [[202,{code:'PAYMENT_PENDING',orderId:'O'}],[200,{...complete,code:'PAYMENT_PENDING'}]]){
  const api=await fixture(status,payload);await assert.rejects(()=>api.capturePayPalOrder('PP','O'),e=>e.code==='PAYMENT_PENDING');
 }
});
test('completed payment needs exact order binding and a complete frozen money summary',async()=>{
 const api=await fixture(200,complete);assert.equal((await api.capturePayPalOrder('PP','O')).chargeAmount,100);
 for(const payload of [{orderId:'O',alreadyPaid:true,total:100},{...complete,orderId:'OTHER'},{...complete,chargeAmount:null},{...complete,vat:-1}]){
  const broken=await fixture(200,payload);await assert.rejects(()=>broken.capturePayPalOrder('PP','O'),e=>e.code==='PAYMENT_RECONCILIATION_REQUIRED');
 }
});
