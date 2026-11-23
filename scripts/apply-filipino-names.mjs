#!/usr/bin/env node
// Apply directly translated Filipino product names without changing other locales.
// Usage: node scripts/apply-filipino-names.mjs <batch.json> [--dry-run]
import fs from 'node:fs';
import { loadLocalEnv } from './lib/product-name-providers.mjs';
import { checkNameGuards } from './lib/product-name-i18n.mjs';
const file=process.argv[2];
if(!file||!fs.existsSync(file))throw new Error('Usage: node scripts/apply-filipino-names.mjs <batch.json> [--dry-run]');
const batch=JSON.parse(fs.readFileSync(file,'utf8'));
const ids=Object.keys(batch).map(Number).filter(id=>Number.isSafeInteger(id)&&id>0);
const env=loadLocalEnv();const{createClient}=await import('@supabase/supabase-js');const sb=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY);
const{error:authError}=await sb.auth.signInWithPassword({email:env.WELMES_ADMIN_EMAIL,password:env.WELMES_ADMIN_PASSWORD});if(authError)throw new Error(`admin login failed: ${authError.message}`);
const summary={input:ids.length,updated:0,skipped:0,failed:0,dryRun:process.argv.includes('--dry-run')};
for(let i=0;i<ids.length;i+=100){const part=ids.slice(i,i+100);const{data,error}=await sb.from('products_admin').select('id,name,name_i18n,name_i18n_manual_locked').in('id',part);if(error)throw error;
 for(const p of data||[]){const tr=String(batch[p.id]?.fil||'').trim();const violations=checkNameGuards(String(p.name||'').trim(),tr,'fil');if(p.name_i18n_manual_locked||p.name_i18n?.fil||!tr||violations.length){summary.skipped++;console.log(JSON.stringify({id:p.id,skip:p.name_i18n_manual_locked?'locked':p.name_i18n?.fil?'already_translated':!tr?'empty':violations}));continue;}
  if(summary.dryRun){summary.updated++;continue;}
  const{error:writeError}=await sb.from('products_admin').update({name_i18n:{...(p.name_i18n||{}),fil:tr}}).eq('id',p.id).eq('name_i18n_manual_locked',false);
  if(writeError){summary.failed++;console.log(JSON.stringify({id:p.id,error:writeError.message}));}else summary.updated++;
 }
}
summary.skipped+=ids.length-(summary.updated+summary.skipped+summary.failed);
console.log(JSON.stringify(summary));if(summary.failed)process.exitCode=1;
