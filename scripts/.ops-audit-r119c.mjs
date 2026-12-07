import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const { data } = await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at,set_options').gte('id',4885).lte('id',4904).order('id');
for(const r of data||[]){ console.log(r.id,'status',r.status,'stock',r.stock,'sd',r.sd_product_id,'checked',r.sd_last_checked_at,'opts',(r.set_options||[]).length,(r.name||'').slice(0,50)); }
const nb=data.filter(r=>r.id>=4904&&r.id<=4944);
console.log('NEXT 4904-4944 count',nb.length,'optSum',nb.reduce((s,r)=>s+(r.set_options||[]).length,0),'checkedNonNull',nb.filter(r=>r.sd_last_checked_at).map(r=>r.id).join(','));
process.exit(0);
