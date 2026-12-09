import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:4218';let browser,server;
const outputDir=process.env.WELMES_BROWSER_AUDIT_OUTPUT_DIR||'docs/audit/evidence';
const observations=[];
before(async()=>{
 await fs.mkdir(outputDir,{recursive:true});
 server=spawn(process.execPath,['server/preview.mjs'],{env:{...process.env,PORT:'4218',SSR_LIVE_CATALOG:'0',PUBLIC_SITE_URL:origin,SUPABASE_URL:'',VITE_SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:'',TRAFFIC_ANALYTICS_ENABLED:'0'},stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('SSR startup timeout')),10000);server.stdout.on('data',b=>{if(String(b).includes('WELMES SSR preview')){clearTimeout(timer);resolve();}});server.on('error',reject);});browser=await chromium.launch();
});
after(async()=>{await fs.writeFile(path.join(outputDir,'locale-loading-browser.json'),JSON.stringify({scope:'Local fixture, all external requests blocked',observations},null,2));await browser?.close();server?.kill('SIGTERM');});
async function setup(context){await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();if(url.pathname==='/api/fx')return route.fulfill({json:{rates:{JPY:1},asOf:null}});if(url.pathname==='/api/locale')return route.fulfill({json:{country:null}});if(url.hostname.endsWith('.supabase.co')||url.port==='54321')return route.fulfill({json:url.pathname.includes('catalog_facets')?{total:0,brands:[],categories:[]}:url.pathname.includes('catalog_list')?{items:[],total:0}:[]});return route.abort();});}
for(const locale of ['en','ja','zh','zh-TW','ko','es','fr','de','vi','th','id','fil','ru'])test(`only English fallback and requested ${locale} locale load; SSR hydrates`,async()=>{
 const context=await browser.newContext();await setup(context);const page=await context.newPage();const errors=[],locales=new Set();
 page.on('pageerror',error=>errors.push(error.message));page.on('console',m=>{if(m.type()==='error'&&/hydration|Minified React error/i.test(m.text()))errors.push(m.text());});page.on('request',request=>{const match=new URL(request.url()).pathname.match(/\/assets\/locale-(en|ja|zh-TW|zh|ko|es|fr|de|vi|th|id|fil|ru)-[^/]+\.js$/);if(match)locales.add(match[1]);});
 try{await page.goto(origin+(locale==='en'?'':'/'+locale)+'/buying-guide',{waitUntil:'networkidle'});await page.locator('h1').waitFor();assert.equal(await page.locator('html').getAttribute('lang'),locale);assert.deepEqual(errors,[]);assert.deepEqual([...locales].sort(),[...new Set(['en',locale,...(locale==='zh-TW'?['zh']:[])])].sort());observations.push({locale,loaded:[...locales],errors});}finally{await context.close();}
});
test('translated chunk failure renders English fallback without hydration errors or a blank page',async()=>{
 const context=await browser.newContext();await setup(context);await context.route('**/assets/locale-ko-*.js',route=>route.abort());const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',m=>{if(m.type()==='error'&&/hydration|Minified React error/i.test(m.text()))errors.push(m.text());});
 try{await page.goto(origin+'/ko/buying-guide',{waitUntil:'networkidle'});await page.waitForFunction(()=>document.documentElement.lang==='en');await page.getByRole('heading',{name:'How to buy Japanese products wholesale with WELMES',exact:true}).waitFor();assert.deepEqual(errors,[]);observations.push({failure:'ko locale chunk blocked',fallback:'en',errors});}finally{await context.close();}
});
for(const width of [390,1440])test(`retained footer support link preserves locale and FAQ deep links open their category at ${width}px`,async()=>{
 const context=await browser.newContext({viewport:{width,height:844}});await setup(context);const page=await context.newPage();
 try{await page.goto(origin+'/ko/buying-guide',{waitUntil:'networkidle'});await page.locator('footer a[href="/ko/support"]').click();await page.waitForURL('**/ko/support');for(const target of ['faq','faq-orders','faq-returns']){await page.goto(origin+`/ko/support#${target}`);await page.waitForURL(`**/ko/support#${target}`);await page.locator('#'+target).waitFor();if(target!=='faq')assert.equal(await page.locator('#'+target).getAttribute('open'),'');assert.equal(await page.locator('html').getAttribute('lang'),'ko');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}observations.push({width,footer:'locale + FAQ anchors PASS'});}finally{await context.close();}
});
for(const width of [390,1440])test(`unknown SPA and HTTP routes provide localized recovery at ${width}px`,async()=>{
 const context=await browser.newContext({viewport:{width,height:844}});await setup(context);const page=await context.newPage();
 try{
  await page.goto(origin+'/ko/buying-guide',{waitUntil:'networkidle'});
  await page.evaluate(()=>{history.pushState({},'', '/ko/no-such-page');dispatchEvent(new PopStateEvent('popstate'));});
  await page.getByRole('heading',{name:'페이지를 찾을 수 없습니다',exact:true}).waitFor();assert.equal(await page.locator('main a[href="/ko/products"]').count(),1);assert.equal(await page.locator('main a[href="/ko"]').count(),1);assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex,follow');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:path.join(outputDir,`not-found-${width}.png`),fullPage:true});
  const response=await page.goto(origin+'/ko/no-such-page');assert.equal(response.status(),404);await page.getByRole('heading',{name:'페이지를 찾을 수 없습니다',exact:true}).waitFor();assert.equal(await page.locator('html').getAttribute('lang'),'ko');assert.equal(await page.locator('a[href="/ko/products"]').count(),1);
  observations.push({width,notFound:'SPA localized recovery + HTTP404 PASS'});
 }finally{await context.close();}
});
test('product availability notice retains its product context without sending a message',async()=>{
 const context=await browser.newContext();await setup(context);await context.route('**/rest/v1/rpc/catalog_by_ids',route=>route.fulfill({json:[{id:167,name:'ビオレ UV アクアリッチ ウォータリーエッセンス 70g',name_en:'Biore UV Aqua Rich Watery Essence SPF50+ PA++++ 70g',name_en_status:'auto_approved',brand:'Biore',status:'active',stock:10,tags:[],wholesale_price:0,image:'/hero/hero-poster.jpg',description:'Fixture product'}]}));await context.route('**/api/support*',route=>route.fulfill({json:{rooms:[],messages:[],online:false}}));const page=await context.newPage();const sent=[];page.on('request',request=>{if(request.method()==='POST'&&request.url().includes('/api/support'))sent.push(request.postDataJSON());});
 try{
  await page.goto(origin+'/products/167/biore-uv-aqua-rich-watery-essence-spf50-pa-70g-167',{waitUntil:'networkidle'});await page.locator('[data-supply-confirmation]').waitFor();await page.locator('[data-supply-confirmation]').getByRole('button',{name:'Confirm availability',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.waitFor();await dialog.getByText('Biore UV Aqua Rich Watery Essence SPF50+ PA++++ 70g',{exact:false}).waitFor();assert.deepEqual(sent,[]);observations.push({supply:'Product notice + contextual support without sending PASS'});
 }finally{await context.close();}
});
