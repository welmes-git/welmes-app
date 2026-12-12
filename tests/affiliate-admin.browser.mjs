import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {loadLocalEnv} from '../scripts/lib/product-name-providers.mjs';

const env=loadLocalEnv(),base='http://127.0.0.1:4251';
const uid='00000000-0000-0000-0000-000000000092';
const alternate='00000000-0000-0000-0000-000000000093';
const authKey=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
const fixed='2026-12-09T14:00:00Z';
const application={id:'application-fixture',auth_user_id:'partner-user',partner_type:'creator',country_code:'JP',preferred_language:'en',contact_name:'Fixture partner',contact_email:'affiliate@example.test',business_name:null,channels:[{type:'website',url:'https://creator.example.test'}],status:'submitted',review_reason:null,created_at:fixed};
const request={id:'request-fixture',partner_id:'partner-fixture',amount_minor:2000,currency:'JPY',status:'under_review',period_start:'2026-11-01',period_end:'2026-11-30',reason:'Open risk, refund or payment review',requested_at:fixed};
const batch={id:'batch-fixture',period_start:'2026-11-01',period_end:'2026-11-30',currency:'JPY',status:'draft',total_minor:2000,reason:null,created_at:fixed,transfer_reference:null,evidence_reference:null};
let server,browser;
const screenshots=[];
before(async()=>{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4251','--strictPort'],{stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite startup timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes('127.0.0.1:4251')){clearTimeout(timer);resolve();}});server.once('exit',code=>reject(Error('Vite exited '+code)));});
 browser=await chromium.launch();await fs.mkdir('output/affiliate-admin-20261210',{recursive:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');await fs.writeFile('output/affiliate-admin-20261210/browser-evidence.json',JSON.stringify({environment:'local_network_mock',production_used:false,staging_used:false,screenshots},null,2)+'\n');});

function session(id){const user={id,email:'affiliate-admin@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},email_confirmed_at:fixed};const token=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:id,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;return {access_token:token,refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user};}
async function setup(page,{language='ko',policies=true,id=uid,errorTable='',empty=false}={}){
 const state={policies,id,errorTable,empty};const calls=[],queries=[];const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(({authKey,session,id,language})=>{localStorage.setItem(authKey,JSON.stringify(session));if(!localStorage.getItem(`welmes-admin-language:${id}`))localStorage.setItem(`welmes-admin-language:${id}`,language);},{authKey,session:session(id),id,language});
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());const path=url.pathname;
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost'){
   if(path.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:'{"enabled":false}'});
   return route.continue();
  }
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const table=path.split('/').pop();queries.push({table,search:url.search});
  if(table===state.errorTable)return route.fulfill({status:403,contentType:'application/json',body:'{"code":"42501","message":"permission denied"}'});
  let body=[],count;
  if(path==='/auth/v1/user')body=session(state.id).user;
  else if(table==='members')body={id:state.id,auth_id:state.id,email:session(state.id).user.email,company_name:'WELMES Finance',representative:'Local Finance Admin',status:'approved',is_admin:true,application_state:'approved'};
  else if(table==='affiliate_accounts')body=[{id:'partner-fixture',auth_user_id:state.id,status:'active'}];
  else if(table==='affiliate_applications'){body=state.empty?[]:[application];const filter=url.searchParams.get('status');if(filter?.startsWith('eq.')&&filter!=='eq.submitted')body=[];}
  else if(table==='affiliate_program_settings')body=[{id:true,program_public:true,applications_open:true,link_creation_enabled:true,attribution_enabled:true,direct_commission_enabled:true,indirect_commission_enabled:false,payout_requests_enabled:true,minimum_payout_minor:1000,commission_return_hold_days:state.policies?30:null,settlement_currency:'JPY',settlement_timezone:'Asia/Tokyo'}];
  else if(table==='affiliate_release_policies')body=state.policies?['country','privacy','disclosure','tax','settlement','return_hold'].map(kind=>({id:'policy-'+kind,status:'approved',created_at:'2026-01-01T00:00:00Z',kind,country_code:kind==='country'?'JP':'',decision:kind==='country'?{partner_types:['creator'],payout_currency:'JPY'}:kind==='return_hold'?{days:30}:{},effective_at:'2026-01-01T00:00:00Z',expires_at:null})):[];
  else if(table==='affiliate_partner_clearances')body=state.policies?[{partner_id:'partner-fixture',status:'approved'}]:[];
  else if(table==='affiliate_payout_requests'){body=state.empty?[]:[request];const filter=url.searchParams.get('status');if(filter?.startsWith('eq.')&&filter!=='eq.under_review')body=[];}
  else if(table==='affiliate_payout_batches'){body=state.empty?[]:[batch];const filter=url.searchParams.get('status');if(filter?.startsWith('eq.')&&filter!=='eq.draft')body=[];}
  else if(table==='affiliate_product_rules')body=[{id:1,product_id:900002,eligible:true,direct_rate_bps:200}];
  else if(table==='affiliate_fulfilment_reviews')body=[{order_id:'LOCAL-ORDER-REVIEW',payment_status:'paid',paid_amount:10000,refunded_amount:3000,refund_currency:'JPY',payment_error:'Refund review',payment_review_required:true,created_at:fixed,paid_at:fixed,partner_id:'partner-fixture',link_id:'link-fixture'}];
  else if(table==='affiliate_lifetime_admin_report'){calls.push({name:table,args:route.request().postDataJSON()});body={referrals:1,product_signups:1,invitation_signups:0,purchasing_members:1,repeat_purchasing_members:0,eligible_sales_minor:10000,product_commission_minor:0,lifetime_commission_minor:100,product_referral_touches:1,invitation_referral_touches:0,affiliate_eligible_sales_minor:10000,referral_cohort_commission_minor:100,total_earned_minor:100,current_month_earned_minor:100,by_source_link:[],monthly:[],monthly_sales:[],members:[],affiliates:1,deduplicated_order_retries:0,attribution_conflicts:0,fraud_reviews:0,qualified_referral_touches:1};}
  else if(table==='affiliate_lifetime_admin_partners'){calls.push({name:table,args:route.request().postDataJSON()});body={total:1,rows:[{partner_id:'00000000-0000-0000-0000-000000000101'}]};}
  else if(table==='affiliate_lifetime_metrics'){calls.push({name:table,args:route.request().postDataJSON()});body={referrals:1,product_signups:1,invitation_signups:0,purchasing_members:1,repeat_purchasing_members:0,eligible_sales_minor:10000,product_commission_minor:0,lifetime_commission_minor:100,product_referral_touches:1,invitation_referral_touches:0,affiliate_eligible_sales_minor:10000,referral_cohort_commission_minor:100,total_earned_minor:100,current_month_earned_minor:100,by_source_link:[],monthly:[],monthly_sales:[],members:[]};}
  else if(table==='admin_affiliate_home')body={setup:state.policies?[]:['country'],missing:[],partner_steps:[],partner_count:0,eligible_partners:0,products:32,lifetime:52,minimum:1000,hold:30,bps:100,armed:false,active:state.active??true,earning:state.active??true,product_links:state.active??true,invites:state.active??true,international:false,released:false};
  else if(table==='admin_switch_affiliate_program'){const args=route.request().postDataJSON();calls.push({name:table,args});state.active=args.p_enable;body=args.p_enable?'active':'stopped';}
  else if(table==='admin_affiliate_launch_status'&&state.partner)body={products:32,lifetime:52,missing:['partner'],checks:null,partners:[{id:'partner-fixture',contact_name:'Example',country_code:'JP',partner_type:'creator',blockers:['clearance','offer']}],policies:[{id:'policy-fixture',kind:'country',country:'JP',types:['creator'],version:'test'}],released:false,hold:30};
  else if(table==='admin_submit_affiliate_partner_clearance'){calls.push({name:table,args:route.request().postDataJSON()});body=null;}
  else if(table==='admin_affiliate_launch_status')body={products:32,lifetime:52,missing:state.ready?[]:['partner','evidence'],checks:null,partners:[],policies:[],released:false,hold:null};
  else if(table==='admin_affiliate_catalog')body={total:1,matched:1,counts:{candidate:1},categories:['Oral Care'],rows:[{product_id:900002,rule_id:null,title:'Test brush',margin:20,stock:50,reason:'candidate',qualified:true}]};
  else if(['admin_set_affiliate_flags','admin_apply_affiliate_catalog','admin_authorize_affiliate_operating_policy','admin_record_affiliate_checks'].includes(table)){calls.push({name:table,args:route.request().postDataJSON()});body=1;}
  else if(table==='review_affiliate_application'){calls.push({name:table,args:route.request().postDataJSON()});body={status:'approved',partner_id:'partner-fixture'};}
  else if(path.startsWith('/rest/v1/rpc/')){if(table==='admin_approve_affiliate_payout_batch'){calls.push({name:table,args:route.request().postDataJSON()});return route.fulfill({status:400,contentType:'application/json',body:'{"message":"PAYOUT_APPROVAL_REQUIRES_SECOND_ADMIN"}'});}body={generated_at:fixed,queues:{},catalogue:{},members:{},sections:{},daily:[],customers:[]};}
  count=Array.isArray(body)?body.length:body?1:0;
  const single=route.request().headers().accept?.includes('vnd.pgrst.object+json');if(single&&Array.isArray(body))body=body[0]||null;
  return route.fulfill({status:200,headers:{'content-type':'application/json','access-control-expose-headers':'content-range','content-range':`0-${Math.max(0,count-1)}/${count}`},body:route.request().method()==='HEAD'?'':JSON.stringify(body)});
 });
 return {state,calls,queries,errors};
}
const words={ko:{title:'제휴 관리',nav:'제휴 운영 메뉴',overview:'개요',applications:'신청 심사',settlements:'정산 검토',appHeading:'신청 심사 내역',requestHeading:'지급 요청 내역',batchHeading:'정산 배치',language:'관리자 언어',recorded:'변경이 기록됐습니다.'},ja:{title:'パートナー管理',nav:'パートナー運営メニュー',overview:'概要',applications:'申請審査',settlements:'精算確認',appHeading:'申請審査一覧',requestHeading:'支払申請一覧',batchHeading:'精算バッチ',language:'管理画面の言語',recorded:'変更を記録しました。'}};
async function shot(page,filename){const path='output/affiliate-admin-20261210/'+filename;await page.screenshot({path,fullPage:true});screenshots.push(path);}

for(const language of ['ko','ja'])test(`${language} overview, applications and settlement use the same JPY/JST records and preserve server RPC`,async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1050}});const {calls,queries,errors}=await setup(page,{language});const w=words[language];
 page.on('dialog',dialog=>void dialog.accept('Independent local review reason'));
 try{
  await page.goto(base+'/admin?tab=affiliates',{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:w.title,exact:true}).last().waitFor();await page.getByText(language==='ko'?'운영 중':'稼働中',{exact:false}).first().waitFor();
  const nav=page.getByRole('navigation',{name:w.nav});await page.getByText(language==='ko'?'평생 추천 52 · 상품 링크 32':'生涯紹介 52 · 商品リンク 32',{exact:true}).first().waitFor();await shot(page,language+'-overview.png');
  assert.ok(await page.getByRole('link',{name:language==='ko'?'파트너 포털':'パートナーポータル',exact:false}).count());assert.ok((await page.locator('header').first().innerText()).includes(language==='ko'?'승인 파트너':'承認済みパートナー'));
  await nav.getByRole('button',{name:w.applications,exact:true}).click();await page.getByText('affiliate@example.test',{exact:true}).waitFor();await shot(page,language+'-applications.png');
  const firstTime=await page.locator('td').filter({hasText:'23:00'}).first().textContent();
  assert.ok(queries.some(q=>q.table==='affiliate_applications'));
  await page.getByRole('button',{name:language==='ko'?'신청 승인':'承認',exact:true}).click();await page.getByRole('status').filter({hasText:w.recorded}).waitFor();assert.equal(calls[0].name,'review_affiliate_application');assert.equal(calls[0].args.p_decision,'approved');assert.equal(calls[0].args.p_application_id,application.id);
  await nav.getByRole('button',{name:w.settlements,exact:true}).click();await page.getByRole('heading',{name:w.requestHeading}).waitFor();await page.getByText('JPY',{exact:true}).first().waitFor();await page.locator('td').filter({hasText:'2,000'}).first().waitFor();await shot(page,language+'-settlements.png');
  assert.ok(queries.some(q=>q.table==='affiliate_payout_requests'));assert.ok(queries.some(q=>q.table==='affiliate_payout_batches'));assert.equal(await page.getByRole('button',{name:language==='ko'?'지급 승인':'支払バッチを承認',exact:true}).count(),1);
  await page.getByRole('button',{name:language==='ko'?'지급 승인':'支払バッチを承認',exact:true}).click();await page.getByRole('alert').waitFor();assert.ok(calls.some(c=>c.name==='admin_approve_affiliate_payout_batch'));assert.equal(await page.locator('td').filter({hasText:'2,000'}).count(),2);
  await page.setViewportSize({width:390,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot(page,language+'-settlements-mobile.png');
  assert.deepEqual(errors,[]);assert.ok(firstTime===null||firstTime.includes('23'));
 }finally{await page.close();}
});

test('missing country policy keeps a localized approval hold and does not send approval RPC',async()=>{
 const page=await browser.newPage();const {calls}=await setup(page,{language:'ja',policies:false});
 try{await page.goto(base+'/admin?tab=affiliates');await page.getByRole('navigation',{name:words.ja.nav}).waitFor();await page.getByRole('button',{name:'申請審査',exact:true}).click();await page.getByText('affiliate@example.test',{exact:true}).waitFor();await page.getByText(/ポリシー承認待ち/).waitFor();assert.equal(await page.getByRole('button',{name:'承認',exact:true}).count(),0);assert.equal(calls.length,0);await shot(page,'ja-policy-hold.png');}finally{await page.close();}
});

test('operator language preferences persist independently and English remains selectable',async()=>{
 const context=await browser.newContext();const page=await context.newPage();await setup(page,{language:'ko'});
 try{await page.goto(base+'/admin?tab=affiliates');const select=page.locator('select').first();await select.selectOption('ja');await page.getByRole('heading',{name:'パートナー管理',exact:true}).last().waitFor();await page.reload();await page.getByRole('combobox',{name:'管理画面の言語'}).waitFor();assert.equal(await page.getByRole('combobox',{name:'管理画面の言語'}).inputValue(),'ja');await page.getByRole('combobox',{name:'管理画面の言語'}).selectOption('en');await page.getByRole('heading',{name:'Affiliate management',exact:true}).last().waitFor();await page.getByRole('combobox',{name:'Admin language'}).selectOption('ja');assert.equal(await page.evaluate(id=>localStorage.getItem('welmes-admin-language:'+id),uid),'ja');
 const other=await context.newPage();await setup(other,{id:alternate,language:'ko'});await other.goto(base+'/admin?tab=affiliates');await other.getByRole('combobox',{name:'관리자 언어'}).waitFor();assert.equal(await other.getByRole('combobox',{name:'관리자 언어'}).inputValue(),'ko');assert.equal(await other.evaluate(id=>localStorage.getItem('welmes-admin-language:'+id),uid),'ja');await other.close();}finally{await context.close();}
});

test('localized status filters, empty states and data-access errors never report an unknown count as zero',async()=>{
 const page=await browser.newPage();const {state}=await setup(page,{language:'ko'});
 try{await page.goto(base+'/admin?tab=affiliates');const nav=page.getByRole('navigation',{name:words.ko.nav});await nav.getByRole('button',{name:'신청 심사',exact:true}).click();await page.getByText('affiliate@example.test',{exact:true}).waitFor();await page.getByRole('combobox',{name:'신청 상태 필터'}).selectOption('approved');await page.getByText('조건에 맞는 신청이 없습니다.',{exact:true}).waitFor();state.errorTable='affiliate_payout_requests';await nav.getByRole('button',{name:'정산 검토',exact:true}).click();await page.getByRole('alert').filter({hasText:'운영 데이터를 불러오지 못했습니다.'}).waitFor();await page.getByRole('combobox',{name:'관리자 언어'}).selectOption('ja');await page.getByRole('alert').filter({hasText:'運営データを取得できません'}).waitFor();await shot(page,'ja-access-error.png');}finally{await page.close();}
});

test('production admin overview retains Lifetime reporting with bounded lazy partner reads',async()=>{
 const page=await browser.newPage();const {calls}=await setup(page,{language:'en'});
 try{
  await page.goto(base+'/admin?tab=affiliates');
  await page.getByRole('navigation',{name:'Affiliate operations navigation'}).getByRole('button',{name:'Lifetime Referrals',exact:true}).click();
  await page.getByRole('heading',{name:'Affiliate lifetime details'}).waitFor();
  assert.equal(calls.filter(c=>c.name==='affiliate_lifetime_metrics').length,0);
  assert.ok(calls.some(c=>c.name==='affiliate_lifetime_admin_report'));
  assert.deepEqual(calls.find(c=>c.name==='affiliate_lifetime_admin_partners').args,{p_limit:50,p_offset:0});
  const detailResponse=page.waitForResponse(response=>response.url().includes('/rpc/affiliate_lifetime_metrics'));
  await page.getByText('Affiliate 00000000-0000-0000-0000-000000000101',{exact:true}).click();
  await detailResponse;
  await page.getByText('¥100',{exact:true}).first().waitFor();
  assert.deepEqual(calls.filter(c=>c.name==='affiliate_lifetime_metrics').map(c=>c.args),[{p_partner:'00000000-0000-0000-0000-000000000101'}]);
 }finally{await page.close();}
});

test('admin launch controls report missing evidence, keep payout separate and send scoped changes',async()=>{
 const page=await browser.newPage({viewport:{width:390,height:880}});
 const {state,calls,errors}=await setup(page);
 page.setDefaultTimeout(10000);
 page.on('dialog',d=>void d.accept());
 try{
  await page.goto(base+'/admin?tab=affiliates&affiliateView=settings');
  await page.getByText(/활성화에 필요한 항목/).waitFor();
  const start=page.getByRole('button',{name:'평생 1% 정식 활성화'});
  assert.equal(await start.isDisabled(),true);
  await page.getByText(/FIRST PAYOUT GATE · 차단/).waitFor();
  await page.getByText('국가·유형 및 운영 정책 설정').click();
  await page.locator('select[name=country]').selectOption('KR');
  await page.locator('input[name=type][value=individual]').check();
  const policy=page.locator('form').filter({hasText:'새 운영 정책 적용'});
  await policy.locator('[name=version]').fill('synthetic');
  await policy.locator('[name=evidence]').fill('synthetic test');
  await policy.locator('[name=reason]').fill('Local fixture');
  await policy.getByRole('button').click();
  await page.getByText('운영 정책을 기록했습니다.').waitFor();
  assert.deepEqual(calls.find(c=>c.name==='admin_authorize_affiliate_operating_policy').args.p_decision,{partner_types:['individual'],payout_currency:'JPY'});
  state.ready=true;
  await page.getByText('조건 새로고침').click();
  await page.getByText('선택한 조건으로 활성화 가능').waitFor();
  await page.getByLabel('지급 요청 접수').uncheck();
  await page.locator('form').filter({hasText:'평생 1% 정식 활성화'}).locator('input[name=reason]').fill('Local fixture');
  await start.click();
  await page.getByText('수익형 설정을 적용했습니다.').waitFor();
  const {p_flags}=calls.find(c=>c.name==='admin_set_affiliate_flags').args;
  assert.equal(p_flags.payout_requests_enabled,false);
  assert.ok(p_flags.lifetime_acquisition_enabled&&p_flags.direct_commission_enabled&&p_flags.attribution_enabled);
  await page.goto(base+'/admin?tab=affiliates&affiliateView=products');
  await page.getByText(/Test brush/).click();
  const apply=page.locator('form').filter({hasText:'선택 1종 일괄 적용'});
  await apply.locator('[name=reason]').fill('Local scope');
  await apply.getByRole('button').click();
  await page.getByText('1종에 적용했습니다.').waitFor();
  assert.equal(calls.find(c=>c.name==='admin_apply_affiliate_catalog').args.p_scope,'lifetime');
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('live program with zero eligible partners can stop and restart on mobile',async()=>{
 const page=await browser.newPage({viewport:{width:390,height:890}});
 const {state,calls,errors}=await setup(page,{language:'ko',empty:true});
 page.setDefaultTimeout(8000);
 page.on('dialog',dialog=>void dialog.accept());
 try{
  await page.goto(base+'/admin?tab=affiliates');
  await page.getByText('정상 대기').waitFor();
  assert.equal(await page.getByText('운영 증빙',{exact:true}).count(),0);
  await shot(page,'ko-standby-mobile.png');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole('button',{name:'긴급 중지'}).click();
  await page.getByRole('button',{name:'정식 활성화'}).click();
  await page.getByText('운영 중').waitFor();
  assert.deepEqual(calls.map(c=>[c.name,c.args.p_enable]),[['admin_switch_affiliate_program',false],['admin_switch_affiliate_program',true]]);
  state.policies=false;
  await page.locator('.affiliate-home .panel-header button').click();
  await page.getByText('미충족 1').waitFor();
  assert.ok(await page.getByRole('button',{name:'정식 활성화'}).isDisabled());
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('partner operations resolve current country policy from the chosen payee without typing identifiers',async()=>{
 const page=await browser.newPage();
 const {state,calls,errors}=await setup(page,{language:'ko'});
 state.partner=true;
 page.setDefaultTimeout(7000);
 try{
  await page.goto(base+'/admin?tab=affiliates&affiliateView=partners');
  await page.getByText('회사에서 확정한 유상 제휴 계약 전문').waitFor();
  await page.getByRole('button',{name:'지급 프로필 심사 →'}).click();
  const form=page.locator('form').filter({hasText:'독립 확인 요청'});
  await form.locator('select').selectOption('partner-fixture');
  await form.locator('[name=tax]').fill('Synthetic tax');
  await form.locator('[name=payout]').fill('Synthetic payout');
  await form.getByRole('button').click();
  await page.getByText('변경이 기록됐습니다.').waitFor();
  assert.deepEqual(calls.find(c=>c.name==='admin_submit_affiliate_partner_clearance').args,{p_partner_id:'partner-fixture',p_country_policy_id:'policy-fixture',p_tax_reference:'Synthetic tax',p_payout_reference:'Synthetic payout'});
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
