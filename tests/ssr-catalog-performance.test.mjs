import test from 'node:test';
import assert from 'node:assert/strict';
import {createPublicPageLoader, createPublicProductLoader} from '../server/catalog.mjs';
import {createSsrHandler} from '../server/runtime.mjs';

const env = {SUPABASE_URL:'https://example.invalid', SUPABASE_ANON_KEY:'test-public-key'};
const facets = {total:5990, brands:[['Biore',100]], priceMin:0, priceMax:0};

test('public page cache deduplicates requests, strips prices, preserves createdAt and uses stale cards on outage', async () => {
 let time=0,calls=0,fail=false;
 const load=createPublicPageLoader({now:()=>time});
 const options={env,fetchImpl:async()=>{calls++;if(fail)throw new Error('statement timeout');return Response.json({total:5990,items:[{id:1,name:'Public item',created_at:'2026-10-01',wholesale_price:999,original_price:1999,set_options:[{source_price:50}]}]});}};
 const [a,b]=await Promise.all([load('catalog_list',{p_limit:12},options),load('catalog_list',{p_limit:12},options)]);
 assert.equal(calls,1);assert.deepEqual(a,b);assert.equal(a.items[0].createdAt,'2026-10-01');assert.equal(a.items[0].wholesalePrice,0);assert.deepEqual(a.items[0].setOptions,[]);
 time=61000;fail=true;assert.deepEqual(await load('catalog_list',{p_limit:12},options),a);
 time=3600001;await assert.rejects(load('catalog_list',{p_limit:12},options),/timeout/);
});

test('public product cache coalesces reads, refreshes briefly stale data and never caches private projections', async () => {
 let time=0,calls=0,fail=false;
 const load=createPublicProductLoader({now:()=>time,load:async(id)=>{
  calls++;
  if(fail)throw new Error('database unavailable');
  return {publicOnly:true,id,name:`Public item ${calls}`};
 }});
 const [a,b]=await Promise.all([load(7,{env}),load(7,{env})]);
 assert.equal(calls,1);assert.deepEqual(a,b);
 assert.equal(a.name,'Public item 1');assert.equal(Object.hasOwn(a,'wholesalePrice'),false);
 time=16_000;
 fail=true;
 assert.deepEqual(await load(7,{env}),a); // stale public data is a bounded outage fallback
 await Promise.resolve();
 await Promise.resolve();
 assert.equal(calls,2);
 time=46_000;
 await assert.rejects(load(7,{env}),/database unavailable/);
 fail=false;
 const refreshed=await load(7,{env});
 assert.equal(refreshed.name,'Public item 4');

 let privateCalls=0;
 const unsafe=createPublicProductLoader({load:async()=>{privateCalls++;return {id:8,wholesalePrice:123};}});
 await assert.rejects(unsafe(8,{env}),/PUBLIC_PRODUCT_CACHE_REQUIRES_PUBLIC_PROJECTION/);
 await assert.rejects(unsafe(8,{env}),/PUBLIC_PRODUCT_CACHE_REQUIRES_PUBLIC_PROJECTION/);
 assert.equal(privateCalls,2);
});

test('an upstream outage for a product outside the snapshot never becomes a cacheable 404', async () => {
 const {loadPublicProduct}=await import('../server/catalog.mjs');
 let observedSignal;
 const failure=new DOMException('Upstream deadline exceeded','TimeoutError');
 const fetchImpl=async(_url,init)=>{observedSignal=init.signal;throw failure;};
 await assert.rejects(loadPublicProduct(990992,{env,fetchImpl}),error=>error===failure);
 assert.ok(observedSignal instanceof AbortSignal);
 const handler=createSsrHandler({env,loadProduct:id=>loadPublicProduct(id,{env,fetchImpl})});
 const result=await handler(new Request('https://www.welmes.business/products/990992/synthetic-product-b-990992'));
 assert.equal(result.status,503);
 assert.equal(result.headers.get('cache-control'),'no-store');
});

test('confirmed absent live product still returns 404 without stale resurrection', async () => {
 const {loadPublicProduct}=await import('../server/catalog.mjs');
 const fetchImpl=async()=>Response.json([]);
 assert.equal(await loadPublicProduct(990992,{env,fetchImpl}),null);
});

test('public SSR loads only the two 12-card queries and aggregated facets', async () => {
 const queries=[];
 const handler=createSsrHandler({env,loadFacets:async()=>facets,loadPage:async(query)=>{queries.push(query);return {total:5990,items:[]};},listCatalog:async()=>{throw new Error('full scan forbidden');}});
 const r=await handler(new Request('https://www.welmes.business/ko/'));
 // trailing slash redirect is independent of database
 assert.equal(r.status,301);
 const page=await handler(new Request('https://www.welmes.business/ko'));
 assert.equal(page.status,200);assert.deepEqual(queries,[{sort:'recent',limit:12},{sort:'newest',limit:12}]);
 assert.match(page.headers.get('server-timing'),/catalogue;dur=/);
 const html=await page.text();assert.match(html,/<html lang="ko"/);assert.match(html,/"total":5990/);assert.doesNotMatch(html,/wholesalePrice|originalPrice|setOptions/);
});

test('DB outage keeps landing HTML usable and uncached, without declaring empty product pages successful', async () => {
 const handler=createSsrHandler({env,loadFacets:async()=>{throw new Error('statement timeout');},loadPage:async()=>{throw new Error('statement timeout');}});
 const r=await handler(new Request('https://www.welmes.business/'));
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 const html=await r.text();assert.match(html,/<h1/);assert.match(html,/"pages":\[\]/);assert.doesNotMatch(html,/Temporarily unavailable/);
 const brand=await handler(new Request('https://www.welmes.business/brands/Biore'));
 assert.equal(brand.status,503); // unavailable data must not become a false 404
});

test('directory SSR does not request card pages',async()=>{
 let calls=0;
 const handler=createSsrHandler({env,loadFacets:async()=>facets,loadPage:async()=>{calls++;throw new Error('unexpected card query');}});
 for(const path of ['/buying-guide','/brands'])assert.equal((await handler(new Request('https://www.welmes.business'+path))).status,200);
 assert.equal(calls,0);
});

test('product SSR reports separate database load and render timings without public private data',async()=>{
 const product={publicOnly:true,id:7,name:'Public item',nameEn:'Public item',brand:'Acme',category:'Care',
  status:'active',seoReadinessVersion:2,seoLanguages:['en'],seoSlug:'public-item-7',
  description:'Public product description',image:'',images:[],tags:[],rating:0,reviews:0};
 const handler=createSsrHandler({env,loadProduct:async()=>product});
 const response=await handler(new Request('https://www.welmes.business/products/7/public-item-7'));
 assert.equal(response.status,200);
 assert.match(response.headers.get('server-timing'),/product-load;dur=/);
 assert.match(response.headers.get('server-timing'),/product-render;dur=/);
 assert.doesNotMatch(await response.text(),/wholesalePrice|originalPrice|setOptions/);
});

test('partial home failures retain successful cards and leave missing facets loading', async()=>{
 const handler=createSsrHandler({env,loadFacets:async()=>{throw new Error('facets timeout');},loadPage:async(query)=>{if(query.sort==='newest')throw new Error('arrivals timeout');return {total:5990,items:[]};}});
 const r=await handler(new Request('https://www.welmes.business/'));
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 const html=await r.text();const payload=JSON.parse(html.match(/window\.__WELMES_SSR_CATALOG__=(.*?)<\/script>/)[1]);
 assert.equal(payload.facetsUnavailable,true);assert.equal(payload.pages.length,1);assert.equal(payload.pages[0].query.sort,'recent');
});

test('database outages keep language sitemaps available with known public routes only',async()=>{
 const unavailable=async()=>{throw new Error('quota restricted');};
 const handler=createSsrHandler({env,listProducts:unavailable,loadFacets:unavailable});
 for(const language of ['en','ko','zh-TW']){
  const response=await handler(new Request(`https://www.welmes.business/sitemaps/${language}.xml`));
  assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/^application\/xml/);
  assert.equal(response.headers.get('cache-control'),'no-store');assert.equal(response.headers.get('x-welmes-sitemap-status'),'degraded');
  const xml=await response.text();assert.match(xml,/buying-guide/);assert.doesNotMatch(xml,/<loc>[^<]*\/products\//);
 }
});

test('sitemaps use aggregate facets and omit malformed lastmod dates',async()=>{
 let scans=0;
 const product={id:7,name:'日本の商品',nameEn:'Example Japanese Skincare',nameEnStatus:'human_approved',seoSlug:'example-skincare-7',status:'active',seoLanguages:['en'],updatedAt:'not-a-date',brand:'Acme',category:'Skincare',description:'',images:[],image:'',reviews:0,rating:0};
 const handler=createSsrHandler({env,listProducts:async()=>[product],loadFacets:async()=>facets,listFacets:async()=>{scans++;throw new Error('full scan forbidden');}});
 const response=await handler(new Request('https://www.welmes.business/sitemaps/en.xml'));
 assert.equal(response.status,200);assert.equal(scans,0);assert.equal(response.headers.get('x-welmes-sitemap-status'),'complete');
 const xml=await response.text();assert.match(xml,/products\/7\/example-skincare-7/);assert.doesNotMatch(xml,/<lastmod>/);
});

test('encoded Japanese brand aliases redirect to canonical paths and page two keeps its own canonical',async()=>{
 const facets={total:25,brands:[['ビオレ(Biore)',25]],priceMin:0,priceMax:0};
 const handler=createSsrHandler({env,loadFacets:async()=>facets,loadPage:async()=>({total:25,items:[]})});
 const canonical='/brands/'+encodeURIComponent('ビオレ');
 const alias=await handler(new Request('https://www.welmes.business/brands/'+encodeURIComponent('ビオレ(Biore)')+'?page=2'));
 assert.equal(alias.status,301);assert.equal(alias.headers.get('location'),'https://www.welmes.business'+canonical+'?page=2');
 const page=await handler(new Request('https://www.welmes.business'+canonical+'?page=2'));
 assert.equal(page.status,200);assert.ok((await page.text()).includes(`rel="canonical" href="https://www.welmes.business${canonical}?page=2"`));
 const filtered=await handler(new Request('https://www.welmes.business'+canonical+'?category=Skincare'));
 assert.match(await filtered.text(),/name="robots" content="noindex,follow"/);
});

test('wholesale pages remain useful without a database and Traditional Chinese keeps its own canonical',async()=>{
 let databaseCalls=0;
 const unexpected=async()=>{databaseCalls++;throw new Error('editorial page must not query the database');};
 const handler=createSsrHandler({env,loadFacets:unexpected,loadPage:unexpected});
 for(const path of ['/wholesale','/ko/wholesale/skincare','/zh-TW/wholesale/skincare']){
  const response=await handler(new Request('https://www.welmes.business'+path));
  assert.equal(response.status,200);const html=await response.text();assert.match(html,/<h1\b/);assert.ok(html.includes(`rel="canonical" href="https://www.welmes.business${path}"`));
 }
 assert.equal((await handler(new Request('https://www.welmes.business/wholesale/no-such-category'))).status,404);
 assert.equal(databaseCalls,0);
});
