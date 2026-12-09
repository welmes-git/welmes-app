import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const origin='http://127.0.0.1:4229';let browser,server;
const ko=JSON.parse(await fs.readFile(new URL('../src/locales/ko/translation.json',import.meta.url),'utf8'));
before(async()=>{
 server=spawn(process.execPath,['server/preview.mjs'],{env:{...process.env,PORT:'4229',SSR_LIVE_CATALOG:'0',PUBLIC_SITE_URL:origin,SUPABASE_URL:'',VITE_SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:'',TRAFFIC_ANALYTICS_ENABLED:'0'},stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('SSR startup timeout')),10000);server.stdout.on('data',bytes=>{if(String(bytes).includes('WELMES SSR preview')){clearTimeout(timer);resolve();}});server.on('error',reject);});browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});
async function setup(context){await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();if(url.pathname==='/api/fx')return route.fulfill({json:{rates:{JPY:1},asOf:null}});if(url.pathname==='/api/locale')return route.fulfill({json:{country:null}});if(url.hostname.endsWith('.supabase.co')||url.port==='54321')return route.fulfill({json:url.pathname.includes('catalog_facets')?{total:0,brands:[],categories:[]}:url.pathname.includes('catalog_list')?{items:[],total:0}:[]});return route.abort();});}
test('home does not download unselected product/brand/guide code and selected public route hydrates from full SSR',async()=>{
 const context=await browser.newContext();await setup(context);const page=await context.newPage();const modules=[],errors=[];
 page.on('request',request=>{const url=new URL(request.url());if(url.origin===origin&&url.pathname.endsWith('.js'))modules.push(url.pathname);});page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error'&&/hydration|Minified React error/i.test(message.text()))errors.push(message.text());});
 try{
  for(const route of ['/buying-guide','/wholesale','/brands']){const response=await fetch(origin+route);assert.equal(response.status,200);const html=await response.text();assert.match(html,/<h1[\s>]/);assert.doesNotMatch(html,/<!--\$!--><template/,'renderToString must receive eager public route implementations');}
  await page.goto(origin,{waitUntil:'networkidle'});await page.locator('h1').waitFor();assert.equal(modules.some(url=>/\/(?:ProductDetail|SmilyProductDrafts|Brands|BrandShop|BuyingGuide)-/.test(url)),false,modules.join('\n'));
  await page.locator('main a[href="/wholesale"]').first().click();await page.waitForURL('**/wholesale');await page.getByRole('heading',{name:'Japanese beauty, personal care and health wholesale',exact:true}).waitFor();await page.waitForLoadState('networkidle');assert.equal(modules.some(url=>/\/Wholesale-/.test(url)),true);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
for(const width of [390,1440])test(`failed public route chunk keeps localized recovery and reloads successfully at ${width}px`,async()=>{
 const context=await browser.newContext({viewport:{width,height:900}});await setup(context);let blocked=true,attempts=0;
 await context.route('**/assets/BuyingGuide-*.js',route=>{attempts++;return blocked?route.abort():route.continue();});const page=await context.newPage();
 try{
  await page.goto(origin+'/ko/buying-guide',{waitUntil:'networkidle'});const recovery=page.locator('[data-public-route-error]');await recovery.waitFor();assert.ok(attempts>0);await recovery.getByRole('heading',{name:ko.common.error,exact:true}).waitFor();assert.equal(await page.locator('header').first().isVisible(),true);assert.equal(await page.locator('footer').isVisible(),true);assert.equal(await recovery.locator('a[href="/ko/products"]').count(),1);assert.equal(await recovery.locator('a[href="/ko"]').count(),1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  blocked=false;await Promise.all([page.waitForEvent('load'),recovery.getByRole('button',{name:ko.brands.retry,exact:true}).click()]);await page.waitForLoadState('networkidle');assert.equal(await page.locator('[data-public-route-error]').count(),0);assert.equal(await page.locator('html').getAttribute('lang'),'ko');await page.locator('h1').waitFor();assert.ok(attempts>=2);
 }finally{await context.close();}
});

test('guest wholesale guide and translated homepage fit mobile, tablet and desktop', async () => {
  for (const locale of ['en','ko','ja','zh','zh-TW','vi','th','id','fil','de','fr','ru','es']) {
    const context = await browser.newContext({ locale, reducedMotion: 'reduce' });
    try {
      await setup(context);
      const page = await context.newPage();
      const prefix = locale === 'en' ? '' : '/' + locale;
      await page.goto(origin + prefix + '/', { waitUntil: 'domcontentloaded' });
      const hero = page.locator('main section').first();
      const guide = hero.locator('a[href="' + prefix + '/wholesale"]');
      await guide.waitFor();
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const fits = await hero.evaluate(section => {
          const box = section.getBoundingClientRect();
          return document.documentElement.scrollWidth <= innerWidth &&
            [...section.querySelectorAll('h1, p, a')].every(el => {
              const r = el.getBoundingClientRect();
              return r.left >= box.left - 1 && r.right <= box.right + 1 &&
                r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
            });
        });
        assert.equal(fits, true, locale + ' at ' + width);
      }
      if (locale === 'ko') {
        await guide.click();
        await page.waitForURL(origin + '/ko/wholesale');
        await page.locator('main h1').waitFor();
      }
    } finally { await context.close(); }
  }
});
