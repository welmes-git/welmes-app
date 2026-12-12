import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { loadLocalEnv } from '../scripts/lib/product-name-providers.mjs';

const locale=JSON.parse(fs.readFileSync(new URL('../src/locales/en/translation.json',import.meta.url)));
const env=loadLocalEnv();
const userId='00000000-0000-0000-0000-000000000001';
const user={id:userId,email:'buyer@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:new Date().toISOString(),identities:[{id:userId,provider:'email'}]};
const member={id:'10000000-0000-0000-0000-000000000001',auth_id:userId,email:user.email,company_name:'Test business',business_number:'1234567890',representative:'Buyer',phone:'+82 10 1234 5678',address:'',business_country:'KR',status:'pending',is_admin:false,application_state:'draft',certificate_url:null};
let server,browser;
const base='http://127.0.0.1:4187';
before(async()=>{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4187','--strictPort'],{stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Vite startup timed out')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes('127.0.0.1:4187')){clearTimeout(timer);resolve();}});server.on('exit',code=>{clearTimeout(timer);reject(new Error(`Vite exited ${code}`));});});
 browser=await chromium.launch({headless:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});

test('email confirmation can be resumed without storing a password or submitting a business application',async()=>{
 const page=await browser.newPage();let signupCalls=0;
 try {
  await page.route('**/*.supabase.co/**',route=>{
   const url=route.request().url();
   if(url.includes('/auth/v1/signup')){signupCalls++;assert.equal(route.request().postDataJSON().data.language,'en');return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({user,session:null})});}
   return route.fulfill({status:200,contentType:'application/json',body:url.includes('/auth/v1/resend')?'{}':'[]'});
  });
  await page.goto(`${base}/register`);await page.locator('#signup-name').fill('Buyer');await page.locator('#signup-email').fill(user.email);await page.locator('#signup-password').fill('test-password-123');await page.locator('button[type=submit]').click();
  await page.getByText(locale.signup.verifyEmailTitle,{exact:true}).waitFor();
  const draft=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('welmes-registration-draft')));
  assert.equal(draft.email,user.email);assert.equal('password' in draft,false);assert.equal(signupCalls,1);
  await page.reload();await page.getByText(locale.signup.verifyEmailTitle,{exact:true}).waitFor();assert.equal(signupCalls,1);
  await page.getByRole('button',{name:locale.signup.resendEmail,exact:true}).click();await page.getByText(locale.signup.emailResent,{exact:true}).waitFor();
 } finally {await page.close();}
});

test('saved draft resumes; failed certificate upload never submits; retry submits the stored certificate and consents',async()=>{
 const page=await browser.newPage();let failUpload=true;let submissions=0;const calls=[];
 const token=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:userId,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
 const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
 await page.addInitScript(({key,user,token})=>localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user})),{key,user,token});
 try {
  await page.route('**/*.supabase.co/**',async route=>{
   const req=route.request(),url=req.url();
   if(url.includes('/auth/v1/user'))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(user)});
   if(url.includes('/rest/v1/members'))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(member)});
   if(url.includes('/rest/v1/rpc/save_member_application')){
    const body=req.postDataJSON();calls.push(body);
    if(body.p_submit)submissions++;
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...member,certificate_url:body.p_fields.certificatePath||null,application_state:body.p_submit?'submitted':'draft'})});
   }
   if(url.includes('/storage/v1/object/business-certificates'))return route.fulfill({status:failUpload?500:200,contentType:'application/json',body:failUpload?'\u007b"error":"Upload failed","message":"Upload failed","statusCode":"500"\u007d':'\u007b"Key":"certificate","Id":"file"\u007d'});
   return route.fulfill({status:200,contentType:'application/json',body:'[]'});
  });
  await page.goto(`${base}/register`);await page.locator('#signup-company').waitFor();assert.equal(await page.locator('#signup-company').inputValue(),member.company_name);assert.equal(await page.locator('#signup-country').inputValue(),'KR');
  assert.equal(await page.locator('#signup-country option').count(),250);
  await page.locator('#signup-country').selectOption('PH');assert.equal(await page.locator('#signup-country').inputValue(),'PH');
  await page.locator('#signup-country').selectOption('KR');
  assert.equal(await page.locator('#signup-phone-country').inputValue(),'KR');
  await page.locator('#signup-phone-country').selectOption('JP');await page.locator('#signup-phone').fill('123');assert.equal(await page.locator('button[type=submit]').isDisabled(),true);
  await page.locator('#signup-phone').fill('+82 10 1234 5678');assert.equal(await page.locator('#signup-phone-country').inputValue(),'KR');
  await page.locator('button[type=submit]').click();await page.locator('input[type=file]').waitFor({state:'attached'});
  await page.locator('input[type=file]').setInputFiles({name:'bad.html',mimeType:'text/html',buffer:Buffer.from('not a certificate')});await page.getByText(locale.signup.certInvalidType,{exact:true}).waitFor();assert.equal(submissions,0);
  await page.locator('input[type=file]').setInputFiles({name:'certificate.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\ntest document')});
  const checks=page.locator('input[type=checkbox]');await checks.nth(0).check();await checks.nth(1).check();await checks.nth(2).check();await page.locator('button[type=submit]').click();
  await page.getByText(locale.signup.errors.CERTIFICATE_UPLOAD_FAILED,{exact:true}).waitFor();assert.equal(submissions,0);assert.ok(calls.some(c=>!c.p_submit));
  failUpload=false;await page.locator('button[type=submit]').click();await page.getByText(locale.signup.doneTitle,{exact:true}).waitFor();assert.equal(submissions,1);
  const submit=calls.find(c=>c.p_submit);assert.ok(submit.p_fields.certificatePath.startsWith(userId+'/'));assert.deepEqual(submit.p_consents,{terms:true,privacy:true,marketing:true,version:'2026-10-01'});
  assert.equal(submit.p_fields.phone,'+821012345678');
 } finally {await page.close();}
});

test('signup stores the selected email language for all four supported email translations',async()=>{
 for(const language of ['ko','ja','zh','en']){
  const page=await browser.newPage();let receivedLanguage;
  try{
   await page.addInitScript(lang=>localStorage.setItem('welmes-lang',lang),language);
   await page.route('**/*.supabase.co/**',route=>{
    if(route.request().url().includes('/auth/v1/signup')){
     receivedLanguage=route.request().postDataJSON().data.language;
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({user,session:null})});
    }
    return route.fulfill({status:200,contentType:'application/json',body:'[]'});
   });
   await page.goto(`${base}/register`);
   const localized=JSON.parse(fs.readFileSync(new URL(`../src/locales/${language}/translation.json`,import.meta.url)));
   await page.locator('#signup-name').fill('Buyer');await page.locator('#signup-email').fill(user.email);await page.locator('#signup-password').fill('test-password-123');await page.locator('button[type=submit]').click();
   await page.getByText(localized.signup.verifyEmailTitle,{exact:true}).waitFor();assert.equal(receivedLanguage,language);
  }finally{await page.close();}
 }
});

test('product options hidden by membership approval never appear as genuinely missing options',async()=>{
 const product={id:123456,name:'Preview product',name_en:'Preview product',brand:'WELMES',category:'skincare',image:'',images:[],tags:[],rating:0,reviews:0,description:'Preview',stock:10,status:'active'};
 for(const [status,hasOptions] of [['pending',false],['pending',true],['approved',false],['approved',true],['guest',false]]){
  const page=await browser.newPage();
  await page.addInitScript(()=>localStorage.setItem('welmes-lang','en'));
  try{
   if(status!=='guest'){
    const token=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:userId,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
    const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
    await page.addInitScript(({key,user,token})=>localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user})),{key,user,token});
   }
   await page.route('**/*.supabase.co/**',route=>{
    const url=route.request().url();let body=[];
    if(url.includes('/auth/v1/user'))body=user;
    else if(url.includes('/rest/v1/members'))body={...member,status,application_state:'submitted'};
    else if(url.includes('/rpc/catalog_by_ids'))body=[{...product,set_options:hasOptions?[{id:'S1',description:'Single set',unitsPerSet:1,wholesalePrice:1000,originalPrice:1200}]:[]}];
    else if(url.includes('/rpc/catalog_list'))body={items:[],total:0};
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
   });
   await page.goto(`${base}/products/123456`);
   const missing=page.getByText(locale.productDetail.setOptionsNA,{exact:true});
   if(status==='pending'){
    await page.getByText(locale.productDetail.approvalToViewOptions,{exact:true}).waitFor();assert.equal(await missing.count(),0);
    await page.getByRole('button',{name:locale.productDetail.viewApplicationStatus,exact:true}).click();await page.waitForURL('**/pending');
   }else if(status==='guest'){
    await page.context().grantPermissions(['clipboard-read','clipboard-write']);
    await page.evaluate(()=>history.replaceState(null,'',location.pathname+'?private=excluded#secret'));
    await page.getByRole('button',{name:'Copy public product link'}).click();
    await page.getByText(locale.productDetail.shareLink).waitFor();
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),new URL(page.url()).origin+new URL(page.url()).pathname);
    await page.getByText(locale.productDetail.loginToOrder,{exact:true}).waitFor();assert.equal(await missing.count(),0);
   }else if(!hasOptions)await missing.waitFor();
   else {await page.getByText('S1',{exact:true}).waitFor();assert.equal(await missing.count(),0);assert.equal(await page.getByText(locale.productDetail.approvalToViewOptions,{exact:true}).count(),0);}
  }finally{await page.close();}
 }
});

test('a verified pending buyer can apply and withdraw without wholesale review or attribution',async()=>{
 const page=await browser.newPage({permissions:['clipboard-read','clipboard-write'],viewport:{width:390,height:850}});
 page.setDefaultTimeout(8000);
 const token=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:userId,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
 const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
 await page.addInitScript(({key,user,token})=>{
  localStorage.setItem('welmes-lang','en');
  localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user}));
 },{key,user,token});
 const calls=[];
 try{
  await page.route('**/*.supabase.co/**',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   let body=[];
   if(path==='/auth/v1/user')body=user;
   if(path==='/rest/v1/members')body=member;
   if(path.endsWith('/affiliate_public_status'))body={program_public:true,applications_open:true};
   if(path.endsWith('/submit_affiliate_application')){calls.push(req.postDataJSON());body='fixture-id';}
   if(path.endsWith('/withdraw_affiliate_intake')){calls.push(req.postDataJSON());body=true;}
   if(/save_member_application|create_affiliate_.*link|accept_affiliate_lifetime_terms/.test(path))calls.push(path);
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.goto(base+'/register');
  await page.getByRole('link',{name:/WELMES Partners/}).click();
  await page.getByLabel('Contact name').fill('Local partner');
  assert.equal(await page.getByLabel('Contact email').isEditable(),false);
  await page.getByLabel(/Country or region/).selectOption('KR');
  await page.getByLabel('Partner type').selectOption('business');
  await page.getByLabel('Business name').fill('Example');
  await page.getByLabel('Public channel URL').fill('https://example.test');
  await page.getByLabel('Partner type').selectOption('individual');
  assert.equal(await page.getByLabel('Public channel URL').count(),0);
  await page.getByLabel(/I have read the application/).check();
  await page.getByRole('button',{name:'Submit application'}).click();
  await page.getByText('Application status · Submitted').waitFor();
  assert.equal(await page.getByRole('button',{name:'Submit application'}).count(),0);
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Withdraw application'}).click();
  await page.getByText('Application withdrawn.').waitFor();
  await page.goto(base+'/partners/dashboard');
  await page.getByRole('button',{name:'Copy registration link'}).click();
  await page.getByText(locale.productDetail.shareLink).waitFor();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),base+'/register');
  assert.equal(calls.length,2);
  assert.equal(calls[0].p_terms_version,'global-intake-2026-12-12');
  assert.equal(calls[0].p_country_code,'KR');
  assert.equal(calls[0].p_business_name,null);
  assert.deepEqual(calls[0].p_channels,[{type:'member'}]);
  assert.deepEqual(calls[1],{p_application_id:'fixture-id'});
 }finally{await page.close();}
});
