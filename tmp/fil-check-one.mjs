import {loadLocalEnv} from '../scripts/lib/product-name-providers.mjs';
import {parseStoredDescription} from '../scripts/lib/sd-core.mjs';
import {buildTranslationSource,validateTranslations} from '../scripts/lib/product-description-i18n.mjs';
const e=loadLocalEnv(); const {createClient}=await import('@supabase/supabase-js'); const s=createClient(e.VITE_SUPABASE_URL,e.VITE_SUPABASE_ANON_KEY); const {error:a}=await s.auth.signInWithPassword({email:e.WELMES_ADMIN_EMAIL,password:e.WELMES_ADMIN_PASSWORD}); if(a) throw a;
const {data,error}=await s.from('products_admin').select('id,name,description,description_i18n').eq('id',1161).single(); if(error) throw error; const source=parseStoredDescription(data.description||''); console.log(JSON.stringify({name:data.name,source,fil:data.description_i18n?.fil,validation:validateTranslations(buildTranslationSource(source,['fil']),{fil:data.description_i18n?.fil})},null,2));
