import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {createOperationsHealthFixture,admin,buyer} from './fixtures/operations-health-fixture.mjs';
const base='http://127.0.0.1:4228',origin='https://welmes-operations-fixture.supabase.co';
let server,browser,fixture;
before(async()=>{
 fixture=await createOperationsHealthFixture();
 await fixture.pg.exec(`insert into member_mail_outbox values('failed',now()-interval '1 day',now(),null,8,now()-interval '1 day','{"email":"private@example.test","token":"PRIVATE_SECRET"}');insert into paypal_webhook_events values('ONLY-ONE',null,now()-interval '2 hours','{"token":"PRIVATE_SECRET"}');`);
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4228','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:'fixture-only',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes(base)){clearTimeout(timer);resolve();}});server.on('exit',code=>{clearTimeout(timer);reject(Error(`Vite exited ${code}`));});});
 browser=await chromium.launch();await fs.mkdir('docs/audit/evidence/2026-10-25',{recursive:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');await fixture?.pg.close();});
async function setup(page,actor=admin,language='ko'){
 const user={id:actor,email:'synthetic@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:'2026-10-01T00:00:00Z'};
 const member={id:actor,auth_id:actor,email:user.email,company_name:'Synthetic operations fixture',representative:'Synthetic operator',status:'approved',is_admin:actor===admin,application_state:'submitted'};
 const token=`${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:actor,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.fixture`;
 const session={access_token:token,refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user};
 const state={fail:false,malformed:false,calls:0,external:[],mutations:[]};
 await page.addInitScript(({session,language})=>{localStorage.setItem('sb-welmes-operations-fixture-auth-token',JSON.stringify(session));localStorage.setItem('welmes-lang',language);localStorage.setItem('welmes-admin-language',language);},{session,language});
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===base){if(url.pathname.startsWith('/api/'))return route.fulfill({json:{}});return route.continue();}
  if(url.origin!==origin){state.external.push(url.origin);return route.abort();}
  let body=[];
  if(url.pathname.includes('/rpc/admin_operations_health')){
   state.calls++;
   if(state.fail)return route.fulfill({status:503,json:{message:'Synthetic failure'}});
   try{
    body=await fixture.pg.transaction(async tx=>{await tx.query("select set_config('test.uid',$1,true)",[actor]);await tx.exec('set local role authenticated');return (await tx.query('select admin_operations_health() as data')).rows[0].data;});
    if(state.malformed)delete body.sections.webhooks;
   }catch(error){return route.fulfill({status:403,json:{message:error.message}});}
  }else if(url.pathname.includes('/auth/v1/user'))body=user;
  else if(url.pathname.includes('/rest/v1/members'))body=member;
  else if(request.method()!=='GET')state.mutations.push(url.pathname);
  return route.fulfill({json:body});
 });
 return state;
}
for(const width of [390,1440])test(`admin reads real SQL observations, unavailable data and retry without queue mutations at ${width}px`,async()=>{
 const page=await browser.newPage({viewport:{width,height:950}}),errors=[];page.on('pageerror',error=>errors.push(error.message));
 try{
  const state=await setup(page);await page.goto(base+'/admin/operations');await page.getByRole('heading',{name:'운영 확인',exact:true}).waitFor();
  const section=page.locator('[data-operations-section="memberMail"]');await section.getByText('실패 기록',{exact:true}).waitFor();
  assert.equal(await section.locator('dl').getByText('1건',{exact:true}).count()>0,true);
  await page.locator('[data-operations-section="paypalCreation"]').getByText('이 자료는 현재 DB에서 확인할 수 없습니다.',{exact:true}).waitFor();
  assert.doesNotMatch(await page.locator('body').innerText(),/private@example|PRIVATE_SECRET/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:`docs/audit/evidence/2026-10-25/operations-health-${width}.png`,fullPage:true});
  const calls=state.calls;await page.waitForTimeout(250);assert.equal(state.calls,calls,'no background polling or automatic recovery');
  state.fail=true;await page.getByRole('button',{name:'새로고침',exact:true}).click();await page.getByRole('alert').waitFor();assert.equal(await page.locator('[data-operations-section]').count(),0);
  state.fail=false;await page.getByRole('button',{name:'다시 조회',exact:true}).click();await section.getByText('실패 기록',{exact:true}).waitFor();
  state.malformed=true;await page.getByRole('button',{name:'새로고침',exact:true}).click();await page.getByRole('alert').waitFor();assert.equal(await page.locator('[data-operations-section]').count(),0);
  assert.deepEqual(errors,[]);assert.ok(state.external.every(value=>['https://cdn.jsdelivr.net','https://fonts.googleapis.com','https://api.frankfurter.app'].includes(value)),JSON.stringify(state.external));
  assert.equal((await fixture.pg.query('select attempts from member_mail_outbox')).rows[0].attempts,8);
 }finally{await page.close();}
});
test('a general member cannot load operations UI or call its SQL-backed RPC',async()=>{
 const page=await browser.newPage();try{
  const state=await setup(page,buyer);await page.goto(base+'/admin/operations');await page.getByText('관리자 계정으로 로그인해야 합니다.',{exact:true}).waitFor();
  assert.equal(state.calls,0);assert.equal(await page.locator('[data-operations-section]').count(),0);
  const response=await page.evaluate(async origin=>{const result=await fetch(origin+'/rest/v1/rpc/admin_operations_health',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});return {status:result.status,body:await result.text()};},origin);
  assert.equal(response.status,403);assert.match(response.body,/ADMIN_ONLY/);
 }finally{await page.close();}
});

test('Japanese administrators see translated observations and unavailable-state explanations',async()=>{
 const page=await browser.newPage();try{
  await setup(page,admin,'ja');await page.goto(base+'/admin/operations');await page.getByRole('heading',{name:'運用状況の確認',exact:true}).waitFor();
  await page.locator('[data-operations-section="memberMail"]').getByText('全記録',{exact:true}).waitFor();
  await page.locator('[data-operations-section="paypalCreation"]').getByText('この資料は現在のDBでは確認できません。',{exact:true}).waitFor();
  assert.doesNotMatch(await page.locator('body').innerText(),/[가-힣]/);
 }finally{await page.close();}
});
