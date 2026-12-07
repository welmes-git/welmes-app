import test from 'node:test';
import assert from 'node:assert/strict';
import { collectPublicSnapshot } from '../scripts/export-public-catalog-snapshot.mjs';
import {
  createPublicPageLoader,
  loadCachedPublicCatalogPage,
  loadCachedPublicProduct,
  loadPublicProduct,
  loadPublicProductsByIds,
  listIndexableProducts,
  validatePublicCatalogSnapshot,
} from '../server/catalog.mjs';

test('snapshot validation rejects private fields, duplicate IDs and stale content',()=>{
  const generatedAt='2026-10-12T09:00:00.000Z';
  const now=Date.parse(generatedAt)+1000;
  const make=products=>({schemaVersion:1,generatedAt,products});
  assert.equal(validatePublicCatalogSnapshot(make([{id:1,status:'inactive',name_en_status:'pending'}]),{now}).products[0].status,'inactive');
  for(const key of ['wholesale_price','original_price','set_options','sd_dealer_id','source_price'])assert.throws(()=>validatePublicCatalogSnapshot(make([{id:1,[key]:99}]),{now}),/Unexpected field/);
  assert.throws(()=>validatePublicCatalogSnapshot(make([{id:1},{id:1}]),{now}),/Invalid product ID/);
  assert.throws(()=>validatePublicCatalogSnapshot(make([{id:1}]),{now:now+32*24*60*60*1000}),/expired/);
});

test('quota sitemap fallback retains only certified active products with stored slugs',async()=>{
  const options={env:{SUPABASE_URL:'https://sitemap-snapshot.example',SUPABASE_ANON_KEY:'anon'},fetchImpl:async()=>new Response('exceed_egress_quota',{status:402})};
  const products=await listIndexableProducts(options);
  assert.ok(products.length>0);assert.match(products.snapshotGeneratedAt,/^\d{4}-/);
  for(const product of products){
    assert.equal(product.status,'active');assert.equal(product.seoReadinessVersion,2);assert.ok(product.seoLanguages.length);assert.ok(product.seoSlug);
  }
});

test('quota restrictions use the snapshot and repeated restricted calls are suppressed',async()=>{
  let requests=0,facetFallbacks=0;const pageQueries=[];
  const load=createPublicPageLoader({
    fallbackFacets:async()=>{facetFallbacks++;return {total:2,brands:[],priceMin:0,priceMax:0,snapshotGeneratedAt:'2026-10-12T09:00:00Z'};},
    fallbackPage:async query=>{pageQueries.push(query);return {total:2,items:[],snapshotGeneratedAt:'2026-10-12T09:00:00Z'};},
  });
  const options={env:{SUPABASE_URL:'https://quota.example',SUPABASE_ANON_KEY:'anon'},fetchImpl:async()=>{requests++;return new Response('exceed_egress_quota',{status:402});}};
  await load('catalog_facets',{},options);
  await load('catalog_facets',{},options);
  await load('catalog_list',{p_search:'shampoo',p_category:'Haircare',p_sort:'recent',p_limit:12,p_offset:24},options);
  assert.equal(requests,1);assert.equal(facetFallbacks,1);
  assert.deepEqual(pageQueries,[{search:'shampoo',category:'Haircare',brands:undefined,sort:'recent',limit:12,offset:24}]);
  const fail={...options,fetchImpl:async()=>new Response('forbidden',{status:403})};
  await assert.rejects(createPublicPageLoader({fallbackFacets:async()=>{throw new Error('must not fallback');}})('catalog_facets',{},fail),/HTTP 403/);
});

test('fresh exported public cards stay small and detail fallback preserves approval state',async()=>{
  const page=await loadCachedPublicCatalogPage({sort:'newest',limit:1});
  assert.equal(page.items.length,1);assert.match(page.snapshotGeneratedAt,/^\d{4}-/);
  const card=page.items[0];assert.equal(card.wholesalePrice,0);assert.deepEqual(card.setOptions,[]);assert.equal(card.snapshotGeneratedAt,page.snapshotGeneratedAt);assert.equal(card.publicOnly,true);
  for(const field of ['description','descriptionI18n','images'])assert.equal(field in card,false,field);
  const detail=await loadCachedPublicProduct(card.id);
  assert.ok(detail.description);assert.equal(detail.nameEnStatus,card.nameEnStatus);assert.equal(detail.status,card.status);
  let requests=0;const options={env:{SUPABASE_URL:'https://snapshot.example',SUPABASE_ANON_KEY:'anon'},fetchImpl:async()=>{requests++;return new Response('exceed_egress_quota',{status:402});}};
  assert.deepEqual(await loadPublicProduct(card.id,options),detail);
  const selected=await loadPublicProductsByIds([card.id,card.id,-1],options);
  assert.equal(requests,1);assert.equal(selected.length,1);assert.equal(selected[0].id,card.id);assert.equal(selected[0].snapshotGeneratedAt,page.snapshotGeneratedAt);
});


test('temporary DB gateway outages use only public snapshot content and suppress repeat calls',async()=>{
 for(const status of [502,503,504,544]){
  let requests=0;
  const load=createPublicPageLoader({fallbackFacets:async()=>({total:2,brands:[],snapshotGeneratedAt:'2026-10-12T09:00:00Z'})});
  const options={env:{SUPABASE_URL:'https://outage.example',SUPABASE_ANON_KEY:'anon'},fetchImpl:async()=>{requests++;return new Response('temporary outage',{status});}};
  const result=await load('catalog_facets',{},options);
  assert.equal(result.total,2);assert.ok(result.snapshotGeneratedAt);
  await load('catalog_facets',{},options);assert.equal(requests,1);
  const detail=await loadPublicProduct(228,options);assert.ok(detail.snapshotGeneratedAt);assert.equal(detail.wholesalePrice,0);assert.deepEqual(detail.setOptions,[]);
  const products=await listIndexableProducts(options);assert.ok(products.length>0);
 }
 for(const status of [400,401,403,404,500]){
  const options={env:{SUPABASE_URL:'https://no-fallback.example',SUPABASE_ANON_KEY:'anon'},fetchImpl:async()=>new Response('error',{status})};
  const load=createPublicPageLoader({fallbackFacets:async()=>{throw new Error('must not fallback');}});
  await assert.rejects(load('catalog_facets',{},options),new RegExp('HTTP '+status));
 }
});

test('upstream deadline timeout also serves public snapshot and avoids a retry storm',async()=>{
 let requests=0;
 const options={env:{SUPABASE_URL:'https://deadline.example',SUPABASE_ANON_KEY:'anon'},fetchImpl:async()=>{requests++;throw new DOMException('deadline','TimeoutError');}};
 const load=createPublicPageLoader({fallbackFacets:async()=>({total:2,brands:[],snapshotGeneratedAt:'2026-10-12T09:00:00Z'})});
 assert.equal((await load('catalog_facets',{},options)).total,2);
 assert.ok((await loadPublicProduct(228,options)).snapshotGeneratedAt);
 assert.equal(requests,1);
});

test('public export reconciles a mid-read revision and preserves the final inventory', async () => {
  let inventoryReads = 0;
  const rows = [
    { id: 1, name: 'First item', status: 'active', updated_at: 'initial' },
    { id: 3, name: 'Previous name', status: 'active', updated_at: 'initial' },
  ];
  const snapshot = await collectPublicSnapshot(async (fields, cursor) => {
    if (fields.length === 3 && cursor === 0 && ++inventoryReads === 2) {
      rows.shift();
      rows[0] = { id: 3, name: 'Corrected name', status: 'inactive', updated_at: 'revised' };
      rows.push({ id: 5, name: 'New item', status: 'active', updated_at: 'new' });
    }
    return rows.filter(row => row.id > cursor).map(row =>
      Object.fromEntries(fields.filter(key => key in row).map(key => [key, row[key]])));
  });
  assert.deepEqual(snapshot.products, rows);
  assert.equal(inventoryReads, 3);
});

test('public export rejects empty, non-monotonic and continuously changing reads', async () => {
  await assert.rejects(collectPublicSnapshot(async () => []), /Empty public catalogue/);
  await assert.rejects(collectPublicSnapshot(async () => [{ id: 1 }, { id: 1 }]), /cursor/);
  let revision = 0;
  await assert.rejects(collectPublicSnapshot(async (_fields, cursor) =>
    cursor ? [] : [{ id: 1, status: 'active', updated_at: String(++revision) }]), /kept changing/);
});
