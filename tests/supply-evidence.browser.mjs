import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {createSupplyFixture,ids} from './fixtures/supply-evidence-db.mjs';
const base='http://127.0.0.1:4230',origin='https://welmes-supply-fixture.supabase.co';
let server,browser,fixture,queue=Promise.resolve();
before(async()=>{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4230','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:'fixture-public-key',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes(base)){clearTimeout(timer);resolve();}});server.on('exit',code=>reject(Error(`Vite exited ${code}`)));});
 browser=await chromium.launch();await fs.mkdir('docs/audit/evidence',{recursive:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');await fixture?.pg.close();});
async function setup(role,width,adminLanguage=''){
 const actor=role==='admin'?ids.admin:ids.buyer,page=await browser.newPage({viewport:{width,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(language=>{localStorage.setItem('welmes-lang','en');if(language)localStorage.setItem('welmes-admin-language',language);},adminLanguage);
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===base){if(url.pathname.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:'{}'});return route.continue();}
  if(url.origin!==origin)return route.abort();
  try{
   let data=[];
   if(url.pathname.endsWith('/rpc/supply_evidence_api')){
    const pending=queue.then(()=>fixture.rpc(actor,request.postDataJSON().p_body));queue=pending.catch(()=>{});data=await pending;
   }
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
  }catch(e){return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:e.message,code:e.code??'fixture'})});}
 });
 await page.goto(base+'/buying-guide');await page.waitForFunction(async()=>!(await import('/src/store/useStore.ts')).useStore.getState().authLoading);
 await page.evaluate(async({actor,role})=>{const {useStore}=await import('/src/store/useStore.ts');useStore.setState({initAuth:async()=>{},isAuthenticated:true,isAdmin:role==='admin',currentUser:{id:actor,email:'fixture@example.test',companyName:'Local fixture',status:'approved',isAdmin:role==='admin'},cartLoading:false});},{actor,role});
 await page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},(role==='admin'?'/admin/supply-evidence':'/supply-availability')+'?product=1&option=S');
 await page.getByRole('heading',{name:role==='admin'?(adminLanguage==='ja'?'供給証憑管理':'Supply evidence administration'):'Supply availability review',exact:true}).waitFor();await page.getByRole('heading',{name:'Evidence fixture · active',exact:true}).waitFor();
 return {page,errors};
}
async function fill(page,label,value){await page.getByLabel(label,{exact:true}).fill(String(value));}
async function save(page,count){await page.getByRole('button',{name:'Save evidence revision',exact:true}).click();await page.waitForFunction(async expected=>{const state=await import('/src/store/useStore.ts');return !!state.useStore.getState().currentUser&&document.querySelectorAll('button').length>0&&[...document.querySelectorAll('button')].some(b=>b.textContent==='Save evidence revision'&&!b.disabled)&&document.body.textContent.includes(`revision ${expected}`);},count);await page.getByRole('alert').waitFor({state:'hidden'});}
for(const width of [1440,390])test(`SQL-backed staff evidence, two offers, buyer MOQ checks and stale bound quote at ${width}px`,async()=>{
 await fixture?.pg.close();fixture=await createSupplyFixture();queue=Promise.resolve();
 const staff=await setup('admin',width),buyer=await setup('buyer',width),a=staff.page,b=buyer.page;
 try{
  await b.getByText('Availability: UNKNOWN. A source observation has not been recorded.',{exact:true}).waitFor();
  await a.getByLabel('Record status',{exact:true}).selectOption('confirmed');await fill(a,'Source stream key','local-observation');await a.getByLabel('Availability basis',{exact:true}).selectOption('physical');await a.getByLabel('Supplier source',{exact:true}).selectOption(ids.supplier);
  const [checked,expiry]=await a.evaluate(()=>[Date.now()-120000,Date.now()+3600000].map(value=>{const d=new Date(value);return new Date(value-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}));
  await fill(a,'Source checked at',checked);await fill(a,'Evidence valid until',expiry);
  await fill(a,'Available quantity (base pieces)',80);await fill(a,'Observed physical quantity (base pieces)',100);await fill(a,'Reserved quantity (base pieces)',20);await fill(a,'Buyer-visible note','Synthetic local observation; no actual stock assertion');await fill(a,'Private evidence reference','PRIVATE-FIXTURE-AVAILABILITY');await save(a,1);
  await a.getByLabel('Record kind',{exact:true}).selectOption('purchase_rule');await fill(a,'Minimum order units',6);await fill(a,'Order multiple',2);await fill(a,'Case pack (base pieces)',20);await fill(a,'Private evidence reference','PRIVATE-FIXTURE-MOQ');await save(a,1);
  await a.getByLabel('Record kind',{exact:true}).selectOption('offer');await fill(a,'Private cost per purchase unit',35.75);await fill(a,'Cost currency','JPY');await fill(a,'Base pieces per supplier purchase unit',10);await fill(a,'Source lead time statement','Synthetic source statement');await fill(a,'Private evidence reference','PRIVATE-FIXTURE-OFFER-A');await save(a,1);
  await a.getByLabel('Supplier source',{exact:true}).selectOption(ids.supplierB);await fill(a,'Private cost per purchase unit',29.9);await fill(a,'Private evidence reference','PRIVATE-FIXTURE-OFFER-B');await save(a,1);
  await a.getByRole('heading',{name:'offer · '+ids.supplier+' · r1 · confirmed',exact:true}).waitFor();await a.getByRole('heading',{name:'offer · '+ids.supplierB+' · r1 · confirmed',exact:true}).waitFor();
  await b.getByRole('button',{name:'Reload evidence',exact:true}).click();await b.getByText('MOQ: 6 order units · order multiple: 2 · case: 20 base pieces',{exact:true}).waitFor();
  await b.getByLabel('Availability evidence',{exact:true}).selectOption({index:1});await fill(b,'Requested order units',4);await b.getByRole('button',{name:'Check current conditions',exact:true}).click();await b.getByText('The quantity is below the confirmed MOQ.',{exact:true}).waitFor();
  await fill(b,'Requested order units',6);await b.getByRole('button',{name:'Check current conditions',exact:true}).click();await b.getByText('Recorded conditions match this quantity',{exact:true}).waitFor();await b.getByText('6 order units × 10 = 60 base pieces · basis: physical',{exact:true}).waitFor();
  assert.doesNotMatch(await b.locator('body').innerText(),/PRIVATE-FIXTURE|35\.75|29\.9|unit_cost|Source A|Source B/);
  await a.getByLabel('Availability evidence',{exact:true}).selectOption({index:1});await a.getByLabel('Offer for this review',{exact:true}).selectOption({label:'Source A · r1 · confirmed'});await fill(a,'Draft quotation ID',ids.quote);await fill(a,'Quotation revision',1);await a.getByRole('button',{name:'Bind selected evidence',exact:true}).click();await a.getByRole('button',{name:'Bind selected evidence',exact:true}).waitFor({state:'visible'});await a.waitForFunction(()=>![...document.querySelectorAll('button')].find(button=>button.textContent==='Bind selected evidence')?.disabled);
  await fixture.actor(ids.admin,'postgres');const quote=(await fixture.pg.query('select * from commercial_quotations where id=$1',[ids.quote])).rows[0];assert.ok(quote.lines[0].supply_condition);assert.doesNotMatch(JSON.stringify(quote.lines),/unit_cost|35\.75|PRIVATE-FIXTURE|supplier_id/);await fixture.pg.query("update commercial_quotations set status='issued' where id=$1",[ids.quote]);
  await a.getByLabel('Record kind',{exact:true}).selectOption('availability');await a.getByLabel('Supplier source',{exact:true}).selectOption(ids.supplier);await fill(a,'Observed physical quantity (base pieces)',90);await fill(a,'Reserved quantity (base pieces)',20);await fill(a,'Available quantity (base pieces)',70);await fill(a,'Private evidence reference','PRIVATE-FIXTURE-NEW-OBSERVATION');await save(a,2);
  await b.getByRole('button',{name:'Check current conditions',exact:true}).click();await b.getByText('A newer availability revision exists. Reload and review it.',{exact:true}).waitFor();
  await fixture.actor(ids.admin,'postgres');await assert.rejects(()=>fixture.pg.query("update commercial_quotations set status='accepted' where id=$1",[ids.quote]),/SUPPLY_CONDITION_REVIEW_REQUIRED/);assert.equal((await fixture.pg.query('select stock from products where id=1')).rows[0].stock,50);
  assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await a.evaluate(()=>scrollTo(0,0));await b.evaluate(()=>scrollTo(0,0));await a.screenshot({path:`docs/audit/evidence/supply-admin-${width}.png`,fullPage:true});await b.screenshot({path:`docs/audit/evidence/supply-buyer-${width}.png`,fullPage:true});
  for(const [locale,title,check,stale] of [['ko','공급 가능 조건 검토','현재 조건 확인','새 공급 증빙 버전이 있습니다. 새로고침 후 다시 검토하세요.'],['ja','供給可能条件の確認','現在の条件を確認','新しい供給証憑があります。再読込して確認してください。'],['zh','供应条件核查','核查当前条件','存在更新的供应证据。请刷新后重新核查。'],['zh-TW','供應條件核查','核查目前條件','存在更新的供應證據。請重新整理後再次核查。']]){
   await b.evaluate(async locale=>{const {default:i18n}=await import('/src/i18n.ts');await i18n.changeLanguage(locale);},locale);await b.getByRole('heading',{name:title,exact:true}).waitFor();await b.getByRole('button',{name:check,exact:true}).waitFor();await b.getByText(stale,{exact:true}).waitFor();assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   if(width===390&&locale==='ko')await b.screenshot({path:'docs/audit/evidence/supply-buyer-ko-390.png',fullPage:true});
  }
  assert.deepEqual(staff.errors,[]);assert.deepEqual(buyer.errors,[]);
 }catch(e){console.error('Staff UI:',await a.locator('body').innerText());console.error('Buyer UI:',await b.locator('body').innerText());throw e;}finally{await a.close();await b.close();}
});
test('explicit Japanese administrator preference overrides English public UI and survives blocked storage',async()=>{
 await fixture?.pg.close();fixture=await createSupplyFixture();queue=Promise.resolve();
 const {page,errors}=await setup('admin',390,'ja');
 try{
  assert.equal(await page.evaluate(async()=>(await import('/src/i18n.ts')).default.language),'en');
  await page.getByRole('heading',{name:'供給証憑管理',exact:true}).waitFor();await page.getByLabel('記録状態',{exact:true}).selectOption('draft');await fill(page,'情報源の記録キー','japanese-local-draft');
  await page.evaluate(async()=>{const original=Storage.prototype.getItem;Storage.prototype.getItem=function(key){if(key==='welmes-admin-language')throw new DOMException('Fixture storage disabled','SecurityError');return original.call(this,key);};await(await import('/src/i18n.ts')).default.changeLanguage('ko');});
  await page.getByRole('button',{name:'証憑の新版を保存',exact:true}).click();await page.getByText('証憑操作を保存しました。以下の最新版を確認してください。',{exact:true}).waitFor();
  const snapshot=await fixture.rpc(ids.admin,{action:'snapshot',product_id:1,set_option_id:'S',admin:true});assert.equal(snapshot.records[0].status,'draft');assert.equal(snapshot.records[0].data.basis,'unknown');assert.equal(snapshot.records[0].data.available_quantity,null);
  await page.getByRole('heading',{name:'供給証憑管理',exact:true}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'docs/audit/evidence/supply-admin-ja-390.png',fullPage:true});
 }finally{await page.close();}
});

test('staff previews policy-only bulk changes and must review individual overrides',async()=>{
 await fixture?.pg.close();fixture=await createSupplyFixture();queue=Promise.resolve();
 const {page}=await setup('admin',1440);const writes=[];
 try{
  await page.route('**/rest/v1/products_admin?*',route=>route.fulfill({json:[{id:1},{id:2}]}));
  await page.route('**/rest/v1/product_supply_policies?*',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/rpc/admin_set_supply_batch',route=>{writes.push(route.request().postDataJSON());return route.fulfill({json:2});});
  await page.getByText('공급 및 온라인 주문 정책',{exact:true}).click();
  await page.getByLabel('상품 ID · 쉼표로 구분').fill('1,2');
  await page.getByLabel('독립 재고 옵션 ID · 공통 풀은 공란').fill('');
  await page.getByLabel('주문당 온라인 한도 · 낱개').fill('500');
  await page.getByLabel('확인 근거',{exact:true}).fill('Synthetic policy approval');
  await page.getByRole('button',{name:'변경 미리보기'}).click();
  await page.getByRole('button',{name:'확인한 대상에 적용'}).waitFor();assert.equal(writes.length,0);
  await page.getByRole('button',{name:'확인한 대상에 적용'}).click();
  await page.getByText('2개 정책을 저장했습니다.').waitFor();
  assert.equal(writes.length,1);assert.equal(writes[0].p_rows.length,2);
  assert.equal(writes[0].p_policy.online_limit,500);assert.equal(writes[0].p_policy.available_units,null);
  assert.doesNotMatch(JSON.stringify(writes),/wholesalePrice|set_options|original_price/);
  await page.route('**/rest/v1/product_supply_policies?*',route=>route.fulfill({json:[{product_id:2,revision:4}]}));
  await page.getByRole('button',{name:'변경 미리보기'}).click();
  await page.getByText('기존 개별 설정과 실재고는 상품별로 확인하세요.').waitFor();
  assert.equal(writes.length,1);
 }finally{await page.close();}
});

test('staff previews inherited policy and a localized supply notice without sending it',async()=>{
 await fixture?.pg.close();fixture=await createSupplyFixture();queue=Promise.resolve();
 const {page,errors}=await setup('admin',390);
 try{
  await page.getByText('공급 및 온라인 주문 정책',{exact:true}).click();
  await page.getByText('공급처별 주문 확인',{exact:true}).click();
  await page.getByText('고객 안내 초안',{exact:true}).click();
  await page.getByLabel('언어',{exact:true}).selectOption('ja');
  await page.getByLabel('안내 단계').selectOption('partial');
  await page.getByRole('button',{name:'초안 보기'}).click();
  await page.getByText('一部数量のみ供給可能です。変更条件をご確認ください。',{exact:true}).waitFor();
  const calls=[];
  await page.route('**/rest/v1/procurement_rules?*',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/rpc/admin_procurement_rule',route=>{
   const input=route.request().postDataJSON();calls.push(input);
   return route.fulfill({json:{affected:12,stamp:'isolated-preview',revision:input.apply_change?1:0}});});
  await page.evaluate(()=>{history.pushState({},'','/admin/supply');dispatchEvent(new PopStateEvent('popstate'));});
  await page.getByText('외부 조달 정책 및 적용 대상',{exact:true}).click();
  await page.getByLabel('주문당 온라인 한도 · 낱개').fill('100');await page.getByLabel('공급 확인 목표 · 영업일').fill('2');
  await page.getByRole('button',{name:'정책 변경 미리보기'}).click();
  await page.getByRole('button',{name:'정책 저장',exact:true}).waitFor();
  assert.equal(calls.length,1);assert.equal(calls[0].apply_change,false);
  await page.getByRole('button',{name:'정책 저장',exact:true}).click();await page.getByText('정책을 저장했습니다.').waitFor();
  assert.equal(calls[1].approved_preview,'isolated-preview');assert.equal(calls[1].cap,100);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
});

test('staff previews protected and quote-only packs, replays the batch, then restores unused rows',async()=>{
 await fixture?.pg.close();fixture=await createSupplyFixture();queue=Promise.resolve();
 const {page}=await setup('admin',390),calls=[];
 const plan={revision:1,policy:'conditional',limit:100,days:2,rows:[
  {id:1,reason:'eligible',stock:50,customer_status:'request'},{id:2,reason:'named_program',stock:50,customer_status:null}]};
 try {
  await page.route('**/rest/v1/rpc/admin_normalize_catalog',route=>{
    const args=route.request().postDataJSON();calls.push(args);return route.fulfill({json:args.p_key?{applied:1,current:1}:plan});
  });
  await page.evaluate(()=>{history.pushState({},'','/admin/supply');dispatchEvent(new PopStateEvent('popstate'));});
  await page.route('**/rest/v1/rpc/admin_rollback_catalog',route=>route.fulfill({json:{restored:0,protected:[1]}}));
  await page.getByText('외부 조달 정책 및 적용 대상',{exact:true}).click();
  await page.getByText('기존 재고 50 일괄 검토',{exact:true}).click();
  await page.getByRole('button',{name:'최대 500개 미리보기'}).click();
  await page.getByText(/#1.*Available on Request/).waitFor();assert.equal(calls.length,1);
  const apply=page.getByRole('button',{name:'미리본 대상 적용'});
  await apply.click();await page.getByRole('status').filter({hasText:'적용 완료'}).waitFor();await apply.click();
  await page.waitForFunction(()=>document.querySelector('fieldset:disabled')===null);
  assert.deepEqual(calls[1].p_preview,plan);assert.equal(calls[1].p_key,calls[2].p_key);
  await page.locator('summary').filter({hasText:'미사용 항목 복원'}).click();
  await page.getByRole('button',{name:'미사용 항목 복원'}).click();await page.getByText(/보호된 상품 ID 1/).waitFor();
 } finally {await page.close();}
});
