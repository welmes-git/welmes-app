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

const from = '2026-11-25T03:10:00Z', to = '2026-11-25T03:14:00Z';
const { data, error } = await db.from('sd_product_changes')
  .select('product_id,change_type,created_at,old_value,new_value')
  .gte('created_at', from).lte('created_at', to).eq('change_type', 'price_up')
  .order('created_at', { ascending: true }).limit(300);
if (error) throw new Error(error.message);

const ids = [...new Set(data.map(r => r.product_id))];
const { data: prods } = await db.from('products_admin')
  .select('id,name,set_options').in('id', ids);
const pmap = new Map(prods.map(p => [p.id, p]));

const byProduct = new Map();
for (const r of data) {
  const p = pmap.get(r.product_id);
  const opts = typeof p?.set_options === 'string' ? JSON.parse(p.set_options) : (p?.set_options || []);
  const o = opts.find(x => x.id === r.new_value?.option);
  const units = o?.unitsPerSet || 1;
  const oldS = r.old_value?.source, newS = r.new_value?.source;
  const rate = ((newS - oldS) / oldS) * 100;
  const key = r.product_id;
  if (!byProduct.has(key)) byProduct.set(key, { id: key, name: p?.name || '', rows: [] });
  byProduct.get(key).rows.push({
    opt: r.new_value.option, units,
    oldUnit: +(oldS / units).toFixed(2), newUnit: +(newS / units).toFixed(2),
    rate: +rate.toFixed(2),
  });
}

const out = [...byProduct.values()].map(p => {
  const rates = p.rows.map(r => r.rate);
  return { id: p.id, name: p.name.slice(0, 30), n: p.rows.length,
    min: Math.min(...rates), max: Math.max(...rates), rows: p.rows };
}).sort((a, b) => b.max - a.max);

for (const p of out) {
  console.log(`#${p.id} ${p.name}  [${p.min}%..${p.max}%]`);
  for (const r of p.rows) console.log(`    ${r.opt} ${r.units}pt  ¥${r.oldUnit}/unit -> ¥${r.newUnit}/unit  ${r.rate > 0 ? '+' : ''}${r.rate}%`);
}
console.log('\n=== rate buckets ===');
const all = out.flatMap(p => p.rows.map(r => r.rate));
const buckets = { '<=6': 0, '6-10': 0, '10-20': 0, '>=20': 0 };
for (const r of all) { if (r <= 6) buckets['<=6']++; else if (r <= 10) buckets['6-10']++; else if (r < 20) buckets['10-20']++; else buckets['>=20']++; }
console.log(JSON.stringify(buckets), 'rows', all.length, 'products', out.length);
process.exit(0);
