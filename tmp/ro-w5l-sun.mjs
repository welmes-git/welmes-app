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

const { count } = await db.from('sd_product_changes').select('id', { count: 'exact', head: true }).eq('change_type', 'price_up');
let all = [];
for (let from = 0; from < count; from += 1000) {
  const { data, error } = await db.from('sd_product_changes')
    .select('id,product_id,created_at,old_value,new_value')
    .eq('change_type', 'price_up').order('id', { ascending: true }).range(from, Math.min(from + 999, count - 1));
  if (error) throw new Error(error.message);
  all = all.concat(data);
}
const ids = [...new Set(all.map(r => r.product_id))];
let prods = [];
for (let i = 0; i < ids.length; i += 200) {
  const { data } = await db.from('products_admin').select('id,name,set_options').in('id', ids.slice(i, i + 200));
  prods = prods.concat(data);
}
const pmap = new Map(prods.map(p => [p.id, p]));

const per = new Map();
for (const r of all) {
  const p = pmap.get(r.product_id); if (!p) continue;
  const rate = (r.new_value.source / r.old_value.source - 1) * 100;
  if (!per.has(r.product_id)) per.set(r.product_id, { name: p.name, rates: [] });
  per.get(r.product_id).rates.push(rate);
}

// サンスター 상품 전수: 이름 / 최대 상승률
const sun = [...per.entries()].filter(([, v]) => (v.name || '').includes('サンスター'))
  .map(([id, v]) => ({ id, name: v.name, max: Math.max(...v.rates) }))
  .sort((a, b) => b.max - a.max);
console.log(`サンスター 상품 ${sun.length}건, >10% ${sun.filter(s => s.max > 10).length}건\n`);
for (const s of sun) {
  const mark = s.max > 10 ? '★' : ' ';
  console.log(`${mark} #${s.id} ${s.max.toFixed(2).padStart(6)}%  ${s.name.slice(0, 52)}`);
}
process.exit(0);
