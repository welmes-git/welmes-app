import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const { data } = await db.from('products_admin').select('id,name,set_options,status,stock').gte('id',4463).lte('id',4507).order('id');
for(const r of data) console.log(r.id, (r.set_options||[]).length, r.status, r.stock, (r.name||'').slice(0,50));
// outflow sold_out detail 11-27 17:03-18:16
const { data: so } = await db.from('sd_product_changes').select('id,product_id,change_type,created_at').eq('change_type','sold_out')
  .gte('created_at','2026-11-27T17:03:23.985Z').lt('created_at','2026-11-27T18:16:00.000Z').order('created_at');
console.log('EXIT_SOLDOUT', JSON.stringify(so));
// 4450 set_options compare hint
const { data: s4450 } = await db.from('products_admin').select('id,name,set_options,wholesale_price,stock,status').eq('id',4450).maybeSingle();
console.log('4450', JSON.stringify(s4450));
process.exit(0);
