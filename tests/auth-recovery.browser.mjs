import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { loadLocalEnv } from '../scripts/lib/product-name-providers.mjs';
const env=loadLocalEnv(),base='http://127.0.0.1:4201';
const user={id:'00000000-0000-0000-0000-000000000001',email:'buyer@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:new Date().toISOString()};
const member={id:'10000000-0000-0000-0000-000000000001',auth_id:user.id,email:user.email,company_name:'Test business',representative:'Buyer',status:'approved',is_admin:false,application_state:'submitted'};
const token=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
const session={access_token:token,refresh_token:'test-refresh',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user};
const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
let server,browser;
before(async()=>{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4201','--strictPort'],{stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Startup timeout')),15000);server.stdout.on('data',b=>{if(String(b).includes('127.0.0.1:4201')){clearTimeout(timer);resolve();}});});
 browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});
async function setup(page,override=()=>false){
 await page.addInitScript(()=>localStorage.setItem('welmes-lang','en'));
 await page.route('**/*.supabase.co/**',async route=>{
  if(await override(route))return;
  const url=route.request().url();let body=[];
  if(url.includes('/auth/v1/user'))body=user;
  else if(url.includes('/auth/v1/token'))body=session;
  else if(url.includes('/auth/v1/logout'))return route.fulfill({status:204,body:''});
  else if(url.includes('/rest/v1/members'))body=member;
  else if(url.includes('catalog_facets'))body={total:0,brands:[],price_min:0,price_max:0};
  else if(url.includes('catalog_page'))body={total:0,items:[]};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
}
test('invalid reset access and expired callbacks show a request form, and invalid emails never call recovery',async()=>{
 const page=await browser.newPage();let requests=0;
 try {
  await setup(page,route=>{if(route.request().url().includes('/recover')){requests++;return route.fulfill({status:200,body:'{}'}).then(()=>true);}return false;});
  await page.goto(base+'/reset-password',{waitUntil:'domcontentloaded'});
  await page.locator('#recovery-email').waitFor();assert.equal(await page.locator('#reset-password').count(),0);
  await page.goto(base+'/login',{waitUntil:'domcontentloaded'});await page.locator('#signin-email').fill('invalid');
  await page.locator('form button[type=button]').last().click();await page.getByRole('alert').waitFor();assert.equal(requests,0);
  await page.goto(base+'/reset-password#error=access_denied&error_code=otp_expired',{waitUntil:'domcontentloaded'});
  await page.locator('#recovery-email').waitFor();assert.equal(await page.locator('#reset-password').count(),0);
 }finally{await page.close();}
});
test('recovery callback navigates from login, rejects mismatches, saves once and globally signs out',async()=>{
 const page=await browser.newPage();let updates=0,scope;
 try {
  await setup(page,async route=>{
   const url=route.request().url();
   if(url.includes('/auth/v1/user')&&route.request().method()==='PUT') {updates++;await new Promise(r=>setTimeout(r,150));await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(user)});return true;}
   if(url.includes('/auth/v1/logout')){scope=new URL(url).searchParams.get('scope');await route.fulfill({status:204,body:''});return true;}return false;
  });
  await page.goto(base+`/login#access_token=${token}&refresh_token=test-refresh&expires_in=3600&token_type=bearer&type=recovery`,{waitUntil:'domcontentloaded'});
  await page.waitForURL('**/reset-password');await page.locator('#reset-password').waitFor();
  await page.locator('#reset-password').fill('new-password-123');await page.locator('#reset-confirm').fill('different-password');await page.locator('button[type=submit]').click();await page.getByRole('alert').waitFor();assert.equal(updates,0);
  await page.locator('#reset-confirm').fill('new-password-123');await page.locator('button[type=submit]').click();
  await page.waitForURL('**/login');assert.equal(updates,1);assert.equal(scope,'global');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('welmes-password-recovery')),null);
 }finally{await page.close();}
});
test('approved login restores the requested internal page and trims email; backend errors allow retry',async()=>{
 const page=await browser.newPage();let calls=0,input;
 try {
  await setup(page,async route=>{
   if(route.request().url().includes('/auth/v1/token')) {
    calls++;input=route.request().postDataJSON();
    await route.fulfill({status:calls===1?400:200,contentType:'application/json',body:JSON.stringify(calls===1?{error_code:'invalid_credentials',message:'Invalid login credentials'}:session)});return true;
   }return false;
  });
  await page.goto(base+'/login?returnTo=%2Fproducts%3Fsearch%3Dface',{waitUntil:'domcontentloaded'});
  await page.locator('#signin-email').fill(' buyer@example.test ');await page.locator('#signin-password').fill('password-123');await page.locator('button[type=submit]').click();
  await page.getByRole('alert').waitFor();assert.equal(await page.locator('button[type=submit]').isDisabled(),false);
  await page.locator('button[type=submit]').click();await page.waitForURL('**/products?search=face');assert.equal(input.email,'buyer@example.test');assert.equal(calls,2);
 }finally{await page.close();}
});
test('a normal signed-in session cannot use the recovery form; delayed auth restore cannot undo logout',async()=>{
 const page=await browser.newPage();
 try {
  await setup(page);
  await page.addInitScript(({key,session})=>localStorage.setItem(key,JSON.stringify(session)),{key,session});
  await page.goto(base+'/reset-password',{waitUntil:'domcontentloaded'});await page.locator('#recovery-email').waitFor();assert.equal(await page.locator('#reset-password').count(),0);
  const signedOut=await page.evaluate(async()=>{
   const {useStore}=await import('/src/store/useStore.ts');
   await useStore.getState().initAuth();
   const restore=useStore.getState().initAuth();await useStore.getState().logout();await restore;
   return useStore.getState().isAuthenticated;
  });assert.equal(signedOut,false);
 }finally{await page.close();}
});

test('membership states route to their own workflows; unconfirmed emails can be resent',async()=>{
 for(const variant of [{status:'pending',application_state:'draft',path:'/register'},{status:'pending',application_state:'submitted',path:'/pending'},{status:'rejected',application_state:'submitted',path:'/pending'},{status:'approved',is_admin:true,path:'/admin'}]){
  const page=await browser.newPage();
  try {
   await setup(page,async route=>{
    if(route.request().url().includes('/rest/v1/members')){await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...member,...variant})});return true;}return false;
   });
   await page.goto(base+'/login',{waitUntil:'domcontentloaded'});await page.locator('#signin-email').fill(user.email);await page.locator('#signin-password').fill('password-123');await page.locator('button[type=submit]').click();await page.waitForURL('**'+variant.path);
  }finally{await page.close();}
 }
 const page=await browser.newPage();let resent=0;
 try {
  await setup(page,async route=>{
   if(route.request().url().includes('/auth/v1/token')){await route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error_code:'email_not_confirmed',message:'Email not confirmed'})});return true;}
   if(route.request().url().includes('/auth/v1/resend')){resent++;await route.fulfill({status:200,contentType:'application/json',body:'{}'});return true;}return false;
  });
  await page.goto(base+'/login',{waitUntil:'domcontentloaded'});await page.locator('#signin-email').fill(user.email);await page.locator('#signin-password').fill('password-123');await page.locator('button[type=submit]').click();await page.getByRole('button',{name:'Resend confirmation email'}).click();await page.waitForTimeout(100);assert.equal(resent,1);
 }finally{await page.close();}
});
