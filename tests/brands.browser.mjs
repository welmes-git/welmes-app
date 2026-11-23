import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
let server,browser;
const base='http://127.0.0.1:4189';
const facets={brands:[['Acme',2],[' ACME ',1],['Beta',1],['가나다',4]],total:8,price_min:0,price_max:0};
const product={id:10,name:'Acme item',name_en:'Acme item',brand:'Acme',category:'Skincare',image:'',images:[],tags:[],rating:0,reviews:0,description:'',stock:10,status:'active'};
before(async()=>{server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4189','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SMILY_DRAFTS:'false'}});await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Vite startup timeout')),15000);server.stdout.on('data',d=>{if(String(d).includes('127.0.0.1:4189')){clearTimeout(timer);resolve();}});});browser=await chromium.launch();});
after(async()=>{await browser?.close();server?.kill();});
async function mock(page,handler){await page.route('**/*.supabase.co/**',route=>{if(handler?.(route))return;const url=route.request().url();const body=url.includes('/rpc/catalog_facets')?facets:url.includes('/rpc/catalog_list')?{items:[product],total:1}:[];return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});});}
test('desktop menu is clickable; directory groups aliases, filters, and loads all raw brands on its shop',async()=>{
 const p=await browser.newPage({viewport:{width:1440,height:900}});const calls=[];
 try{await mock(p,r=>{if(r.request().url().includes('/rpc/catalog_list'))calls.push(r.request().postDataJSON());});await p.goto(`${base}/brands`,{waitUntil:'domcontentloaded'});
 await p.getByRole('button',{name:'Brand Shop',exact:true}).click();await p.locator('#brand-shop-menu').getByRole('searchbox').fill('zzzz');await p.locator('#brand-shop-menu').getByText('No brands match your search.').waitFor();await p.keyboard.press('Escape');assert.equal(await p.locator('#brand-shop-menu').count(),0);
 const directory=p.getByRole('region',{name:'Brand directory'});await directory.getByRole('link',{name:'Acme 3 products →',exact:true}).waitFor();await directory.getByRole('searchbox').fill('ㄱㄴ');assert.equal(await directory.getByRole('link').count(),1);await directory.getByRole('searchbox').fill('');
 await directory.getByRole('link',{name:'Acme 3 products →',exact:true}).click();await p.getByRole('heading',{name:'Acme',exact:true}).waitFor();await p.getByText('Acme item',{exact:true}).first().waitFor();assert.ok(calls.some(c=>JSON.stringify(c.p_brands)===JSON.stringify(['Acme',' ACME '])));
 await Promise.all([p.waitForResponse(r=>r.url().includes('/rpc/catalog_list') && r.request().postDataJSON().p_category==='Skincare'),p.getByRole('combobox',{name:'Category',exact:true}).selectOption('Skincare')]);await p.waitForURL('**category=Skincare');
 assert.ok(calls.some(c=>c.p_category==='Skincare'));
 }finally{await p.close();}
});
test('brand load errors can be retried and remain distinct from empty search results',async()=>{
 const p=await browser.newPage();let fail=true;
 try{await mock(p,r=>{if(fail&&r.request().url().includes('/rpc/catalog_facets')){r.fulfill({status:500,contentType:'application/json',body:JSON.stringify({message:'Unavailable',code:'XX001'})});return true;}});await p.goto(`${base}/brands`,{waitUntil:'domcontentloaded'});await p.getByRole('alert').waitFor();fail=false;await p.getByRole('button',{name:'Try again',exact:true}).click();await p.getByRole('link',{name:'Beta 1 product →',exact:true}).waitFor();}finally{await p.close();}
});
test('mobile brand menu has search, counts and a brand page destination without horizontal overflow',async()=>{
 const p=await browser.newPage({viewport:{width:375,height:850}});
 try{await mock(p);await p.goto(`${base}/brands`,{waitUntil:'domcontentloaded'});await p.getByRole('button',{name:'Menu',exact:true}).click();await p.getByRole('button',{name:'Brand Shop',exact:true}).click();const dialog=p.getByRole('dialog',{name:'Brand Shop',exact:true});await dialog.getByRole('searchbox').fill('Beta');await dialog.getByRole('link',{name:'Beta 1 product →',exact:true}).click();await p.getByRole('heading',{name:'Beta',exact:true}).waitFor();assert.equal(await p.getByRole('dialog').count(),0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}finally{await p.close();}
});

test('SMILY METHOD exists before products arrive, with an honest upcoming state and no empty product filters',async()=>{
 const p=await browser.newPage();let productRequests=0;
 try{await mock(p,r=>{if(r.request().url().includes('/rpc/catalog_list'))productRequests++;});await p.goto(`${base}/brands/smily-method`);await p.getByRole('heading',{name:'SMILY METHOD',exact:true}).waitFor();await p.getByRole('heading',{name:'A new collection is on its way',exact:true}).waitFor();assert.equal(await p.getByRole('combobox',{name:'Category',exact:true}).count(),0);assert.equal(productRequests,0);await p.goto(`${base}/brands`,{waitUntil:'domcontentloaded'});await p.getByRole('link',{name:'SMILY METHOD Coming soon →',exact:true}).waitFor();}finally{await p.close();}
});

test('SMILY METHOD automatically uses its real catalog when products are available',async()=>{
 const p=await browser.newPage();const calls=[];
 try{await mock(p,r=>{const url=r.request().url();if(url.includes('/rpc/catalog_facets')){r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...facets,brands:[...facets.brands,['SMILY METHOD',1]]})});return true;}if(url.includes('/rpc/catalog_list'))calls.push(r.request().postDataJSON());});await p.goto(`${base}/brands/smily-method`);await p.getByRole('heading',{name:'Products',exact:true}).waitFor();await p.getByText('Acme item',{exact:true}).first().waitFor();assert.ok(calls.some(c=>c.p_brands.includes('SMILY METHOD')));assert.equal(await p.getByRole('heading',{name:'A new collection is on its way',exact:true}).count(),0);}finally{await p.close();}
});

test('SMILY METHOD slides support desktop images, manual controls, keyboard and dedicated mobile images',async()=>{
 const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 try{await mock(p);await p.goto(`${base}/brands/smily-method`);const carousel=p.getByRole('region',{name:'Brand slideshow',exact:true});const image=carousel.locator('img');await image.waitFor();await image.evaluate(img=>img.decode());assert.ok((await image.evaluate(img=>img.currentSrc)).endsWith('slide-1-desktop.webp'));assert.equal(await carousel.getByRole('button',{name:'Pause slideshow'}).count(),0);
 await carousel.getByRole('button',{name:'Next slide',exact:true}).click();assert.ok((await image.getAttribute('src')).endsWith('slide-2-desktop.webp'));await p.keyboard.press('ArrowLeft');assert.ok((await image.getAttribute('src')).endsWith('slide-1-desktop.webp'));
 await carousel.getByRole('button',{name:'Slide 4',exact:true}).click();assert.ok((await image.getAttribute('src')).endsWith('slide-4-desktop.webp'));
 await p.setViewportSize({width:375,height:850});await p.waitForFunction(()=>{const img=document.querySelector('picture img');return img?.currentSrc.endsWith('slide-4-mobile.webp')&&img.complete&&img.naturalWidth>0;});await image.evaluate(img=>img.decode());assert.ok((await image.evaluate(img=>img.currentSrc)).endsWith('slide-4-mobile.webp'));assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }finally{await p.close();}
});

test('SMILY METHOD series buttons preserve selection and show honest availability on mobile',async()=>{
 const p=await browser.newPage({viewport:{width:375,height:850}});
 try{await mock(p);await p.goto(`${base}/brands/smily-method`);const section=p.getByRole('region',{name:'Brands & series'});await section.waitFor();assert.equal(await section.getByRole('button').count(),12);await section.getByRole('button',{name:'ReHAB',exact:true}).click();await p.waitForURL('**series=series-7');await section.getByRole('heading',{name:'ReHAB',exact:true}).waitFor();assert.equal(await section.getByRole('button',{name:'ReHAB',exact:true}).getAttribute('aria-pressed'),'true');assert.equal(await section.getByRole('link',{name:'View official collection'}).getAttribute('href'),'https://smilymethod.jp/collections/rehab');await p.reload();await section.getByRole('heading',{name:'ReHAB',exact:true}).waitFor();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await section.getByRole('button',{name:'All brands & series',exact:true}).click();await section.getByRole('status').waitFor({state:'detached'});assert.equal(await section.getByRole('status').count(),0);}finally{await p.close();}
});

test('international brand directory searches English and Japanese while querying the original brand',async()=>{
 const p=await browser.newPage({viewport:{width:1440,height:900}});const calls=[];
 try{
 await mock(p,r=>{const url=r.request().url();if(url.includes('/rpc/catalog_facets')){r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...facets,brands:[['花王',25],['ビオレ',5]]})});return true;}if(url.includes('/rpc/catalog_list'))calls.push(r.request().postDataJSON());});
 await p.goto(`${base}/ko/brands`,{waitUntil:'commit'});
 // The accessible region title is localized; locate its search field independently.
 const search=p.locator('main input[type="search"]');await search.fill('kao');const link=p.locator('main a').filter({hasText:'Kao'});await link.waitFor();assert.match(await link.textContent(),/花王/);
 await search.fill('花王');assert.equal(await link.count(),1);const loaded=p.waitForResponse(response=>response.url().includes('/rpc/catalog_list')&&response.request().postDataJSON()?.p_brands?.includes('花王'));await link.click();await loaded;await p.getByRole('heading',{name:'Kao',exact:true}).waitFor();assert.ok(calls.some(call=>call.p_brands?.includes('花王')));
 await p.goto(`${base}/ja/brands`,{waitUntil:'domcontentloaded'});await p.locator('main a').filter({hasText:'花王'}).waitFor();assert.equal(await p.locator('main a').filter({hasText:'Kao'}).count(),0);
 }finally{await p.close();}
});
