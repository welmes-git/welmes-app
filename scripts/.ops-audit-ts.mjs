import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const { data } = await db.from('products_admin').select('id,sd_last_checked_at').gte('id',4400).lte('id',4470).order('id');
const g={};
for(const r of data){ const k=r.sd_last_checked_at? r.sd_last_checked_at.slice(0,16):'NULL'; g[k]=(g[k]||[]).concat(r.id); }
for(const k of Object.keys(g).sort()) console.log(k, g[k].length, g[k].join(','));
process.exit(0);
