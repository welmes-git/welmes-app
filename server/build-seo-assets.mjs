import fs from 'node:fs/promises';import {gunzipSync,gzipSync} from 'node:zlib';import {pathToFileURL} from 'node:url';
import {validateSeoManifest} from './seo-manifest.mjs';import {seoSourceHash} from './seo-source-hash.mjs';
export async function exportSeoManifest(managementRows,generatedAt=new Date(Date.now()-1000).toISOString()){
 const output='server/data/product-seo-manifest.json.gz';let products=managementRows||[];
 if(!managementRows){
  const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY;
  try{
   if(!url||!key)throw Error('Public catalogue environment unavailable');let cursor=0;
   for(;;){
    const query=new URLSearchParams({select:'id,status,seo_slug,seo_languages,changed_at,seo_readiness_version',id:`gt.${cursor}`,order:'id.asc',limit:'1000'});
    const response=await fetch(`${url}/rest/v1/catalog_seo_public?${query}`,{headers:{apikey:key,authorization:`Bearer ${key}`},signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error(`Public SEO metadata HTTP ${response.status}`);
    const rows=await response.json();products.push(...rows);if(rows.length<1000)break;cursor=Number(rows.at(-1).id);
   }
  }catch(error){validateSeoManifest(JSON.parse(gunzipSync(await fs.readFile(output)).toString('utf8')));console.log(JSON.stringify({seoManifest:'preserved',reason:error.message}));return;}
 }
 const manifest=validateSeoManifest({version:2,generatedAt,products});const bytes=gzipSync(JSON.stringify(manifest),{level:9});
 await fs.writeFile(output+'.tmp',bytes);await fs.rename(output+'.tmp',output);console.log(JSON.stringify({seoManifest:'refreshed',products:products.length,compressedBytes:bytes.length,generatedAt}));
}
export async function exportSourceCache(){
 const snapshot=JSON.parse(gunzipSync(await fs.readFile('server/data/public-catalog-snapshot.json.gz')));const buckets=new Map();
 for(const p of snapshot.products){const row={id:Number(p.id),sourceHash:seoSourceHash(p),name:p.name??null,name_i18n:p.name_i18n??null,description:p.description??null,description_i18n:p.description_i18n??null,brand:p.brand??null,category:p.category??null,jan:p.jan??null};const bucket=Math.floor(row.id/100);if(!buckets.has(bucket))buckets.set(bucket,[]);buckets.get(bucket).push(row);}
 let bytes=0;for(const [bucket,rows] of buckets){const compressed=gzipSync(JSON.stringify(rows),{level:9});await fs.writeFile(`server/data/product-source-${bucket}.json.gz`,compressed);bytes+=compressed.length;}
 console.log(JSON.stringify({sourceCacheBuckets:buckets.size,compressedBytes:bytes}));
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){await exportSeoManifest();await exportSourceCache();}
