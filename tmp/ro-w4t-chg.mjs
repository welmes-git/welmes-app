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

// 12:10 실행 창 (03:10:04Z ~ 03:13:35Z)
const from = '2026-11-25T03:10:00Z';
const to = '2026-11-25T03:14:00Z';
const { data, error } = await db.from('sd_product_changes')
  .select('product_id,change_type,created_at,old_value,new_value')
  .gte('created_at', from).lte('created_at', to)
  .order('created_at', { ascending: true }).limit(200);
if (error) throw new Error(error.message);

const ids = [...new Set(data.map(r => r.product_id))];
const { data: prods, error: pe } = await db.from('products_admin')
  .select('id,name,set_options,sd_product_id').in('id', ids);
if (pe) throw new Error(pe.message);
const pmap = new Map(prods.map(p => [p.id, p]));

const rows = [];
for (const r of data) {
  const p = pmap.get(r.product_id);
  const opts = typeof p?.set_options === 'string' ? JSON.parse(p.set_options) : (p?.set_options || []);
  let opt = r.new_value;
  try { const j = typeof r.new_value === 'string' ? JSON.parse(r.new_value) : r.new_value; if (j && typeof j === 'object') opt = j; } catch {}
  rows.push({ id: r.product_id, name: p?.name?.slice(0, 34), type: r.change_type, at: r.created_at, old: r.old_value, new: r.new_value });
}
for (const r of rows) console.log(JSON.stringify(r));
console.log('--- count', rows.length, 'products', ids.length);
process.exit(0);
