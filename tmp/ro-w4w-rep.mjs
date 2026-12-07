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

// 1) 상품별 price_up 행 수 분포 (재인상 반복 여부)
const { data: all } = await db.from('sd_product_changes')
  .select('product_id,created_at,change_type,old_value,new_value')
  .eq('change_type', 'price_up').order('created_at', { ascending: true }).limit(5000);
console.log('total price_up rows', all.length);

const perProduct = new Map();
for (const r of all) {
  if (!perProduct.has(r.product_id)) perProduct.set(r.product_id, []);
  perProduct.get(r.product_id).push(r);
}
const dist = {};
for (const [pid, rows] of perProduct) {
  const days = new Set(rows.map(r => r.created_at.slice(0, 10)));
  dist[days.size] = (dist[days.size] || 0) + 1;
}
console.log('distinct-day-count distribution (products):', JSON.stringify(dist));

// 2) 3일 이상에 걸쳐 재인상된 상품 예시
const repeats = [...perProduct.entries()]
  .map(([pid, rows]) => ({ pid, rows, days: new Set(rows.map(r => r.created_at.slice(0, 10))) }))
  .filter(x => x.days.size >= 2).slice(0, 6);
for (const x of repeats) {
  console.log(`\n#${x.pid} days=${[...x.days].join(',')}`);
  for (const r of x.rows) {
    const rate = ((r.new_value.source - r.old_value.source) / r.old_value.source * 100).toFixed(2);
    console.log(`  ${r.created_at} ${r.new_value.option} ${r.old_value.source}->${r.new_value.source} ${rate}%`);
  }
}
process.exit(0);
