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

let all = [];
for (let from = 0; from < 6000; from += 1000) {
  const { data, error } = await db.from('sd_product_changes')
    .select('product_id,created_at,change_type,old_value,new_value')
    .eq('change_type', 'price_up')
    .order('created_at', { ascending: true }).order('product_id', { ascending: true })
    .range(from, from + 999);
  if (error) throw new Error(error.message);
  if (!data.length) break;
  all = all.concat(data);
  if (data.length < 1000) break;
}
console.log('total price_up rows fetched', all.length);

const perProduct = new Map();
for (const r of all) {
  if (!perProduct.has(r.product_id)) perProduct.set(r.product_id, []);
  perProduct.get(r.product_id).push(r);
}
const dist = {};
for (const [, rows] of perProduct) {
  const days = new Set(rows.map(r => r.created_at.slice(0, 10)));
  dist[days.size] = (dist[days.size] || 0) + 1;
}
console.log('distinct-day distribution:', JSON.stringify(dist), 'products', perProduct.size);

// 여러 날 재인상된 상품의 단가 궤적 (대표 3건)
const repeats = [...perProduct.entries()]
  .map(([pid, rows]) => ({ pid, rows, days: new Set(rows.map(r => r.created_at.slice(0, 10))) }))
  .filter(x => x.days.size >= 2).sort((a,b)=>b.days.size-a.days.size).slice(0, 4);
for (const x of repeats) {
  console.log(`\n#${x.pid} days=${[...x.days].join(',')}`);
  for (const r of x.rows) {
    const rate = ((r.new_value.source - r.old_value.source) / r.old_value.source * 100).toFixed(2);
    console.log(`  ${r.created_at.slice(0,19)} ${r.new_value.option} ${r.old_value.source}->${r.new_value.source} +${rate}%`);
  }
}
process.exit(0);
