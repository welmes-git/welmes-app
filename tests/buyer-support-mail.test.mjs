import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
async function fixture({mail=[],status=200,dispatch=true,cleanup=[]}={}){
 let handler,claims=0;const writes=[],requests=[];
 const transpile=source=>ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
 const copy=transpile((await fs.readFile(new URL('../supabase/functions/buyer-support-mail/copy.ts',import.meta.url),'utf8')).replaceAll('export ',''));
 const source=(await fs.readFile(new URL('../supabase/functions/buyer-support-mail/index.ts',import.meta.url),'utf8')).replace(/^import .*\n/gm,'').replace('export function renderSupportMail','function renderSupportMail');
 const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'service-key',MEMBER_MAIL_WORKER_SECRET:'worker-secret',RESEND_API_KEY:'resend-test',FROM_EMAIL:'WELMES <noreply@example.test>',ADMIN_EMAIL:'staff@example.test',SITE_URL:'https://example.test'};
 const chain={eq:()=>chain,is:()=>chain,lt:()=>chain,in:()=>chain,limit:()=>chain,then:resolve=>Promise.resolve({data:[],error:null}).then(resolve)};
 vm.runInNewContext(copy+'\n'+transpile(source),{Deno:{env:{get:key=>env[key]},serve:fn=>handler=fn},Response,AbortSignal,
 createClient:()=>({rpc:async(name)=>{if(name==='claim_buyer_support_mail'){claims++;return {data:mail,error:null};}return {data:name==='begin_buyer_support_dispatch'?dispatch:name==='claim_buyer_support_cleanup'?cleanup:[],error:null};},from:()=>({update:value=>{writes.push(value);return chain},select:()=>chain,delete:()=>chain}),storage:{from:()=>({remove:async()=>({error:null})})}}),
 fetch:async(url,options)=>{requests.push({url,options});return new Response('{}',{status})}
 });
 return {handler,writes,requests,claims:()=>claims};
}
const mail={id:'test-mail',room_id:'test-room',kind:'reply',attempts:1,payload:{email:'buyer@example.test',number:'W-000001',language:'ja',link:'/ja/support#resume=secret'}};
test('support mail is protected; Japanese reply preserves branded design and private fragment link',async()=>{
 const f=await fixture({mail:[mail]});assert.equal((await f.handler(new Request('https://example.test',{method:'POST'}))).status,401);assert.equal(f.claims(),0);
 const r=await f.handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer worker-secret'}}));assert.equal(r.status,200);
 const sent=JSON.parse(f.requests[0].options.body);assert.equal(sent.to,'buyer@example.test');assert.ok(sent.subject.includes('返信'));assert.ok(sent.html.includes('#FAFAF8'));assert.ok(sent.html.includes('/ja/support#resume=secret'));assert.equal(f.requests[0].options.headers['Idempotency-Key'],'welmes-support-test-mail');assert.equal(f.writes[0].status,'sent');
});
test('provider failure retains durable retry; staff notifications use configured staff recipient',async()=>{
 const f=await fixture({mail:[{...mail,kind:'staff'}],status:503});await f.handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer worker-secret'}}));
 assert.equal(JSON.parse(f.requests[0].options.body).to,'staff@example.test');assert.equal(f.writes[0].status,'failed');assert.ok(Date.parse(f.writes[0].available_at)>Date.now());
});

test('cancelled or revoked dispatch is never sent after a claim',async()=>{const f=await fixture({mail:[mail],dispatch:false});await f.handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer worker-secret'}}));assert.equal(f.requests.length,0);});
