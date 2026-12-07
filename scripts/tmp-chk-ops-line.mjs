import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

// find all アパガード / アパキッズ products
const a = await db.from('products_admin')
  .select('id,name,status,stock,sd_last_checked_at,set_options')
  .ilike('name', '%アパキッズ%').order('id');
console.log('アパキッズ products', a.data.length);
for (const p of a.data) {
  const n = Array.isArray(p.set_options) ? p.set_options.length : 0;
  const ch = await db.from('sd_product_changes').select('id', { count: 'exact', head: true }).eq('product_id', p.id);
  console.log(` id ${p.id} opts ${n} ${p.status} stock ${p.stock} checked ${p.sd_last_checked_at} changes ${ch.count} | ${String(p.name).slice(0, 46)}`);
}
// 2302 history
const b = await db.from('sd_product_changes').select('change_type,created_at,old_value,new_value').eq('product_id', 2302).order('created_at');
console.log('2302 changes', b.data.length, JSON.stringify(b.data.slice(-3)));
// 2396 history
const c = await db.from('sd_product_changes').select('change_type,created_at').eq('product_id', 2396).order('created_at');
console.log('2396 changes', c.data.length);
// 2350/2385 など soldout products: recent changes
for (const id of [2350, 2385, 2393, 2401, 2410]) {
  const p = await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at').eq('id', id).single();
  const n = Array.isArray(p.data.set_options) ? p.data.set_options.length : 0;
  const ch = await db.from('sd_product_changes').select('id', { count: 'exact', head: true }).eq('product_id', id);
  console.log(`SO ${id} opts ${n} ${p.data.status} stock ${p.data.stock} changes ${ch.count} | ${String(p.data.name).slice(0, 44)}`);
}
process.exit(0);
