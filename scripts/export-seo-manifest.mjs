import {exportSeoManifest,exportSourceCache} from '../server/build-seo-assets.mjs';
if(process.argv.includes('--management')){const {queryDatabase}=await import('./lib/supabase-management.mjs');const startedAt=new Date(Date.now()-1000).toISOString();const rows=await queryDatabase("begin read only;set local statement_timeout='3s';select id,status,seo_slug,seo_languages,changed_at,seo_readiness_version from public.catalog_seo_public order by id;commit;");await exportSeoManifest(rows,startedAt);}else await exportSeoManifest();
if(process.argv.includes('--sources'))await exportSourceCache();
