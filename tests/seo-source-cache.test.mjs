import test from 'node:test';
import assert from 'node:assert/strict';
import {cachedPublicContent} from '../server/product-source-cache.mjs';
import {loadPublicProduct,listIndexableProducts} from '../server/catalog.mjs';
import {safePage} from '../server/traffic-attribution.mjs';
const env={SUPABASE_URL:'https://source-cache.invalid',SUPABASE_ANON_KEY:'public-test-key'};
test('authored wholesale pages are measured without collecting query strings or arbitrary visitor text',()=>{
 assert.equal(safePage('/ko/wholesale/oral-care?name=private'),'/wholesale/oral-care');
 assert.equal(safePage('/wholesale/health-food'),'/wholesale/health-food');
 assert.equal(safePage('/fr/wholesale'),'/wholesale');
 assert.equal(safePage('/wholesale/arbitrary-visitor-text'),null);
 assert.equal(safePage('/ko/account'),null);
});
test('a matching source cache reuses only public copy and keeps confirmed supply status and publication metadata',async()=>{
 const saved=await cachedPublicContent(5984);assert.ok(saved);let calls=0;
 const item=await loadPublicProduct(5984,{env,fetchImpl:async url=>{
  calls++;const fields=new URL(url).searchParams.get('select').split(',');
  for(const heavy of ['name_i18n','description','description_i18n'])assert.ok(!fields.includes(heavy));
  assert.ok(fields.includes('seo_content_hash'));
  return Response.json([{id:5984,name:'原文',stock:3,supply_status:'temporary',status:'inactive',seo_slug:'stable-5984',seo_languages:[],seo_readiness_version:2,seo_content_hash:saved.sourceHash,wholesale_price:999}]);
 }});
 assert.equal(calls,1);assert.equal(item.stock,null);assert.equal(item.supplyStatus,'temporary');assert.equal(item.status,'inactive');assert.deepEqual(item.seoLanguages,[]);
 assert.deepEqual(item.descriptionI18n,saved.content.description_i18n);assert.equal(item.wholesalePrice,0);
});
test('a source hash mismatch fetches the changed public copy instead of showing the bundled translation',async()=>{
 let calls=0;
 const item=await loadPublicProduct(5984,{env,fetchImpl:async url=>{
  calls++;const fields=new URL(url).searchParams.get('select').split(',');
  if(calls===1)return Response.json([{id:5984,seo_content_hash:'changed'}]);
  assert.ok(fields.includes('description_i18n'));
  return Response.json([{id:5984,name:'更新',description:'Current source',description_i18n:{en:{overview:'Updated copy'}},stock:5,seo_languages:[],seo_readiness_version:2}]);
 }});
 assert.equal(calls,2);assert.equal(item.description,'Current source');assert.deepEqual(item.descriptionI18n,{en:{overview:'Updated copy'}});
});
test('sitemaps fetch only compact changes, merge removals, and share the request between languages',async()=>{
 const at='2026-10-19T00:00:00.000Z';const row={id:1,status:'active',seo_slug:'item-1',seo_languages:['en','ko'],changed_at:at,seo_readiness_version:2};let calls=0;
 const options={env:{...env,SUPABASE_URL:'https://sitemap-delta.invalid'},seoManifest:{version:2,generatedAt:at,products:[row]},fetchImpl:async url=>{
  calls++;const parsed=new URL(url);assert.equal(parsed.pathname,'/rest/v1/catalog_seo_public');assert.equal(parsed.searchParams.get('changed_at'),'gt.'+at);assert.equal(parsed.searchParams.get('id'),'gt.0');assert.doesNotMatch(parsed.searchParams.get('select'),/description|price|images|name_i18n/);
  return Response.json([{...row,status:'deleted',seo_languages:[],seo_slug:null,changed_at:'2026-10-19T00:01:00Z'},{...row,id:2,seo_slug:'item-2',changed_at:'2026-10-19T00:01:00Z'}]);
 }};
 const [a,b]=await Promise.all([listIndexableProducts(options),listIndexableProducts(options)]);
 assert.equal(calls,1);assert.deepEqual(a.map(p=>p.id),[2]);assert.deepEqual(a,b);
});
