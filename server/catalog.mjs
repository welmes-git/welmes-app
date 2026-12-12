// Columns fetched for server rendering. Deliberately excludes prices, set
// pricing and supplier metadata — those must never reach an unauthenticated
// page. name_i18n/description_i18n ARE included: without them the server HTML
// (and the bootstrap the client hydrates from) falls back to raw Japanese, which
// is what search engines would index.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {loadSeoManifest,mergeSeoManifest,seoManifestRow} from './seo-manifest.mjs';
import {cachedPublicContent} from './product-source-cache.mjs';

export const PUBLIC_CATALOG_FIELDS = [
  'id','name','name_en','name_i18n','brand','category','subcategory','image','images','discount',
  'tags','rating','reviews','description','description_i18n','description_i18n_status','seo_languages','stock','status','created_at','updated_at',
  'seo_slug','seo_title','seo_description','search_aliases','name_en_status','jan','seo_readiness_version','supply_status',
];
const PUBLIC_COLUMNS = PUBLIC_CATALOG_FIELDS.join(',');
const PUBLIC_FIELDS = new Set(PUBLIC_CATALOG_FIELDS);
export const SNAPSHOT_MAX_AGE_MS = 32 * 24 * 60 * 60 * 1000;
const here = path.dirname(fileURLToPath(import.meta.url));
let snapshotPromise;
let catalogueQueriesPromise;

// Vercel copies .mjs server modules without transpiling their TypeScript
// imports. Load the separately built JS query helper at runtime, exactly as
// SSR loads its renderer, so functions do not depend on the frontend source.
async function catalogueQueries() {
  catalogueQueriesPromise ??= (async()=>{
    const candidates=[
      path.resolve(here,'../dist/catalog/entry-server.js'),
      path.resolve(here,'./dist/catalog/entry-server.js'),
      path.resolve(here,'../../dist/catalog/entry-server.js'),
      path.resolve(process.cwd(),'dist/catalog/entry-server.js'),
    ];
    for(const candidate of candidates){
      try{await fs.access(candidate);}catch(error){if(error.code==='ENOENT')continue;throw error;}
      return import(pathToFileURL(candidate).href);
    }
    throw new Error('Built public catalogue query helper is unavailable');
  })();
  return catalogueQueriesPromise;
}

export function validatePublicCatalogSnapshot(snapshot, {now=Date.now()}={}) {
  const timestamp = Date.parse(snapshot?.generatedAt || '');
  if (snapshot?.schemaVersion !== 1 || !Array.isArray(snapshot.products) || !Number.isFinite(timestamp)) throw new Error('Invalid public catalogue snapshot');
  if (timestamp > now + 60_000 || now - timestamp > SNAPSHOT_MAX_AGE_MS) throw new Error('Public catalogue snapshot has expired');
  const ids = new Set();
  for (const row of snapshot.products) {
    if (Object.keys(row).some(key => !PUBLIC_FIELDS.has(key))) throw new Error('Unexpected field in public catalogue snapshot');
    const id = Number(row.id);
    if (!Number.isSafeInteger(id) || id <= 0 || ids.has(id)) throw new Error('Invalid product ID in public catalogue snapshot');
    ids.add(id);
  }
  return snapshot;
}

async function publicCatalogSnapshot() {
  snapshotPromise ??= (async()=>{
    const candidates=[path.resolve(here,'data/public-catalog-snapshot.json.gz'),path.resolve(process.cwd(),'server/data/public-catalog-snapshot.json.gz')];
    for(const candidate of candidates){
      let compressed;
      try{compressed=await fs.readFile(candidate);}catch(error){if(error.code==='ENOENT')continue;throw error;}
      const snapshot=validatePublicCatalogSnapshot(JSON.parse(gunzipSync(compressed).toString('utf8')));
      return {generatedAt:snapshot.generatedAt,products:snapshot.products.map(row=>({...publicRowToProduct(row),supplyStatus:'request'}))};
    }
    throw new Error('Public catalogue snapshot is unavailable');
  })();
  const snapshot=await snapshotPromise;
  if(Date.now()-Date.parse(snapshot.generatedAt)>SNAPSHOT_MAX_AGE_MS)throw new Error('Public catalogue snapshot has expired');
  return snapshot;
}

function publicCard(product) {
  const {description,descriptionI18n,descriptionI18nStatus,images,...card}=product;
  return card;
}
export async function loadCachedPublicCatalogFacets() {
  const [snapshot,{facetsLocally}]=await Promise.all([publicCatalogSnapshot(),catalogueQueries()]);
  return {...facetsLocally(snapshot.products,{canSeePrices:false}),snapshotGeneratedAt:snapshot.generatedAt};
}
export async function loadCachedPublicCatalogPage(query) {
  const [snapshot,{queryCatalogLocally}]=await Promise.all([publicCatalogSnapshot(),catalogueQueries()]);
  const page=queryCatalogLocally(snapshot.products,query,{canSeePrices:false});
  return {...page,items:page.items.map(product=>({...publicCard(product),snapshotGeneratedAt:snapshot.generatedAt})),snapshotGeneratedAt:snapshot.generatedAt};
}
export async function loadCachedPublicProduct(id) {
  const snapshot=await publicCatalogSnapshot();
  const product=snapshot.products.find(item=>item.id===Number(id));
  return product?{...product,snapshotGeneratedAt:snapshot.generatedAt}:null;
}

// Avoid retry storms during quota restrictions and temporary upstream outages.
// Snapshot fallback remains public-only; authenticated prices and writes never use it.
const restrictions = new WeakMap();
async function publicApiFetch(url,init,fetchImpl=fetch) {
  const key=new URL(url).origin+' '+init.headers.apikey;
  let blocked=restrictions.get(fetchImpl);
  if(!blocked){blocked=new Map();restrictions.set(fetchImpl,blocked);}
  const previous=blocked.get(key);
  if(previous?.until>Date.now())throw previous.error;
  let response;
  try { response=await fetchImpl(url,init); }
  catch(error){
    if(error?.name==='TimeoutError')blocked.set(key,{until:Date.now()+5_000,error});
    throw error;
  }
  if(!response.ok){
    const error=new Error(`public catalogue HTTP ${response.status}: ${(await response.text()).slice(0,300)}`);
    error.status=response.status;
    if(response.status===402 || [502,503,504,544].includes(response.status))blocked.set(key,{until:Date.now()+(response.status===402?60_000:5_000),error});
    throw error;
  }
  blocked.delete(key);
  return response;
}
function canUsePublicSnapshot(error) {return error?.name==='TimeoutError' || [402,502,503,504,544].includes(error?.status);}

function serverConfig(env = process.env) {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const key = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY are required for SSR');
  return { url: url.replace(/\/$/, ''), key };
}

async function queryPublic(search, { env = process.env, fetchImpl = fetch, signal } = {}, table='products_public') {
  const { url, key } = serverConfig(env);
  const read=params=>publicApiFetch(`${url}/rest/v1/${table}?${params}`,{
    headers:{apikey:key,authorization:`Bearer ${key}`,accept:'application/json'},signal:signal||AbortSignal.timeout(10_000),
  },fetchImpl);
  let response;
  try { response=await read(search); }
  catch(error) {
    const params=new URLSearchParams(search);
    const fields=params.get('select')?.split(',') || [];
    if(table!=='products_public'||!fields.includes('supply_status')||error.status!==400||!error.message.includes('supply_status'))throw error;
    params.set('select',fields.filter(key=>key!=='supply_status').join(','));
    response=await read(params);
  }
  return response.json();
}

export function publicRowToProduct(row) {
  return {
    publicOnly: true,
    id: Number(row.id),
    name: row.name || '',
    nameEn: row.name_en || row.name || '',
    nameI18n: row.name_i18n || undefined,
    nameEnStatus: row.name_en_status || undefined,
    seoSlug: row.seo_slug || undefined,
    seoTitle: row.seo_title || undefined,
    seoDescription: row.seo_description || undefined,
    searchAliases: row.search_aliases || [],
    jan: row.jan || undefined,
    updatedAt: row.updated_at || row.created_at || undefined,
    createdAt: row.created_at || undefined,
    brand: row.brand || '',
    category: row.category || '',
    subcategory: row.subcategory || undefined,
    image: row.image || '',
    images: row.images || [],
    originalPrice: 0,
    wholesalePrice: 0,
    discount: Number(row.discount || 0),
    tags: row.tags || [],
    rating: Number(row.rating || 0),
    reviews: Number(row.reviews || 0),
    description: row.description || '',
    descriptionI18n: row.description_i18n || undefined,
    descriptionI18nStatus: row.description_i18n_status || undefined,
    seoLanguages: row.seo_languages || undefined,
    seoReadinessVersion: row.seo_readiness_version || undefined,
    stock: null,
    supplyStatus: ['stock','order','request','temporary','out','discontinued'].includes(row.supply_status) ? row.supply_status : row.status==='active' && row.stock>0 && !row.tags?.includes('quote-only') ? 'order' : 'request',
    status: row.status || 'inactive',
    setOptions: [],
  };
}

// SSR needs facets and only the cards on the requested page. Never enumerate
// the entire catalogue just to render 24 home cards. Cached values contain
// public fields only and are bounded so brand/query URLs cannot grow memory.
export function createPublicPageLoader({ now = Date.now, maxEntries = 256, fallbackFacets=loadCachedPublicCatalogFacets, fallbackPage=loadCachedPublicCatalogPage } = {}) {
  const cache = new Map();
  return async function load(name, params, { env = process.env, fetchImpl = fetch, signal } = {}) {
    const { url, key } = serverConfig(env);
    const cacheKey = JSON.stringify([url, key, name, params]);
    const previous = cache.get(cacheKey);
    if (previous?.value && previous.freshUntil > now()) return previous.value;
    if (previous?.pending) return previous.pending;
    const entry = previous || {};
    const pending = (async () => {
      try {
        const result = await publicApiFetch(`${url}/rest/v1/rpc/${name}`, {
          method: 'POST',
          headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: JSON.stringify(params),
          signal: signal || AbortSignal.timeout(3000),
        },fetchImpl);
        const data = await result.json();
        const value = name === 'catalog_facets' ? {
          total: Number(data.total || 0),
          brands: (data.brands || []).map(([brand, count]) => [brand, Number(count)]),
          priceMin: 0, priceMax: 0,
        } : { total: Number(data.total || 0), items: (data.items || []).map(publicRowToProduct) };
        Object.assign(entry, { value, freshUntil: now() + (name === 'catalog_facets' ? 600_000 : 60_000), staleUntil: now() + 3_600_000 });
        return value;
      } catch (error) {
        if(canUsePublicSnapshot(error)){
          const value=name==='catalog_facets'?await fallbackFacets():await fallbackPage({search:params.p_search,category:params.p_category,brands:params.p_brands,sort:params.p_sort,limit:params.p_limit,offset:params.p_offset});
          Object.assign(entry,{value,freshUntil:now()+30_000,staleUntil:now()+30_000});
          return value;
        }
        if (entry.value && entry.staleUntil > now()) return entry.value;
        throw error;
      } finally {
        delete entry.pending;
        if (!entry.value) cache.delete(cacheKey);
      }
    })();
    entry.pending = pending;
    cache.delete(cacheKey);
    cache.set(cacheKey, entry);
    if (cache.size > maxEntries) cache.delete(cache.keys().next().value);
    return pending;
  };
}

const loadPublicPage = createPublicPageLoader();
export function loadPublicCatalogFacets(options = {}) {
  return loadPublicPage('catalog_facets', {}, options);
}
export function loadPublicCatalogPage(query, options = {}) {
  return loadPublicPage('catalog_list', {
    p_search: query.search || null,
    p_category: query.category || null,
    p_brands: query.brands?.length ? query.brands : null,
    p_sort: query.sort || 'popular',
    p_limit: query.limit || 24,
    p_offset: query.offset || 0,
  }, options);
}

async function loadPublicProductFromSource(id, options = {}) {
  if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0) return null;
  // Both projections share one deadline. A missing fallback row does not prove
  // that the live product is missing (in particular for newer/Staging products).
  options = {...options, signal: options.signal || AbortSignal.timeout(3000)};
  const fallback = async error => {
    if (!canUsePublicSnapshot(error)) throw error;
    const saved = await loadCachedPublicProduct(id);
    if (!saved) throw error;
    return saved;
  };
  const light=PUBLIC_CATALOG_FIELDS.filter(key=>!['name_i18n','description','description_i18n'].includes(key)).join(',')+',seo_content_hash';
  const params = new URLSearchParams({ select: light, id: `eq.${Number(id)}`, limit: '1' });
  let rows;
  try{rows=await queryPublic(params.toString(), options);}catch(error){return fallback(error);}
  if(!rows[0])return null;
  if(rows[0].seo_content_hash){
    const saved=await cachedPublicContent(id).catch(()=>null);
    if(saved?.sourceHash===rows[0].seo_content_hash)return publicRowToProduct({...rows[0],...saved.content});
  }
  if(Object.hasOwn(rows[0],'description_i18n')||Object.hasOwn(rows[0],'description'))return publicRowToProduct(rows[0]);
  const full = new URLSearchParams({ select: PUBLIC_COLUMNS, id: `eq.${Number(id)}`, limit: '1' });
  try{rows=await queryPublic(full.toString(),options);}catch(error){return fallback(error);}
  return rows[0] ? publicRowToProduct(rows[0]) : null;
}

// A Vercel function instance can serve several requests before it is retired.
// Keep only the anonymous products_public projection here: prices, member data,
// referral cookies and attribution never enter this cache. Short freshness
// limits catalogue staleness; bounded stale data is served after a refresh
// fails. Await refreshes so a serverless response never strands background work.
export function createPublicProductLoader({
  now = Date.now,
  maxEntries = 512,
  freshMs = 15_000,
  staleMs = 30_000,
  load = loadPublicProductFromSource,
} = {}) {
  const caches = new WeakMap();

  function refresh(cache, key, id, options, entry) {
    const pending = Promise.resolve().then(() => load(id, options)).then(product => {
      if (!product) {
        cache.delete(key);
        return null;
      }
      if (product.publicOnly !== true) throw new Error('PUBLIC_PRODUCT_CACHE_REQUIRES_PUBLIC_PROJECTION');
      Object.assign(entry, { value: product, freshUntil: now() + freshMs, staleUntil: now() + freshMs + staleMs });
      return product;
    }).catch(error => {
      if (entry.value && entry.staleUntil > now()) return entry.value;
      cache.delete(key);
      throw error;
    }).finally(() => {
      delete entry.pending;
      if (!entry.value) cache.delete(key);
    });

    entry.pending = pending;
    cache.delete(key);
    cache.set(key, entry);
    if (cache.size > maxEntries) cache.delete(cache.keys().next().value);
    return pending;
  }

  return async function loadPublicProduct(id, options = {}) {
    const productId = Number(id);
    if (!Number.isSafeInteger(productId) || productId <= 0) return null;
    const { url, key: publicKey } = serverConfig(options.env);
    const fetchImpl = options.fetchImpl || fetch;
    let cache = caches.get(fetchImpl);
    if (!cache) {
      cache = new Map();
      caches.set(fetchImpl, cache);
    }
    const keyDigest = createHash('sha256').update(publicKey).digest('hex');
    const key = `${url}:${keyDigest}:${productId}`;
    let entry = cache.get(key);
    if (entry?.value && entry.freshUntil > now()) {
      cache.delete(key);
      cache.set(key, entry);
      return entry.value;
    }
    if (entry?.pending) return entry.pending;
    entry ||= {};
    return refresh(cache, key, productId, options, entry);
  };
}

export const loadPublicProduct = createPublicProductLoader();

export async function loadPublicProductsByIds(ids, options = {}) {
  const valid=[...new Set(ids.map(Number).filter(id=>Number.isSafeInteger(id)&&id>0))].slice(0,100);
  if(!valid.length)return [];
  const params=new URLSearchParams({select:PUBLIC_LIST_COLUMNS,id:`in.(${valid.join(',')})`,limit:'100'});
  try{
    const rows=await queryPublic(params.toString(),options);
    return rows.map(publicRowToProduct);
  }catch(error){
    if(!canUsePublicSnapshot(error))throw error;
    const snapshot=await publicCatalogSnapshot();
    const selected=new Set(valid);
    return snapshot.products.filter(product=>selected.has(product.id)).map(product=>({...publicCard(product),snapshotGeneratedAt:snapshot.generatedAt}));
  }
}

let indexableCache;
export async function listIndexableProducts(options={}) {
 const config=serverConfig(options.env);const key=config.url+config.key;
 if(indexableCache?.key===key&&indexableCache.expires>Date.now())return indexableCache.promise;
 const promise=fetchIndexableProducts(options).catch(async error=>{
  if(!canUsePublicSnapshot(error))throw error;
  const snapshot=options.seoManifest || await loadSeoManifest();
  const products=mergeSeoManifest(snapshot,[]);
  products.snapshotGeneratedAt=snapshot.generatedAt;
  return products;
 });indexableCache={key,promise,expires:Date.now()+300000};
 try{return await promise;}catch(error){if(indexableCache?.promise===promise)indexableCache=undefined;throw error;}
}
async function fetchIndexableProducts(options = {}) {
  const manifest=options.seoManifest || await loadSeoManifest();
  const changes = [];
  const pageSize = 1000;
  let cursor=0;
  for (;;) {
    const params = new URLSearchParams({
      select: 'id,status,seo_slug,seo_languages,changed_at,seo_readiness_version',
      changed_at: `gt.${manifest.generatedAt}`,
      id: `gt.${cursor}`,
      order: 'id.asc',
      limit: String(pageSize),
    });
    const rows = await queryPublic(params.toString(), options,'catalog_seo_public');
    let previous=cursor;
    if(rows.length>pageSize)throw new Error('Invalid SEO metadata page size');
    for(const row of rows){seoManifestRow(row);if(Number(row.id)<=previous)throw new Error('Invalid SEO metadata cursor');previous=Number(row.id);}
    changes.push(...rows);
    if (rows.length < pageSize) return mergeSeoManifest(manifest,changes);
    cursor=Number(rows.at(-1).id);
  }
}

// Match storefront visibility: inactive previews are already publicly browsable,
// but only approved active products are eligible for individual sitemap URLs.
const PUBLIC_LIST_COLUMNS = 'id,name,name_en,name_i18n,brand,category,subcategory,image,discount,tags,rating,reviews,supply_status,status,created_at,updated_at,seo_slug,name_en_status';
let catalogueCache;
export async function listPublicCatalogProducts(options = {}) {
  const config = serverConfig(options.env);
  const key = config.url + config.key;
  if (catalogueCache?.key === key && catalogueCache.expires > Date.now()) return catalogueCache.promise;
  const promise = (async () => {
    const all = [];
    for (let offset = 0; ; offset += 1000) {
      const params = new URLSearchParams({ select: PUBLIC_LIST_COLUMNS, order: 'id.asc', limit: '1000', offset: String(offset) });
      const rows = await queryPublic(params.toString(), options);
      all.push(...rows.map(publicRowToProduct));
      if (rows.length < 1000) return all;
    }
  })();
  catalogueCache = { key, promise, expires: Date.now() + 60_000 };
  try { return await promise; } catch (error) { if (catalogueCache?.promise === promise) catalogueCache = undefined; throw error; }
}

// Directory and guide pages need only facets, not every product's images and translated names.
let publicFacetCache;
export async function listPublicFacetProducts(options={}) {
 const config=serverConfig(options.env);const key=config.url+config.key;
 if(publicFacetCache?.key===key&&publicFacetCache.expires>Date.now())return publicFacetCache.promise;
 const promise=(async()=>{
  const all=[];
  for(let offset=0;;offset+=1000){const params=new URLSearchParams({select:'id,brand,category,tags,status',order:'id.asc',limit:'1000',offset:String(offset)});const rows=await queryPublic(params.toString(),options);all.push(...rows.map(publicRowToProduct));if(rows.length<1000)return all;}
 })();publicFacetCache={key,promise,expires:Date.now()+60000};
 try{return await promise;}catch(error){if(publicFacetCache?.promise===promise)publicFacetCache=undefined;throw error;}
}
