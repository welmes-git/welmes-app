import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
const root=new URL('../',import.meta.url),read=file=>fs.readFile(new URL(file,root),'utf8');
const base='http://127.0.0.1:4225',origin='https://welmes-account-fixture.supabase.co';
const admin='00000000-0000-0000-0000-000000000001',buyer='00000000-0000-0000-0000-000000000002';
let db,browser,server,buyerId;const calls=[];
before(async()=>{
 db=new PGlite({extensions:{pg_trgm,pgcrypto}});await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;create schema extensions;create extension pgcrypto;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select nullif(current_setting('request.jwt.role',true),'')$$;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,banned_until timestamptz);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,owner uuid,metadata jsonb);
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
 create publication supabase_realtime;grant usage on schema public,auth,storage to anon,authenticated,service_role;
 alter default privileges in schema public grant select,insert,update,delete on tables to anon,authenticated,service_role;
 alter default privileges in schema public grant usage,select on sequences to anon,authenticated,service_role;`);
 await db.exec(await read('supabase_schema.sql'));await db.exec(await read('supabase/bootstrap/commerce-relations.sql'));
 await db.query("insert into auth.users values($1,'admin@example.test','{\"company_name\":\"Synthetic admin\"}',now(),null)",[admin]);await db.query("update members set status='approved',is_admin=true where auth_id=$1",[admin]);
 for(const migration of (await fs.readdir(new URL('supabase/migrations/',root))).filter(n=>n.endsWith('.sql')&&n<='20261112_member_suspension.sql').sort())await db.exec(await read('supabase/migrations/'+migration));
 await db.query("insert into auth.users values($1,'buyer@example.test','{\"company_name\":\"Managed Buyer\"}',now(),null)",[buyer]);await db.query("update members set application_state='submitted' where auth_id=$1",[buyer]);await db.query("update members set status='approved' where auth_id=$1",[buyer]);buyerId=(await db.query('select id from members where auth_id=$1',[buyer])).rows[0].id;
 await db.query("select set_config('request.jwt.sub',$1,false),set_config('request.jwt.role','authenticated',false)",[admin]);await db.exec('set role authenticated');
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4225','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:'fixture-public-key',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite timeout')),20000);server.stdout.on('data',chunk=>{if(String(chunk).includes(base)){clearTimeout(timer);resolve();}});server.on('exit',code=>reject(Error(`Vite exited ${code}`)));});browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');await db?.close();});
async function setup(width){
 const page=await browser.newPage({viewport:{width,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const user={id:admin,email:'admin@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:'2026-10-01T00:00:00Z'};
 const token=`${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:admin,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.fixture`;
 await page.addInitScript(({user,token})=>{localStorage.setItem('sb-welmes-account-fixture-auth-token',JSON.stringify({access_token:token,refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user}));localStorage.setItem('welmes-lang','en');localStorage.setItem('welmes-admin-language','ko');},{user,token});
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin===base){if(url.pathname.startsWith('/api/'))return route.fulfill({json:{}});return route.continue();}if(url.origin!==origin)return route.abort();let data=[];
  try{
   const body=req.postData()?req.postDataJSON():{};
   if(url.pathname==='/auth/v1/user')data=user;
   else if(url.pathname==='/rest/v1/members'){const id=url.searchParams.get('auth_id')?.replace(/^eq\./,'');const rows=(await db.query('select * from members'+(id?' where auth_id=$1':''),id?[id]:[])).rows;data=id?rows[0]:rows;}
   else if(url.pathname==='/rest/v1/rpc/admin_console_page'){calls.push(body);data=(await db.query('select admin_console_page($1,$2,$3,$4,$5) result',[body.p_kind,body.p_offset,body.p_limit,body.p_filter,body.p_search])).rows[0].result;}
   else if(url.pathname==='/rest/v1/rpc/admin_console_snapshot')data=(await db.query('select admin_console_snapshot($1) result',[body.p_days])).rows[0].result;
   else if(url.pathname==='/rest/v1/rpc/admin_set_member_access'){calls.push(body);data=(await db.query('select admin_set_member_access($1,$2,$3,$4,$5,$6) result',[body.p_member_id,body.p_action,body.p_expected_status,body.p_expected_revision,body.p_reason,body.p_request_key])).rows[0].result;}
   else if(url.pathname==='/rest/v1/member_access_events'){const id=url.searchParams.get('member_id')?.replace(/^eq\./,'');data=(await db.query('select * from member_access_events where member_id=$1 order by created_at desc limit 20',[id])).rows;}
   else if(url.pathname.includes('catalog_facets'))data={total:0,brands:[],categories:[]};
   else if(url.pathname.includes('catalog_page'))data={total:0,items:[]};
   return route.fulfill({json:data});
  }catch(error){return route.fulfill({status:400,json:{message:error.message,code:error.code??'fixture'}});}
 });return {page,errors};
}
for(const width of [1440,390])test(`administrator suspension and restore use real SQL, explicit confirmation and stale-state recovery at ${width}px`,async()=>{
 const {page,errors}=await setup(width);
 try{
  await page.goto(base+'/admin?tab=members');await page.getByRole('button',{name:'Managed Buyer 상세 보기',exact:true}).click();let modal=page.getByRole('dialog');await modal.getByRole('heading',{name:'계정 거래 권한',exact:true}).waitFor();
  const reason=modal.getByLabel('작업 사유 (10~2,000자)',{exact:true}),action=modal.getByRole('button',{name:'거래 권한 정지',exact:true});assert.equal(await action.isDisabled(),true);await reason.fill('Account hold after explicit local review');assert.equal(await action.isDisabled(),true);await modal.getByLabel('대상 회원과 사유를 확인했습니다.',{exact:true}).check();await action.click();await modal.waitFor({state:'hidden'});
  assert.equal((await db.query('select status from members where id=$1',[buyerId])).rows[0].status,'suspended');
  await page.goto(base+'/admin?tab=members&filter=suspended');await page.getByRole('button',{name:'Managed Buyer 상세 보기',exact:true}).click();modal=page.getByRole('dialog');await modal.getByRole('button',{name:'이전 심사 상태로 복원',exact:true}).waitFor();await modal.getByLabel('작업 사유 (10~2,000자)',{exact:true}).fill('Restore after another explicit local review');await modal.getByLabel('대상 회원과 사유를 확인했습니다.',{exact:true}).check();await modal.getByRole('button',{name:'이전 심사 상태로 복원',exact:true}).click();await modal.waitFor({state:'hidden'});
  assert.equal((await db.query('select status from members where id=$1',[buyerId])).rows[0].status,'approved');assert.ok(calls.some(c=>c.p_filter==='suspended'));
  await page.goto(base+'/admin?tab=members');await page.getByRole('button',{name:'Managed Buyer 상세 보기',exact:true}).click();modal=page.getByRole('dialog');await modal.getByText('최근 계정 작업',{exact:true}).click();await modal.getByText('Restore after another explicit local review',{exact:false}).first().waitFor();await modal.getByText('최근 계정 작업',{exact:true}).click();await modal.getByLabel('작업 사유 (10~2,000자)',{exact:true}).fill('Stale user interface should never overwrite review');await modal.getByLabel('대상 회원과 사유를 확인했습니다.',{exact:true}).check();
  const revision=(await db.query('select access_revision from members where id=$1',[buyerId])).rows[0].access_revision;
  await db.query('select admin_set_member_access($1,$2,$3,$4,$5,$6)',[buyerId,'suspend','approved',revision,'Another operator reviewed this member',crypto.randomUUID()]);
  await modal.getByRole('button',{name:'거래 권한 정지',exact:true}).click();await modal.getByRole('status').filter({hasText:'상태가 변경됐습니다.'}).waitFor();assert.equal((await db.query('select access_revision from members where id=$1',[buyerId])).rows[0].access_revision,revision+1);
  await db.query('select admin_set_member_access($1,$2,$3,$4,$5,$6)',[buyerId,'restore','suspended',revision+1,'Another operator restored this member',crypto.randomUUID()]);
  await fs.mkdir('docs/audit/evidence/2026-10-25',{recursive:true});await page.screenshot({path:`docs/audit/evidence/2026-10-25/member-access-${width}.png`,fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.keyboard.press('Escape');await page.getByLabel('관리자 언어',{exact:true}).selectOption('ja');await page.locator('tr').filter({hasText:'Managed Buyer'}).getByRole('button').first().click();await page.getByRole('heading',{name:'アカウント取引権限',exact:true}).waitFor();assert.equal(await page.getByLabel('操作理由（10～2,000文字）',{exact:true}).isVisible(),true);assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
