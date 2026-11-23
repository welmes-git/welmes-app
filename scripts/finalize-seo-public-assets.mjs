import fs from 'node:fs/promises';import {gunzipSync,gzipSync} from 'node:zlib';
import {queryDatabase} from './lib/supabase-management.mjs';import {seoSourceHash} from './lib/seo-jsonb.mjs';
import {exportSeoManifest,exportSourceCache} from '../server/build-seo-assets.mjs';
const directory='output/seo-global-2026-10-19';
const old='server/data/public-catalog-snapshot.json.gz';
await fs.copyFile(old,directory+'/original-public-catalog-snapshot.json.gz',fs.constants.COPYFILE_EXCL).catch(error=>{if(error.code!=='EEXIST')throw error;});
const snapshot=JSON.parse(gunzipSync(await fs.readFile(directory+'/validated-catalog.json.gz')));
const states=new Map(JSON.parse(await fs.readFile(directory+'/source-state.json')).map(row=>[Number(row.id),row]));
const queryStartedAt=new Date(Date.now()-1000).toISOString();
const rows=await queryDatabase("begin read only;set local statement_timeout='5s';select id,status,seo_slug,seo_languages,changed_at,seo_readiness_version from public.catalog_seo_public order by id;commit;");
const metadata=new Map(rows.map(row=>[Number(row.id),row]));let matched=0;
for(const p of snapshot.products){
 const current=states.get(Number(p.id)),meta=metadata.get(Number(p.id));const same=current&&seoSourceHash(p)===current.source_hash;
 p.seo_readiness_version=2;p.seo_languages=same&&meta?meta.seo_languages:[];
 if(meta){p.status=meta.status==='deleted'?'inactive':meta.status;p.seo_slug=meta.seo_slug;}
 if(same){matched++;p.name_en=current.name_en;p.name_en_status=current.name_en_status;p.description_i18n_status=current.description_i18n_status;}
}
await fs.writeFile(old+'.tmp',gzipSync(JSON.stringify(snapshot),{level:9}));await fs.rename(old+'.tmp',old);
await exportSeoManifest(rows,queryStartedAt);await exportSourceCache();
const counts={};for(const row of rows)if(row.status==='active')for(const language of row.seo_languages)counts[language]=(counts[language]||0)+1;
await fs.writeFile(directory+'/publication-verified.json',JSON.stringify({checkedAt:new Date().toISOString(),sourceMatches:matched,products:snapshot.products.length,counts,snapshotSourceDate:snapshot.generatedAt,privateFieldsIncluded:false},null,2));
console.log(JSON.stringify({sourceMatches:matched,products:snapshot.products.length,counts}));
