import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';

const base='http://127.0.0.1:4297';
const userId='20000000-0000-4000-8000-000000000047';
const user={id:userId,email:'google-buyer@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'google',providers:['google']},user_metadata:{full_name:'Google Buyer',company_name:'Google Buyer'},email_confirmed_at:new Date().toISOString(),identities:[{id:'google-identity',provider:'google'}]};
const member={id:'30000000-0000-4000-8000-000000000047',auth_id:userId,email:user.email,company_name:'Google Buyer',representative:'Google Buyer',status:'pending',is_admin:false,application_state:'draft'};
const accessToken=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:userId,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
let server,browser;

before(async()=>{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4297','--strictPort'],{stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite startup timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes('127.0.0.1:4297')){clearTimeout(timer);resolve();}});});
 browser=await chromium.launch({headless:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});

async function wireAuth(page,{cancel=false,cancelAttempts=0,existing=false,noReferral=false}={}){
 const events={prepared:0,completed:[],authorize:[],exchanged:0,codeVerifiers:[],authUser:[],requests:[],memberResponses:[]};
 const memberRow=existing?{...member,status:'approved',application_state:'submitted'}:member;
 page.on('request',request=>{
  if(request.url().includes('/api/affiliate-signup'))events.authUser.push(request.headers().authorization||'');
 });
 await page.route('**/api/traffic**',route=>route.fulfill({status:200,contentType:'application/json',body:'{"enabled":false}'}));
 await page.route('**/api/affiliate-signup',async route=>{
  const body=route.request().postDataJSON();
  if(body.action==='prepare_google'){
   events.prepared++;assert.deepEqual(Object.keys(body),['action']);
   if(noReferral)return route.fulfill({status:200,contentType:'application/json',headers:{'set-cookie':'welmes-google-referral=; Max-Age=0; Path=/api/affiliate-signup; HttpOnly; SameSite=Lax'},body:'{"ok":true}'});
   return route.fulfill({status:200,contentType:'application/json',headers:{'set-cookie':'welmes-google-referral=synthetic.server.signed; Max-Age=900; Path=/api/affiliate-signup; HttpOnly; SameSite=Lax'},body:'{"ok":true}'});
  }
  if(body.action==='complete_google'){
   events.completed.push({body,authorization:route.request().headers().authorization||'',cookie:route.request().headers().cookie||''});
   return route.fulfill({status:200,contentType:'application/json',headers:{'set-cookie':'welmes-google-referral=; Max-Age=0; Path=/api/affiliate-signup; HttpOnly; SameSite=Lax'},body:'{"ok":true}'});
  }
  return route.fulfill({status:200,contentType:'application/json',body:'{"receipt":null}'});
 });
 await page.route('**/*.supabase.co/**',async route=>{
  const request=route.request(),url=new URL(request.url());
  events.requests.push({path:url.pathname,method:request.method(),query:url.search});
  if(url.pathname==='/auth/v1/authorize'){
   events.authorize.push({provider:url.searchParams.get('provider'),redirectTo:url.searchParams.get('redirect_to')});
   if(cancel || events.authorize.length<=cancelAttempts)return route.fulfill({status:302,headers:{location:`${base}/auth/callback?error=access_denied&error_description=User%20cancelled`}});
   return route.fulfill({status:302,headers:{location:`${base}/auth/callback?code=mock-google-code`}});
  }
  if(url.pathname==='/auth/v1/token'){
   events.exchanged++;const body=request.postDataJSON();events.codeVerifiers.push(body.code_verifier);
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({access_token:accessToken,token_type:'bearer',expires_in:3600,refresh_token:'google-refresh-fixture',user})});
  }
  if(url.pathname==='/auth/v1/user')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(user)});
  if(url.pathname.startsWith('/rest/v1/members')){
   events.memberResponses.push({status:200,body:memberRow});
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(memberRow)});
  }
  if(url.pathname.startsWith('/rest/v1/rpc/'))return route.fulfill({status:200,contentType:'application/json',body:'null'});
  return route.fulfill({status:200,contentType:'application/json',body:'[]'});
 });
 return events;
}

async function pageWithLocale(){const page=await browser.newPage();await page.addInitScript(()=>localStorage.setItem('welmes-lang','en'));return page;}

test('Google PKCE signup keeps referral receipt server-side and completes verified new-account attribution once',async()=>{
 const page=await pageWithLocale();const events=await wireAuth(page);
 try{
  await page.goto(`${base}/register`,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await page.waitForFunction(()=>location.pathname==='/auth/callback'||document.body.innerText.includes('Google sign-in could not be completed.'),null,{timeout:12000});
  if(page.url().includes('/auth/callback')) {
   await page.waitForFunction(()=>location.pathname==='/register'||document.body.innerText.includes('Google sign-in could not be completed.'),null,{timeout:15000});
   if(new URL(page.url()).pathname!=='/register') assert.fail(JSON.stringify({events,url:page.url(),text:await page.locator('body').innerText(),errorCode:await page.locator('[data-auth-callback-error]').getAttribute('data-auth-callback-error')}));
  }
  else assert.fail(JSON.stringify({events,url:page.url(),text:await page.locator('body').innerText()}));
  assert.equal(events.prepared,1);assert.equal(events.authorize.length,1);assert.equal(events.authorize[0].provider,'google');
  assert.equal(events.authorize[0].redirectTo,`${base}/auth/callback`);
  assert.equal(events.exchanged,1,JSON.stringify({events,url:page.url(),text:await page.locator('body').innerText()}));assert.ok(events.codeVerifiers[0]);
  assert.equal(events.completed.length,1);assert.equal(events.completed[0].authorization,`Bearer ${accessToken}`);
  assert.equal(events.completed[0].body.p_user,undefined);assert.equal(events.completed[0].body.referrer_id,undefined);
  assert.match(events.completed[0].cookie,/welmes-google-referral=synthetic\.server\.signed/);
  assert.deepEqual(events.completed[0].body,{action:'complete_google'});
  assert.ok(!JSON.stringify(events).includes('affiliate_signup_receipt'));
  await page.goto(`${base}/auth/callback?code=mock-google-code`,{waitUntil:'domcontentloaded'});
  await page.getByText('Google sign-in could not be completed. Try again or use email sign-in.',{exact:true}).waitFor();
  assert.equal(events.exchanged,1,'callback replay cannot exchange the code again');
  assert.equal(events.completed.length,1,'callback replay cannot create a second referral relation');
 }finally{await page.close();}
});

test('cancelled Google consent clears the claim attempt and retry starts fresh provider consent',async()=>{
 const page=await pageWithLocale();const events=await wireAuth(page,{cancelAttempts:1});
 try{
  await page.goto(`${base}/login`,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await page.waitForFunction(()=>location.pathname==='/auth/callback'||document.body.innerText.includes('Google sign-in could not be completed.'),null,{timeout:12000});
  await page.getByText('Google sign-in could not be completed. Try again or use email sign-in.',{exact:true}).waitFor();
  assert.equal(events.prepared,1);assert.equal(events.exchanged,0);assert.equal(events.completed.length,0);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('welmes-google-oauth-attempt')),null);
  await page.getByRole('button',{name:'Try again',exact:true}).click();
  await page.waitForURL(`${base}/register`,{timeout:15000});
  assert.equal(events.prepared,2,'retry prepares a new server-verified attempt');
  assert.equal(events.authorize.length,2,'retry actually restarts Google consent');
  assert.equal(events.exchanged,1);assert.equal(events.completed.length,1);
  assert.notEqual(events.codeVerifiers[0],undefined);
 }finally{await page.close();}
});

test('Google provider is hidden from an already authenticated member instead of silently linking accounts',async()=>{
 const page=await pageWithLocale();const key='sb-fixture-project000000000000-auth-token';
 await page.addInitScript(({key,user,token})=>localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'existing-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user})),{key,user,token:accessToken});
 const events=await wireAuth(page,{existing:true});
 try{
  await page.goto(`${base}/login`,{waitUntil:'domcontentloaded'});
  await page.locator('#signin-email').waitFor();
  assert.equal(await page.getByRole('button',{name:'Continue with Google'}).count(),0);
  assert.equal(events.authorize.length,0);
 }finally{await page.close();}
});

test('existing Google identity logs in without a new signup referral claim',async()=>{
 const page=await pageWithLocale();const events=await wireAuth(page,{existing:true,noReferral:true});
 try{
  await page.goto(`${base}/login`,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await page.waitForURL('**/auth/callback*',{timeout:10000});
  await page.waitForURL(`${base}/`,{timeout:15000});
  assert.equal(events.prepared,1);assert.equal(events.exchanged,1);assert.equal(events.completed.length,1);
  assert.equal(events.completed[0].body.action,'complete_google');
  assert.doesNotMatch(events.completed[0].cookie,/welmes-google-referral=[^;]+/);
 }finally{await page.close();}
});
