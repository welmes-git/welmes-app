import fs from 'node:fs/promises';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {queryDatabase} from './lib/supabase-management.mjs';
import {PUBLIC_CATALOG_FIELDS,validatePublicCatalogSnapshot} from '../server/catalog.mjs';

// Explicit anonymous projection only. This performs SELECT queries; it never
// changes product status, approvals, inventory, prices or project settings.
const destination=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../server/data/public-catalog-snapshot.json.gz');
const products=[];
const pageSize=500;
for(let offset=0;;offset+=pageSize){
  const rows=await queryDatabase(`select ${PUBLIC_CATALOG_FIELDS.join(',')} from public.products_public order by id limit ${pageSize} offset ${offset}`);
  products.push(...rows);
  if(rows.length<pageSize)break;
}
const snapshot=validatePublicCatalogSnapshot({schemaVersion:1,generatedAt:new Date().toISOString(),products});
const json=JSON.stringify(snapshot);
const compressed=gzipSync(json,{level:9});
await fs.mkdir(path.dirname(destination),{recursive:true});
await fs.writeFile(destination+'.tmp',compressed);
await fs.rename(destination+'.tmp',destination);
console.log(JSON.stringify({products:products.length,active:products.filter(row=>row.status==='active').length,approvedActive:products.filter(row=>row.status==='active'&&['auto_approved','human_approved'].includes(row.name_en_status)&&row.seo_slug).length,generatedAt:snapshot.generatedAt,jsonBytes:Buffer.byteLength(json),compressedBytes:compressed.length,destination}));
