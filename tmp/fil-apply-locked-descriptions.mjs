import fs from 'node:fs';
import { loadLocalEnv } from '../scripts/lib/product-name-providers.mjs';
import { buildTranslationSource, validateTranslations } from '../scripts/lib/product-description-i18n.mjs';
import { parseStoredDescription } from '../scripts/lib/sd-core.mjs';
const file=process.argv[2]; if(!file)throw new Error('translation JSON required');
const batch=JSON.parse(fs.readFileSync(file,'utf8')).descriptions;
const env=loadLocalEnv(); const{createClient}=await import('@supabase/supabase-js');const sb=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY);
const{error:authError}=await sb.auth.signInWithPassword({email:env.WELMES_ADMIN_EMAIL,password:env.WELMES_ADMIN_PASSWORD});if(authError)throw authError;
let updated=0;const errors=[];
for(const [id,langs] of Object.entries(batch)){
 const{data:p,error}=await sb.from('products_admin').select('id,description,description_i18n').eq('id',Number(id)).single();if(error)throw error;
 const src=buildTranslationSource(parseStoredDescription(p.description||''),['fil']);const{status,i18n,violations}=validateTranslations(src,langs);
 if(status!=='auto_approved'||!i18n.fil){errors.push({id,violations:violations.fil});continue;}
 const existing=p.description_i18n||{};const{error:writeError}=await sb.from('products_admin').update({description_i18n:{...existing,fil:i18n.fil}}).eq('id',Number(id));
 if(writeError)errors.push({id,error:writeError.message});else updated++;
}
console.log(JSON.stringify({input:Object.keys(batch).length,updated,errors},null,2));if(errors.length)process.exitCode=1;
