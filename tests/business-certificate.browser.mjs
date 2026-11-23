import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { loadLocalEnv } from '../scripts/lib/product-name-providers.mjs';
let server, browser;
const base = 'http://127.0.0.1:4201';
before(async () => {
 server = spawn(process.execPath, ['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4201','--strictPort'], {stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject) => {const timer=setTimeout(()=>reject(Error('startup timeout')),15000);server.stdout.on('data',d=>{if(String(d).includes('127.0.0.1:4201')){clearTimeout(timer);resolve();}});server.once('exit',()=>reject(Error('Vite exited')));});
 browser = await chromium.launch(); await fs.mkdir('docs/members/previews',{recursive:true});
});
after(async()=>{await browser?.close();server?.kill();});
for (const lang of ['ko','ja']) test(`certificate review ${lang}: image, refresh, PDF, missing and unsafe formats`, async () => {
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),env=loadLocalEnv(),uid='00000000-0000-0000-0000-000000000001';
 const user={id:uid,email:'staff@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:new Date().toISOString()};
 const profile={id:uid,auth_id:uid,email:user.email,company_name:'Staff',status:'approved',is_admin:true,application_state:'submitted'};
 const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`,token=`${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
 await page.addInitScript(({key,token,user,lang})=>{localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user}));localStorage.setItem('welmes-admin-language',lang);},{key,token,user,lang});
 const members=['Image Buyer','PDF Buyer','Missing Buyer','Unsafe Buyer'].map((name,i)=>({id:`buyer-${i}`,auth_id:`buyer-${i}`,company_name:name,email:'buyer@example.test',status:'pending',application_state:'submitted',business_number:'123456',representative:'TEST',business_country:'JP',certificate_url:i===2?null:`buyer-${i}/certificate.${i===1?'pdf':'png'}`,created_at:new Date().toISOString()}));
 let signatures=0,fail=false;
 await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({body:'',contentType:'text/css'}));
 await page.route('**/*.supabase.co/**',async r=>{
  const u=r.request().url();
  if(u.includes('/storage/v1/object/sign/')){signatures++;return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({signedURL:`/object/sign/business-certificates/${u.split('business-certificates/')[1]}?token=fixture`})});}
  let body=u.includes('/auth/v1/user')?user:u.includes('/rest/v1/members')?profile:u.includes('admin_console_page')?{items:members,total:4}:u.includes('admin_console_snapshot')?{queues:{support:0},catalogue:{}}:u.includes('catalog_facets')?{brands:[],total:0}:[];
  return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 // More specific route takes precedence over the signing endpoint mock.
 await page.route('**/storage/v1/object/sign/business-certificates/**?token=fixture',r=>{
  if(fail)return r.fulfill({status:403,body:'expired'});
  const u=r.request().url();
  if(u.includes('buyer-3'))return r.fulfill({contentType:'text/html',body:'<html>not a certificate</html>'});
  if(u.includes('buyer-1'))return r.fulfill({contentType:'application/pdf',body:'%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF'});
  return r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=','base64')});
 });
 const l=(ko,ja)=>lang==='ja'?ja:ko;
 try {
  await page.goto(base+'/admin?tab=members',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:/Image Buyer/}).click();
  let dialog=page.getByRole('dialog');
  await dialog.getByAltText(l('제출된 사업자 서류','提出された事業者書類')).waitFor();
  await dialog.getByRole('button',{name:l('확대','拡大'),exact:true}).click();
  await dialog.getByText('125%',{exact:true}).waitFor();
  assert.ok(await dialog.getByRole('link',{name:l('다운로드','ダウンロード')}).getAttribute('href').then(v=>v.startsWith('blob:')));
  assert.ok(await dialog.getByAltText(l('제출된 사업자 서류','提出された事業者書類')).evaluate(img=>img.complete && img.naturalWidth>0));
  const signedBefore=signatures;
  const popupPromise=page.waitForEvent('popup');await dialog.getByRole('button',{name:l('새 탭에서 열기','別のタブで開く')}).click();const popup=await popupPromise;
  await popup.waitForURL('**?token=fixture');assert.ok(signatures>signedBefore);assert.equal(await popup.evaluate(()=>window.opener),null);await popup.close();
  await page.screenshot({path:`docs/members/previews/certificate-${lang}.png`,animations:'disabled'});
  fail=true;await dialog.getByRole('button',{name:l('다시 불러오기','再読み込み')}).click();await dialog.getByRole('alert').waitFor();
  fail=false;await dialog.getByRole('button',{name:l('다시 불러오기','再読み込み')}).click();await dialog.getByAltText(l('제출된 사업자 서류','提出された事業者書類')).waitFor();assert.ok(signatures>=3);
  await page.keyboard.press('Escape');await page.getByRole('button',{name:/PDF Buyer/}).click();dialog=page.getByRole('dialog');await dialog.locator('iframe').waitFor();assert.ok((await dialog.locator('iframe').getAttribute('src')).startsWith('blob:'));
  await page.keyboard.press('Escape');await page.getByRole('button',{name:/Missing Buyer/}).click();dialog=page.getByRole('dialog');await dialog.getByText(l('첨부된 사업자 서류가 없습니다.','事業者書類が添付されていません。')).waitFor();assert.equal(await dialog.locator('iframe,img').count(),0);
  await page.keyboard.press('Escape');await page.getByRole('button',{name:/Unsafe Buyer/}).click();dialog=page.getByRole('dialog');await dialog.getByRole('alert').waitFor();assert.equal(await dialog.locator('iframe,img').count(),0);
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:`docs/members/previews/certificate-mobile-${lang}.png`,animations:'disabled'});assert.ok(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 } finally {await page.close();}
});
