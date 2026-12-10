import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {loadLocalEnv} from '../scripts/lib/product-name-providers.mjs';

const env=loadLocalEnv(),base='http://127.0.0.1:4251',uid='00000000-0000-0000-0000-000000000092';
const user={id:uid,email:'affiliate-admin@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},email_confirmed_at:new Date().toISOString()};
const token=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
const application={id:'application-fixture',auth_user_id:'partner-user',partner_type:'creator',country_code:'JP',preferred_language:'en',contact_name:'Fixture partner',contact_email:'affiliate@example.test',business_name:null,channels:[{type:'website',url:'https://creator.example.test'}],status:'submitted',review_reason:null,created_at:new Date().toISOString()};
let server,browser;
before(async()=>{server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4251','--strictPort'],{stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite startup timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes('127.0.0.1:4251')){clearTimeout(timer);resolve();}});});browser=await chromium.launch();});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});

test('admin Affiliate Center reads applications and records approval through server RPC',async()=>{
 const page=await browser.newPage();const calls=[];const reviewQueries=[];const lifetimeRequests={report:[],partners:[],metrics:[]};const adminProfile={id:uid,auth_id:uid,email:user.email,company_name:'WELMES Finance',representative:'Finance Admin',status:'approved',is_admin:true,application_state:'approved'};
 const lifetimeMetrics=earned=>({referrals:1,product_signups:1,invitation_signups:0,purchasing_members:1,repeat_purchasing_members:0,eligible_sales_minor:10000,product_commission_minor:0,lifetime_commission_minor:earned,product_referral_touches:1,invitation_referral_touches:0,affiliate_eligible_sales_minor:10000,referral_cohort_commission_minor:earned,total_earned_minor:earned,current_month_earned_minor:earned,by_source_link:[],monthly:[],monthly_sales:[],members:[]});
 await page.addInitScript(({key,session})=>{localStorage.setItem(key,JSON.stringify(session));localStorage.setItem('welmes-admin-language','en');},{key,session:{access_token:token,refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user}});
 await page.route('**/api/traffic**',route=>route.fulfill({status:200,contentType:'application/json',body:'{"enabled":false}'}));
 await page.route('**/*.supabase.co/**',route=>{
  const url=new URL(route.request().url()),path=url.pathname;let body=[];
  if(path==='/auth/v1/user')body=user;
  else if(path.startsWith('/rest/v1/members'))body=adminProfile;
  else if(path==='/rest/v1/affiliate_applications')body=[application];
  else if(path==='/rest/v1/affiliate_fulfilment_reviews'){
   reviewQueries.push({order:url.searchParams.get('order'),select:url.searchParams.get('select')});
   if(url.searchParams.get('order')!=='created_at.desc')return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({code:'42703',message:'column affiliate_fulfilment_reviews.id does not exist'})});
   body=[{order_id:'ORD-FIXTURE-REVIEW',payment_status:'refunded',paid_amount:10000,refunded_amount:10000,refund_currency:'JPY',payment_error:'PayPal refund requires fulfilment review',payment_review_required:true,created_at:new Date().toISOString(),paid_at:new Date().toISOString(),partner_id:'partner-fixture',link_id:'link-fixture'}];
  }
  else if(path==='/rest/v1/rpc/review_affiliate_application'){calls.push({name:'review_affiliate_application',args:route.request().postDataJSON()});body={status:'approved',partner_id:'partner-fixture'};}
  else if(path==='/rest/v1/rpc/affiliate_lifetime_admin_report'){
   lifetimeRequests.report.push(route.request().postDataJSON());body={...lifetimeMetrics(200),affiliates:2,deduplicated_order_retries:0,attribution_conflicts:0,fraud_reviews:0,qualified_referral_touches:2};
  }
  else if(path==='/rest/v1/rpc/affiliate_lifetime_admin_partners'){
   lifetimeRequests.partners.push(route.request().postDataJSON());body={total:2,rows:[{partner_id:'00000000-0000-0000-0000-000000000101'},{partner_id:'00000000-0000-0000-0000-000000000102'}]};
  }
  else if(path==='/rest/v1/rpc/affiliate_lifetime_metrics'){
   lifetimeRequests.metrics.push(route.request().postDataJSON());body=lifetimeMetrics(100);
  }
  else if(path.startsWith('/rest/v1/rpc/'))body={generated_at:new Date().toISOString(),queues:{},catalogue:{},members:{},sections:{},daily:[],customers:[]};
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 page.on('dialog',dialog=>void dialog.accept('Independent synthetic approval review'));
 try{
  await page.goto(base+'/admin?tab=affiliates',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'제휴 · 정산'}).click();
  await page.getByRole('heading',{name:'Affiliate operations'}).waitFor();
  await page.getByRole('button',{name:'Applications'}).click();
  await page.getByText('affiliate@example.test',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Approve',exact:true}).click();
  await page.waitForFunction(()=>document.body.innerText.includes('Change recorded.'));
  assert.equal(calls.length,1);assert.equal(calls[0].args.p_application_id,application.id);assert.equal(calls[0].args.p_decision,'approved');
  assert.ok(String(calls[0].args.p_reason).includes('Independent synthetic approval'));
  await page.getByRole('button',{name:'Fulfilment review',exact:true}).click();
  await page.getByText('ORD-FIXTURE-REVIEW',{exact:true}).waitFor();
  assert.equal(reviewQueries.at(-1).order,'created_at.desc');
  assert.ok(reviewQueries.at(-1).select.split(',').includes('paid_amount'));
  assert.equal(await page.getByRole('alert').count(),0);
  assert.equal(await page.getByRole('button',{name:'Close review',exact:true}).count(),1);
  await page.getByRole('button',{name:'Lifetime Referrals',exact:true}).click();
  await page.getByRole('heading',{name:'Affiliate lifetime details'}).waitFor();
  await page.getByText('Affiliate 00000000-0000-0000-0000-000000000101',{exact:true}).waitFor();
  assert.ok(lifetimeRequests.report.length>=1);assert.ok(lifetimeRequests.partners.length>=1);
  assert.ok(lifetimeRequests.partners.every(args=>JSON.stringify(args)===JSON.stringify({p_limit:50,p_offset:0})));
  assert.equal(lifetimeRequests.metrics.length,0,'the initial report does not fetch every partner detail');
  await page.getByText('Affiliate 00000000-0000-0000-0000-000000000101',{exact:true}).click();
  await page.getByText('¥100',{exact:true}).first().waitFor();
  assert.deepEqual(lifetimeRequests.metrics,[{p_partner:'00000000-0000-0000-0000-000000000101'}]);
  await page.setViewportSize({width:390,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }finally{await page.close();}
});
