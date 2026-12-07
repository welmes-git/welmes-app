// Synthetic isolated browser fixtures; no production data writes or ranking seeds.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4248',dbOrigin='https://welmes-ranking-fixture.supabase.co';let browser,server;
const copy={};for(const locale of ['en','ko','zh-TW'])copy[locale]=JSON.parse(await fs.readFile(new URL(`../src/locales/${locale}/translation.json`,import.meta.url),'utf8'));
const product=id=>({id,name:'テスト商品',name_en:`Fixture sunscreen ${id}`,name_en_status:'human_approved',name_i18n:{en:`Fixture sunscreen ${id}`,ko:`테스트 자외선 차단제 ${id}`},name_i18n_status:'human_locked',brand:'Fixture',category:'Sun Care',image:'/hero/hero-poster.jpg',tags:[],stock:10,status:'active',original_price:9876,wholesale_price:4321,set_options:[]});
before(async()=>{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4248','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:dbOrigin,VITE_SUPABASE_ANON_KEY:'fixture-public-key',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Startup timeout')),15000);server.stdout.on('data',bytes=>{if(String(bytes).includes(origin)){clearTimeout(timer);resolve();}});server.on('exit',code=>{clearTimeout(timer);reject(Error('Vite exited '+code));});});browser=await chromium.launch();
 await fs.mkdir('docs/ranking-previews',{recursive:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});
async function setup(page,{status='ready',failure=false,delay=0}={}){
 const calls=[];const mutable={status,failure,delay};
 await page.addInitScript(()=>{localStorage.setItem('welmes-lang','en');localStorage.setItem('welmes-analytics-choice','rejected');});
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===origin){if(url.pathname.startsWith('/api/'))return route.fulfill({json:url.pathname==='/api/fx'?{rates:{JPY:1}}:{}});return route.continue();}
  if(url.origin!==dbOrigin)return route.abort();
  let body=[];
  if(url.pathname.includes('/rpc/market_ranking_page')){
   const input=request.postDataJSON();calls.push(input);
   if(mutable.delay)await new Promise(resolve=>setTimeout(resolve,mutable.delay));
   if(mutable.failure)return route.fulfill({status:503,json:{message:'Temporarily unavailable'}});
   const ids=input.p_country==='TW'?[2,1]:[1,2];
   body={status:mutable.status,country:input.p_country,days:input.p_days,page:input.p_page,pageSize:24,total:mutable.status==='ready'?2:0,items:mutable.status==='ready'?ids.map((id,i)=>({id,rank:i+1})):[],generatedAt:new Date().toISOString(),until:new Date(Date.now()-3600000).toISOString(),version:'paid-buyer-reach-v1',countries:['KR','TW','JP','SG'],categories:['Skincare','Sun Care']};
  }else if(url.pathname.includes('/rpc/catalog_by_ids'))body=request.postDataJSON().p_ids.map(product);
  else if(url.pathname.includes('catalog_facets'))body={brands:[['Fixture',2],['Other',1]],total:2,priceMin:0,priceMax:0};
  else if(url.pathname.includes('catalog_summary_list')||url.pathname.includes('catalog_list'))body={items:[product(1),product(2)],total:2};
  return route.fulfill({json:body});
 });
 return {calls,mutable};
}
async function openMarkets(page){
 const search=page.getByRole('searchbox',{name:/국가 검색|Search countries/});
 if(!await search.isVisible())await page.locator('[aria-controls="ranking-markets"]').click();
}
async function chooseCountry(page,code){
 const button=page.locator(`[data-ranking-country="${code}"]`);
 if(!await button.isVisible())await openMarkets(page);
 await button.click();
}
const selectedCountry=(page,code)=>page.locator(`[data-ranking-country="${code}"]`).getAttribute('aria-pressed');
for(const width of [390,1440])test(`country/category/period URLs survive reload, do not change Korean UI, and remain responsive at ${width}px`,async()=>{
 const page=await browser.newPage({viewport:{width,height:1000}});const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const {calls}=await setup(page);try{
  await page.goto(origin+'/ko/products?sort=popular&country=KR');await page.locator('[data-ranking-product]').first().waitFor();
  await page.getByText(copy.ko.ranking.marketPicksBasis, { exact: true }).first().waitFor();
  assert.equal(await page.locator('#ranking-days').count(), 0);
  assert.equal(calls.some(call => call.p_country === 'KR'), false);
  await chooseCountry(page, 'JP');
  await page.waitForFunction(()=>document.querySelector('[data-ranking-product]')?.getAttribute('data-ranking-product')==='1');
  assert.equal(await page.locator('h1').textContent(),copy.ko.ranking.title);
  await chooseCountry(page,'TW');await page.waitForURL('**country=TW');
  await page.waitForFunction(()=>document.querySelector('[data-ranking-product]')?.getAttribute('data-ranking-product')==='2');
  assert.equal(await page.locator('html').getAttribute('lang'),'ko');
  await page.locator('#ranking-category').selectOption('Sun Care');await page.locator('#ranking-days').selectOption('7');
  await page.waitForFunction(()=>new URL(location.href).searchParams.get('days')==='7');
  await page.reload();await page.locator('[data-ranking-product]').first().waitFor();
  assert.equal(await selectedCountry(page,'TW'),'true');assert.equal(await page.locator('#ranking-category').inputValue(),'Sun Care');assert.equal(await page.locator('#ranking-days').inputValue(),'7');
  assert.ok(calls.some(call=>call.p_country==='TW'&&call.p_category==='Sun Care'&&call.p_days===7));
  await openMarkets(page);
  await page.getByRole('searchbox',{name:copy.ko.ranking.searchCountry,exact:true}).fill('싱가포르');
  assert.equal(await page.locator('[data-ranking-country="SG"]').count(),1);assert.equal(await page.locator('[data-ranking-country="JP"]').count(),0);
  await page.getByRole('searchbox',{name:copy.ko.ranking.searchCountry,exact:true}).fill('');
  assert.equal(await page.locator('select#ranking-country').count(),0);
  if(width>=1024){
   const sidebar=await page.locator('aside').boundingBox(),results=await page.locator('#ranking-category').boundingBox();
   assert.ok(sidebar.x+sidebar.width<results.x,'market menu sits beside ranking filters');
   assert.equal(await page.locator('[data-ranking-country=JP]').isVisible(),true);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:`docs/ranking-previews/fixture-ko-${width}.png`,fullPage:true});assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
test('language switch retains Taiwan, category and period; browser back restores market',async()=>{
 const page=await browser.newPage();await setup(page);try{
  await page.goto(origin+'/ko/products?sort=popular&country=TW&category=Sun+Care&days=7');await page.locator('[data-ranking-product]').first().waitFor();
  await page.evaluate(async()=>{const {changeSiteLanguage}=await import('/src/lib/changeLanguage.ts');await changeSiteLanguage('en');});
  await page.waitForURL(origin+'/products?sort=popular&country=TW&category=Sun+Care&days=7');await page.locator('[data-ranking-product]').first().waitFor();
  assert.equal(await page.locator('h1').textContent(),copy.en.ranking.title);assert.equal(await selectedCountry(page,'TW'),'true');
  await chooseCountry(page,'KR');await page.waitForURL('**country=KR**');await page.goBack();await page.locator('[data-ranking-product]').first().waitFor();assert.equal(await selectedCountry(page,'TW'),'true');
 }finally{await page.close();}
});
test('sparse country never receives global cards, global alternative requires explicit selection, stale/error/invalid states are localized',async()=>{
 const page=await browser.newPage();const {calls,mutable}=await setup(page,{status:'insufficient'});try{
  await page.goto(origin+'/ko/products?sort=popular&country=TW');await page.getByRole('heading',{name:copy.ko.ranking.insufficient,exact:true}).waitFor();assert.equal(await page.locator('[data-ranking-product]').count(),0);assert.deepEqual(calls.map(c=>c.p_country),['TW']);
  await page.screenshot({path:'docs/ranking-previews/empty-ko-desktop.png',fullPage:true});
  await page.getByRole('button',{name:copy.ko.ranking.viewGlobal,exact:true}).click();await page.waitForURL('**country=GLOBAL');await page.waitForFunction(()=>document.querySelector('[data-ranking-country=GLOBAL]')?.getAttribute('aria-pressed')==='true');assert.equal(await selectedCountry(page,'GLOBAL'),'true');
  await page.goto(origin+'/ko/products?sort=popular&country=ZZ&days=365');await page.getByRole('alert').waitFor();assert.ok((await page.getByRole('alert').textContent()).includes(copy.ko.ranking.invalid));
  mutable.status='stale';await page.getByRole('button',{name:copy.ko.ranking.reset,exact:true}).click();await page.getByRole('heading',{name:copy.ko.ranking.unavailable,exact:true}).waitFor();
  mutable.failure=true;await chooseCountry(page,'SG');await page.getByRole('alert').waitFor();assert.ok((await page.getByRole('alert').textContent()).includes(copy.ko.ranking.error));
  mutable.failure=false;mutable.status='ready';await page.getByRole('button',{name:copy.ko.home.retryProducts,exact:true}).click();await page.locator('[data-ranking-product]').first().waitFor();
 }finally{await page.close();}
});
test('a slow country request cannot show a different market under the newly selected label',async()=>{
 const page=await browser.newPage();const {mutable}=await setup(page);try{
  await page.goto(origin+'/products?sort=popular&country=KR');await page.locator('[data-ranking-product]').first().waitFor();mutable.delay=500;
  await chooseCountry(page,'TW');await page.waitForFunction(()=>document.querySelector('[data-ranking-country=TW]')?.getAttribute('aria-pressed')==='true');assert.equal(await page.locator('[data-ranking-product]').count(),0);
  await chooseCountry(page,'SG');await page.waitForFunction(()=>document.querySelector('[data-ranking-product]')?.getAttribute('data-ranking-product')==='1');assert.equal(await selectedCountry(page,'SG'),'true');
 }finally{await page.close();}
});
test('existing card approval/price gate is reused; regular list and search are reachable without ranking conditions',async()=>{
 const page=await browser.newPage();await setup(page);try{
  await page.goto(origin+'/products?sort=popular&country=KR');await page.locator('[data-ranking-product]').first().waitFor();
  const first=page.locator('[data-ranking-product]').first();assert.equal(await first.locator('button').filter({hasText:/Add to cart/i}).count(),0);assert.equal(await first.getByText('¥4,321',{exact:true}).count(),0);
  await page.evaluate(async()=>{const {useStore}=await import('/src/store/useStore.ts');useStore.setState({authLoading:false,isAuthenticated:true,isAdmin:false,currentUser:{id:'fixture',status:'approved'},catalogVersion:55});});
  await first.getByText('¥4,321',{exact:true}).waitFor();
  await page.evaluate(async()=>{const {useStore}=await import('/src/store/useStore.ts');useStore.setState({isAuthenticated:true,isAdmin:false,currentUser:{id:'fixture',status:'pending'},catalogVersion:56});});
  await first.getByText('¥4,321',{exact:true}).waitFor({state:'hidden'});
  await page.getByRole('link',{name:copy.en.ranking.browse,exact:true}).first().click();await page.waitForURL('**sort=recent');assert.equal(new URL(page.url()).searchParams.has('country'),false);await page.getByRole('heading',{name:copy.en.products.allProducts,exact:true}).waitFor();
  await page.goto(origin+'/products?search=Fixture');await page.getByRole('heading',{name:copy.en.products.search.replace('{{query}}','Fixture'),exact:true}).waitFor();
 }finally{await page.close();}
});

test('existing category and multiple brand filters carry into and back from popular ranking',async()=>{
 const page=await browser.newPage();const {calls}=await setup(page);try{
  await page.goto(origin+'/products?category=Sun+Care&brand=Fixture&brand=Other');
  await page.getByRole('heading',{name:'Sun Care',exact:true}).waitFor();
  await page.getByRole('combobox',{name:copy.en.products.sortBy,exact:true}).selectOption('popular');
  await page.locator('[data-ranking-product]').first().waitFor();
  assert.ok(calls.some(call=>call.p_category==='Sun Care'&&JSON.stringify(call.p_brands)===JSON.stringify(['Fixture','Other'])));
  assert.deepEqual(new URL(page.url()).searchParams.getAll('brand'),['Fixture','Other']);
  await page.getByRole('link',{name:copy.en.ranking.browse,exact:true}).first().click();
  await page.getByRole('heading',{name:'Sun Care',exact:true}).waitFor();
  assert.deepEqual(new URL(page.url()).searchParams.getAll('brand'),['Fixture','Other']);
 }finally{await page.close();}
});
