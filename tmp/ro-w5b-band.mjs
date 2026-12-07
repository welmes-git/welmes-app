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
  const { data } = await db.from('products_admin').select('id,created_at,set_options,sd_product_id').in('id', ids.slice(i, i + 200));
  prods = prods.concat(data);
}
const pmap = new Map(prods.map(p => [p.id, p]));

const rows = [];
for (const r of all) {
  const p = pmap.get(r.product_id); if (!p) continue;
  const opts = typeof p.set_options === 'string' ? JSON.parse(p.set_options) : p.set_options;
  const o = (opts || []).find(x => x.id === r.new_value?.option);
  rows.push({
    pid: r.product_id, sd: String(p.sd_product_id), prefix: String(p.sd_product_id).slice(0, 3),
    created: p.created_at.slice(0, 10), units: o?.unitsPerSet || 1,
    rate: (r.new_value.source / r.old_value.source - 1) * 100, at: r.created_at,
  });
}

// SD 상품번호 대역별 상승률
const groups = new Map();
for (const r of rows) {
  const k = r.prefix;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(r);
}
console.log('prefix | rows | products | min% | max% | >10%');
for (const [k, rs] of [...groups.entries()].sort()) {
  const rates = rs.map(r => r.rate);
  console.log(`${k}     | ${String(rs.length).padStart(4)} | ${String(new Set(rs.map(r=>r.pid)).size).padStart(3)} | ${Math.min(...rates).toFixed(2).padStart(6)} | ${Math.max(...rates).toFixed(2).padStart(6)} | ${rs.filter(r=>r.rate>10).length}`);
}

// 517 대역 내부에서 상승률 분포 — 등록일이 같다면 '미조회 기간 누적'이 아니라 '품목별 인상'
const sub = rows.filter(r => r.prefix === '517');
console.log('\n517 band rows', sub.length, 'products', new Set(sub.map(r=>r.pid)).size);
const b2 = { '<=6':0, '6-10':0, '>10':0 };
for (const r of sub) r.rate <= 6 ? b2['<=6']++ : r.rate <= 10 ? b2['6-10']++ : b2['>10']++;
console.log('517 band buckets', JSON.stringify(b2));

// 517 대역에서 10% 초과 상품 vs 6% 이하 상품의 SD 번호
const hi = [...new Set(sub.filter(r=>r.rate>10).map(r=>r.sd))].sort();
const lo = [...new Set(sub.filter(r=>r.rate<=6).map(r=>r.sd))].sort();
console.log('\n517 >10% sd ids:', hi.join(' '));
console.log('517 <=6% sd ids (first 25):', lo.slice(0,25).join(' '));
process.exit(0);
