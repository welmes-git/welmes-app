import test from 'node:test';import assert from 'node:assert/strict';
import {crawlFile,CRAWL_LANGUAGES} from '../server/crawl-files.mjs';
import {createSsrHandler} from '../server/runtime.mjs';
test('crawl entry files do not load a renderer or catalogue even when those are unavailable',async()=>{
 const handler=createSsrHandler({env:{PUBLIC_SITE_URL:'https://www.welmes.business'},listProducts:()=>{throw Error('database unavailable');},listCatalog:()=>{throw Error('database unavailable');}});
 const index=await handler(new Request('https://www.welmes.business/sitemap-index.xml'));assert.equal(index.status,200);const xml=await index.text();assert.equal((xml.match(/<sitemap>/g)||[]).length,CRAWL_LANGUAGES.length);for(const lang of CRAWL_LANGUAGES)assert.ok(xml.includes(`/sitemaps/${lang}.xml`));
 const robots=await handler(new Request('https://www.welmes.business/robots.txt'));assert.equal(robots.status,200);const text=await robots.text();assert.match(text,/Sitemap: https:\/\/www.welmes.business\/sitemap-index.xml/);assert.doesNotMatch(text,/Disallow: \/sitemap/);assert.match(text,/Disallow: \/ja\/account/);assert.match(text,/Disallow: \/partners\/dashboard/);assert.match(text,/Disallow: \/ja\/partners\/dashboard/);
});
test('crawl endpoints return exact MIME types, canonical host and no reflected query',async()=>{
 assert.equal(crawlFile('/invalid'),null);
 const response=crawlFile('/sitemap-index.xml','https://www.welmes.business/?tracking=ignored');assert.match(response.headers.get('content-type'),/^application\/xml/);assert.doesNotMatch(await response.text(),/tracking=/);
 assert.match(crawlFile('/robots.txt').headers.get('content-type'),/^text\/plain/);
});
test('AI reference text remains available without the renderer or database',async()=>{
 const handler=createSsrHandler({env:{PUBLIC_SITE_URL:'https://www.welmes.business'},listProducts:()=>{throw Error('database unavailable');},listCatalog:()=>{throw Error('database unavailable');}});
 const response=await handler(new Request('https://www.welmes.business/llms.txt'));
 assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/^text\/plain/);
 const text=await response.text();assert.match(text,/approved business account/);assert.match(text,/\/wholesale\/skincare/);assert.match(text,/\/partners/);assert.match(text,/\/zh-TW\/buying-guide/);
});
