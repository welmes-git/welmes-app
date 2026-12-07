import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from '../scripts/lib/sd-core.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({
  email: process.env.WELMES_ADMIN_EMAIL,
  password: process.env.WELMES_ADMIN_PASSWORD,
});
if (auth.error) throw new Error('login failed');

const ids = [1046, 1050, 1069, 1045, 1068];
const { data, error } = await db.from('products_admin')
  .select('id,name,status,stock,wholesale_price,set_options,sd_product_id,sd_last_checked_at,updated_at')
  .in('id', ids);
if (error) throw new Error(error.message);
for (const r of data) {
  console.log(JSON.stringify({ id: r.id, sd: r.sd_product_id, name: r.name, status: r.status, stock: r.stock, wholesale: r.wholesale_price, checked: r.sd_last_checked_at, updated: r.updated_at }));
  const opts = typeof r.set_options === 'string' ? JSON.parse(r.set_options) : r.set_options;
  console.log('  set_options:', JSON.stringify(opts));
}
process.exit(0);
