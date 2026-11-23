import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import {renderMemberLifecycle} from '../supabase/functions/_shared/member-lifecycle-mail.ts';
import {renderInformationRequest} from '../supabase/functions/_shared/member-information-mail.ts';

async function workerFixture({mail=[],httpStatus=200}={}) {
  let handler,claimCalls=0;const writes=[],requests=[];
  const source=(await fs.readFile(new URL('../supabase/functions/member-mail-worker/index.ts',import.meta.url),'utf8')).replace(/^import .*$/gm, '');
  const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
  const secrets={SUPABASE_URL:'https://example.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'service-test',MEMBER_MAIL_WORKER_SECRET:'worker-test',RESEND_API_KEY:'provider-test',FROM_EMAIL:'WELMES <mail@example.test>',SITE_URL:'https://example.test',ADMIN_EMAIL:'admin@example.test'};
  vm.runInNewContext(js,{
    renderMemberLifecycle,renderInformationRequest,URL,Date,
    Deno:{env:{get:key=>secrets[key]},serve:fn=>{handler=fn;}},Response,AbortSignal,
    createClient:()=>({
      rpc:async()=>{claimCalls++;return {data:mail,error:null};},
      from:()=>({update:fields=>{writes.push(fields);const chain={eq:()=>chain,select:()=>chain,then:resolve=>Promise.resolve({data:[{id:'outbox-one'}],error:null}).then(resolve)};return chain;}}),
    }),
    fetch:async(url,options)=>{requests.push({url,options});return new Response(httpStatus===200?'{"id":"provider-one"}':'temporary failure',{status:httpStatus});},
  });
  return {handler,writes,requests,claims:()=>claimCalls};
}
const mail={id:'outbox-one',event:'changes_requested',audience:'member',attempts:1,payload:{email:'buyer@example.test',companyName:'<script>unsafe</script>',reason:'Replace your certificate'}};
test('mail worker refuses public callers without claiming any queued messages',async()=>{
 const w=await workerFixture();const r=await w.handler(new Request('https://example.test',{method:'POST'}));assert.equal(r.status,401);assert.equal(w.claims(),0);
});
test('mail worker escapes application data, uses a stable delivery key and persists successful delivery',async()=>{
 const w=await workerFixture({mail:[mail]});const r=await w.handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer worker-test'},body:'{}'}));assert.equal(r.status,200);assert.equal(w.claims(),1);assert.equal(w.requests.length,1);
 const sent=JSON.parse(w.requests[0].options.body);assert.equal(sent.to,mail.payload.email);assert.ok(sent.html.includes('&lt;script&gt;'));assert.ok(!sent.html.includes('<script>'));assert.ok(sent.html.includes('/register'));assert.equal(w.requests[0].options.headers['Idempotency-Key'],'welmes-member-mail-outbox-one');assert.equal(w.writes[1].status,'sent');assert.equal(w.writes[1].provider_message_id,'provider-one');
});
test('delivery provider failure leaves a durable retry instead of losing the message',async()=>{
 const w=await workerFixture({mail:[mail],httpStatus:503});await w.handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer worker-test'},body:'{}'}));assert.equal(w.writes[1].status,'failed');assert.ok(w.writes[1].last_error.includes('503'));assert.ok(Date.parse(w.writes[1].available_at)>Date.now());
});

test('retry reuses its frozen provider request rather than a new template or configuration',async()=>{
 const message={from:'original@example.test',to:mail.payload.email,subject:'Original',html:'<p>original</p>'};
 const w=await workerFixture({mail:[{...mail,rendered_message:message}]});
 await w.handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer worker-test'},body:'{}'}));
 assert.deepEqual(JSON.parse(w.requests[0].options.body),message);assert.equal(w.writes.length,1);
});

test('authenticated health check reports configuration without claiming or sending mail',async()=>{
 const w=await workerFixture({mail:[mail]});
 const response=await w.handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer worker-test'},body:JSON.stringify({mode:'health'})}));
 assert.equal(response.status,200);assert.equal(w.claims(),0);assert.equal(w.requests.length,0);
});
