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
  const { data } = await db.from('products_admin').select('id,name,set_options,sd_product_id,created_at').in('id', ids.slice(i, i + 200));
  prods = prods.concat(data);
}
const pmap = new Map(prods.map(p => [p.id, p]));

// 상품별 최대 상승률
const perProduct = new Map();
for (const r of all) {
  const p = pmap.get(r.product_id); if (!p) continue;
  const opts = typeof p.set_options === 'string' ? JSON.parse(p.set_options) : p.set_options;
  const o = (opts || []).find(x => x.id === r.new_value?.option);
  const rate = (r.new_value.source / r.old_value.source - 1) * 100;
  if (!perProduct.has(r.product_id)) perProduct.set(r.product_id, { name: p.name, sd: p.sd_product_id, rates: [], at: r.created_at });
  perProduct.get(r.product_id).rates.push(rate);
}

const list = [...perProduct.entries()].map(([id, v]) => ({
  id, name: v.name, sd: v.sd, at: v.at, max: Math.max(...v.rates), min: Math.min(...v.rates),
}));

// 브랜드 접두 추출
const brandOf = (n) => (n.match(/^【([^】]+)】/) || [])[1] || (n.split(/[\s　]/)[0] || '?');
const byBrand = new Map();
for (const p of list) {
  const b = brandOf(p.name || '');
  if (!byBrand.has(b)) byBrand.set(b, []);
  byBrand.get(b).push(p);
}
console.log('brand | products | min% | median% | max% | >10% count');
for (const [b, ps] of [...byBrand.entries()].sort((a,b)=>b[1].length-a[1].length)) {
  if (ps.length < 3) continue;
  const mx = ps.map(p=>p.max).sort((a,b)=>a-b);
  console.log(`${b.padEnd(16)} | ${String(ps.length).padStart(3)} | ${Math.min(...mx).toFixed(2).padStart(6)} | ${mx[Math.floor(mx.length/2)].toFixed(2).padStart(6)} | ${Math.max(...mx).toFixed(2).padStart(6)} | ${ps.filter(p=>p.max>10).length}`);
}

console.log('\n--- サンスター 전체 ---');
for (const p of (byBrand.get('サンスター')||[]).sort((a,b)=>b.max-a.max)) {
  console.log(`#${p.id} sd=${p.sd} ${p.min.toFixed(2)}~${p.max.toFixed(2)}%  ${p.name?.slice(0,46)}`);
}
console.log('\n--- マンダム 전체 ---');
for (const p of (byBrand.get('マンダム')||[]).sort((a,b)=>b.max-a.max)) {
  console.log(`#${p.id} sd=${p.sd} ${p.min.toFixed(2)}~${p.max.toFixed(2)}%  ${p.name?.slice(0,46)}`);
}
process.exit(0);
