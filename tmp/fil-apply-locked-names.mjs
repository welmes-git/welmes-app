import fs from 'node:fs';
import { loadLocalEnv } from '../scripts/lib/product-name-providers.mjs';
import { checkNameGuards } from '../scripts/lib/product-name-i18n.mjs';
const batch=JSON.parse(fs.readFileSync('scripts/.i18n-extra/fil-names-locked-5975-5996.json','utf8'));
const env=loadLocalEnv(); const {createClient}=await import('@supabase/supabase-js');
const sb=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY);
const {error:authError}=await sb.auth.signInWithPassword({email:env.WELMES_ADMIN_EMAIL,password:env.WELMES_ADMIN_PASSWORD}); if(authError)throw authError;
let updated=0; const errors=[];
for(const [id,value] of Object.entries(batch)){
 const {data:p,error}=await sb.from('products_admin').select('id,name,name_i18n').eq('id',Number(id)).single(); if(error)throw error;
 const tr=value.fil; const violations=checkNameGuards(p.name,tr,'fil'); if(violations.length){errors.push({id,violations});continue;}
 const next={...(p.name_i18n||{}),fil:tr};
 const {error:writeError}=await sb.from('products_admin').update({name_i18n:next}).eq('id',Number(id));
 if(writeError)errors.push({id,error:writeError.message}); else updated++;
}
console.log(JSON.stringify({input:Object.keys(batch).length,updated,errors})); if(errors.length)process.exitCode=1;
