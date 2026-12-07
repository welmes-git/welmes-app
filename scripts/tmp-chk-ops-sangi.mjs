import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const a = await db.from('products_admin')
  .select('id,name,status,stock,sd_last_checked_at,set_options')
  .ilike('name', '%サンギ%').order('id');
console.log('サンギ products', a.data.length);
for (const p of a.data) {
  const n = Array.isArray(p.set_options) ? p.set_options.length : 0;
  const ch = await db.from('sd_product_changes').select('id', { count: 'exact', head: true }).eq('product_id', p.id);
  console.log(` id ${p.id} opts ${n} ${p.status} stock ${p.stock} checked ${String(p.sd_last_checked_at).slice(0,19)} changes ${ch.count} | ${String(p.name).slice(0, 44)}`);
}
process.exit(0);
