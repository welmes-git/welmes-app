import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';import {gunzipSync} from 'node:zlib';import {seoSourceHash} from './seo-source-hash.mjs';
const buckets=new Map();
const allowed=new Set(['id','sourceHash','name','name_i18n','description','description_i18n','brand','category','jan']);
export async function cachedPublicContent(id){
 const bucket=Math.floor(Number(id)/100);if(!Number.isSafeInteger(bucket)||bucket<0)return null;
 if(!buckets.has(bucket)){
  const promise=(async()=>{
   const candidates=[path.resolve(path.dirname(fileURLToPath(import.meta.url)),`data/product-source-${bucket}.json.gz`),path.resolve(process.cwd(),`server/data/product-source-${bucket}.json.gz`)];
   for(const file of candidates){
    let bytes;try{bytes=await fs.readFile(file);}catch(error){if(error.code==='ENOENT')continue;throw error;}
    const rows=JSON.parse(gunzipSync(bytes).toString('utf8'));const map=new Map();
    for(const row of rows){if(Object.keys(row).some(k=>!allowed.has(k))||Math.floor(Number(row.id)/100)!==bucket||row.sourceHash!==seoSourceHash(row))throw Error('Invalid public content cache');map.set(Number(row.id),row);}
    return map;
   }return new Map();
  })();buckets.set(bucket,promise);if(buckets.size>32)buckets.delete(buckets.keys().next().value);
 }
 const row=(await buckets.get(bucket)).get(Number(id));
 return row?{sourceHash:row.sourceHash,content:{name_i18n:row.name_i18n,description:row.description,description_i18n:row.description_i18n}}:null;
}
