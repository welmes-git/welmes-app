import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
const locales=new Set(['en','ja','ko','zh','zh-TW','vi','th','id','fil','es','fr','de','ru']);
const allowed=new Set(['id','status','seo_slug','seo_languages','changed_at','seo_readiness_version']);
export function seoManifestRow(row){
 if(!row||Object.keys(row).some(key=>!allowed.has(key))||!Number.isSafeInteger(Number(row.id))||Number(row.id)<=0||!['active','inactive','deleted'].includes(row.status)||row.seo_readiness_version!==2||!Array.isArray(row.seo_languages)||row.seo_languages.some(l=>!locales.has(l))||row.seo_slug!==null&&!/^[a-z0-9-]+$/.test(row.seo_slug)||!Number.isFinite(Date.parse(row.changed_at)))throw Error('Invalid public SEO metadata');
 return {id:Number(row.id),status:row.status,seoSlug:row.seo_slug||undefined,seoLanguages:row.seo_languages,seoReadinessVersion:2,updatedAt:row.changed_at};
}
export function validateSeoManifest(value){
 if(value?.version!==2||!Number.isFinite(Date.parse(value.generatedAt))||Date.parse(value.generatedAt)>Date.now()+60_000||!Array.isArray(value.products))throw Error('Invalid SEO manifest');
 const ids=new Set();for(const row of value.products){seoManifestRow(row);if(ids.has(Number(row.id)))throw Error('Duplicate SEO manifest ID');ids.add(Number(row.id));}
 return value;
}
let cache;
export async function loadSeoManifest(){
 cache??=(async()=>{
  const candidates=[path.resolve(path.dirname(fileURLToPath(import.meta.url)),'data/product-seo-manifest.json.gz'),path.resolve(process.cwd(),'server/data/product-seo-manifest.json.gz')];
  for(const file of candidates){try{return validateSeoManifest(JSON.parse(gunzipSync(await fs.readFile(file)).toString('utf8')));}catch(error){if(error.code!=='ENOENT')throw error;}}
  throw Error('Public SEO manifest unavailable');
 })();return cache;
}
export function mergeSeoManifest(manifest,changes){
 const records=new Map(manifest.products.map(row=>[Number(row.id),seoManifestRow(row)]));
 for(const row of changes)records.set(Number(row.id),seoManifestRow(row));
 return [...records.values()].filter(row=>row.status==='active'&&row.seoSlug&&row.seoLanguages.length);
}
