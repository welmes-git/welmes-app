import fs from 'node:fs/promises';import {queryDatabase} from './lib/supabase-management.mjs';
const directory='output/seo-global-2026-10-19';
const rows=await queryDatabase(`begin read only;set local statement_timeout='8s';select id,status,name_en,name_en_status,name_i18n_status,description_i18n_status,seo_slug,md5(jsonb_build_array(name,name_i18n,description,description_i18n,brand,category,jan)::text) as source_hash,md5((to_jsonb(p)-array['description_i18n','seo_slug','seo_locale_review','updated_at'])::text) as protected_hash,md5((coalesce(description_i18n,'{}'::jsonb)-'en')::text) as other_languages_hash from public.products p order by id;commit;`);
await fs.writeFile(directory+'/source-state.json',JSON.stringify(rows));
if(process.argv.includes('--baseline'))await fs.writeFile(directory+'/protected-before.json',JSON.stringify(rows.map(({id,protected_hash,other_languages_hash})=>({id,protected_hash,other_languages_hash}))));
console.log(JSON.stringify({rows:rows.length,active:rows.filter(p=>p.status==='active').length}));
