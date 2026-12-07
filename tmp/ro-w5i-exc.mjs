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

// 11-24 / 11-25 각 날짜에서 '동일 상품의 옵션들이 같은 배율'인지 + 배율 분포
const dayRates = new Map();
for (const r of all) {
  const d = r.created_at.slice(0, 10);
  const ratio = r.new_value.source / r.old_value.source;
  if (!dayRates.has(d)) dayRates.set(d, []);
  dayRates.get(d).push({ pid: r.product_id, opt: r.new_value.option, ratio, old: r.old_value.source });
}

for (const [d, rs] of [...dayRates.entries()].sort()) {
  const big = rs.filter(r => r.old >= 300);
  if (big.length < 20) continue;
  // 1.0537 대비 1%p 이상 벗어난 행
  const off = big.filter(r => Math.abs(r.ratio / 1.0537 - 1) > 0.01);
  console.log(`\n=== ${d}: big rows ${big.length}, 1.0537에서 1%p 이상 벗어난 행 ${off.length} ===`);
  const offProducts = new Map();
  for (const o of off) {
    if (!offProducts.has(o.pid)) offProducts.set(o.pid, []);
    offProducts.get(o.pid).push(o);
  }
  for (const [pid, os] of offProducts) {
    console.log(`  #${pid}: ` + os.map(o => `${o.opt} x${o.ratio.toFixed(4)}`).join(', '));
  }
}
process.exit(0);
