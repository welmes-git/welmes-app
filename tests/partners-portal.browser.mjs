import { test,before,after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { loadLocalEnv } from '../scripts/lib/product-name-providers.mjs';

const env=loadLocalEnv(),base='http://127.0.0.1:4250',uid='00000000-0000-0000-0000-000000000091';
const user={id:uid,email:'partner@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},email_confirmed_at:new Date().toISOString()};
const token=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
const link={id:'link-1',code:'Ab7kX92pM4qR',product_id:900001,channel_label:'Site',campaign_label:null,status:'active',created_at:new Date().toISOString(),qualified_clicks:12,orders:2,sales_minor:10000};
const report={settlement:{period_start:'2026-11-01',cutoff_at:'2026-11-30T15:00:00Z',eligible_minor:1140,policy_ready:true},generated_at:new Date().toISOString(),days:30,balance:{available_minor:1140,net_balance_minor:1140,paid_minor:0,confirmed_gross_minor:200,confirmed_net_minor:200},kpis:{estimated_minor:0,on_hold_minor:0,confirmed_minor:200,paid_minor:0,qualified_clicks:12,attributed_orders:2,paid_orders:2,referred_sales_minor:10000},daily:[{day:'2026-12-01',clicks:12,orders:2,sales_minor:10000,commission_minor:200}],links:[link],earnings:[{id:1,type:'accrual',status:'confirmed',amount_minor:200,created_at:new Date().toISOString(),reason:'paid order',product_id:900001,rate_bps:200,eligible_net_minor:10000,order_line_id:1}],payouts:[],profile:{account_status:'active',partner_type:'creator',application_id:'application-1',country:'JP',language:'en',contact_name:'Test Partner',contact_email:user.email,business_name:null,channels:[{type:'website',url:'https://creator.example.test'}]},terms:[{version:'pilot-1',accepted_at:new Date().toISOString(),source:'application'}]};
let server,browser;
before(async()=>{server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4250','--strictPort'],{stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite startup timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes('127.0.0.1:4250')){clearTimeout(timer);resolve();}});});browser=await chromium.launch();await mkdir('output/affiliate-phase-ii',{recursive:true});});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});

async function setup(page) {
 const session={access_token:token,refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user};
 const calls=[];
 await page.addInitScript(({key,session})=>localStorage.setItem(key,JSON.stringify(session)),{key,session});
 await page.route('**/api/traffic**',route=>route.fulfill({status:200,contentType:'application/json',body:'{"enabled":false}'}));
 await page.route('**/*.supabase.co/**',async route=>{
  const url=new URL(route.request().url());const path=url.pathname;let body=[];
  if(path==='/auth/v1/user')body=user;
  else if(path.startsWith('/rest/v1/members'))body={id:uid,auth_id:uid,email:user.email,status:'approved',is_admin:false,application_state:'approved'};
  else if(path.startsWith('/rest/v1/affiliate_accounts'))body=[{id:'partner-1',status:'active'}];
  else if(path.startsWith('/rest/v1/affiliate_applications'))body=[{id:'application-1',status:'approved',review_reason:null,created_at:new Date().toISOString()}];
  else if(path.startsWith('/rest/v1/affiliate_links'))body=[link];
  else if(path==='/rest/v1/rpc/affiliate_public_status')body={program_public:true,applications_open:false,link_creation_enabled:true,attribution_enabled:true,direct_commission_enabled:true,payout_requests_enabled:true,minimum_payout_minor:1000,settlement_currency:'JPY'};
  else if(path==='/rest/v1/rpc/affiliate_partner_report')body=report;
  else if(path==='/rest/v1/rpc/affiliate_search_products')body={total:1,items:[{product:{id:900001,name:'Fixture cleanser',name_en:'Fixture cleanser',brand:'Fixture',category:'Beauty',image:null,supply_status:'order'},direct_rate_bps:200}]};
  else if(path==='/rest/v1/rpc/create_affiliate_product_link'){calls.push({name:'create_affiliate_product_link',args:route.request().postDataJSON()});body={...link,code:'NewCode92pX72'};}
  else if(path==='/rest/v1/rpc/affiliate_request_payout'){calls.push({name:'affiliate_request_payout',args:route.request().postDataJSON()});body={request_id:'request-1',status:'requested',amount_minor:1140};}
  else if(path.startsWith('/rest/v1/rpc/')){calls.push({name:path.split('/').pop(),args:route.request().postDataJSON()});body='active';}
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 return calls;
}

test('authenticated partner pages show database-backed metrics and connected controls across viewports',async()=>{
 const page=await browser.newPage({permissions:['clipboard-read','clipboard-write']});const errors=[];page.on('pageerror',error=>errors.push(error.message));const calls=await setup(page);
 try {
  for(const width of [375,390,768,1024,1440]) {
   await page.setViewportSize({width,height:980});
   for(const [path,heading] of [['/partners/dashboard','Overview'],['/partners/products','Products'],['/partners/links','Links'],['/partners/analytics','Analytics'],['/partners/earnings','Earnings'],['/partners/payouts','Payouts'],['/partners/resources','Resources'],['/partners/settings','Settings']]) {
    await page.goto(base+path,{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:heading,exact:true}).waitFor();
    await page.locator('[data-support-launcher]').waitFor({state:'detached'});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${path} overflows at ${width}px`);
    if(width===1440||width===390)await page.screenshot({path:`output/affiliate-phase-ii/${path.split('/').pop()}-${width===390?'mobile':'desktop'}.png`,fullPage:true});
   }
  }
  await page.goto(base+'/partners/dashboard');await page.getByText('¥1,140',{exact:true}).waitFor();await page.getByLabel('Reporting period').selectOption('7');
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(()=>Boolean(document.activeElement && document.activeElement !== document.body)));
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(()=>Boolean(document.activeElement && document.activeElement !== document.body)));
  await page.goto(base+'/partners/products');await page.getByText('Fixture cleanser',{exact:true}).waitFor();await page.getByRole('button',{name:'Get affiliate link'}).click();await page.getByRole('status').filter({hasText:'copied'}).waitFor();
  assert.ok(calls.some(call=>call.name==='create_affiliate_product_link'));
  await page.goto(base+'/partners/payouts');await page.getByRole('button',{name:'Request payout review'}).click();await page.getByRole('status').filter({hasText:'submitted'}).waitFor();assert.ok(calls.some(call=>call.name==='affiliate_request_payout'));
  assert.deepEqual(errors,[]);
 } finally {await page.close();}
});

test('CSV serializer prefixes formula and control-leading values and emits real CSV delimiters',async()=>{
 const page=await browser.newPage();
 try{
  await setup(page);
  await page.goto(base+'/partners/analytics');
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export CSV'}).click();
  const download=await downloadPromise;
  const downloadedPath=await download.path();
  assert.ok(downloadedPath);
  const downloadedCsv=await readFile(downloadedPath,'utf8');
  assert.ok(downloadedCsv.startsWith('\uFEFF'));
  assert.ok(downloadedCsv.includes('Qualified clicks'));
  assert.ok(downloadedCsv.includes('\r\n'));
  const csv=await page.evaluate(async()=>{
   const {serializeAffiliateCsv}=await import('/src/lib/affiliateCsv.ts');
   return serializeAffiliateCsv([['=1','+2','-3','@x','\t=4','\r5','plain'],['next']]);
  });
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv,/'=1/);
  assert.match(csv,/'\t=4/);
  assert.match(csv,/'\r5/);
  assert.ok(csv.includes('\r\n'));
  assert.equal(csv.split(',').length,7);
 }finally{await page.close();}
});
