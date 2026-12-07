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

// 상품별 시계열 → 각 변동의 직전 관측 간격 계산
const series = new Map();
for (const r of all) {
  if (!series.has(r.product_id)) series.set(r.product_id, []);
  series.get(r.product_id).push(r);
}
const ids = [...series.keys()];
let prods = [];
for (let i = 0; i < ids.length; i += 200) {
  const { data } = await db.from('products_admin').select('id,created_at,set_options').in('id', ids.slice(i, i + 200));
  prods = prods.concat(data);
}
const pmap = new Map(prods.map(p => [p.id, p]));

const points = [];
for (const [pid, rows] of series) {
  rows.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const p = pmap.get(pid);
  const opts = p ? (typeof p.set_options === 'string' ? JSON.parse(p.set_options) : p.set_options) : [];
  let prevAt = p ? new Date(p.created_at) : null;
  for (const r of rows) {
    const at = new Date(r.created_at);
    const gapDays = prevAt ? (at - prevAt) / 86400000 : null;
    const o = (opts || []).find(x => x.id === r.new_value?.option);
    const rate = (r.new_value.source / r.old_value.source - 1) * 100;
    points.push({ pid, opt: r.new_value?.option, units: o?.unitsPerSet || 1, rate, gapDays, at });
    prevAt = at;
  }
}

const valid = points.filter(p => p.gapDays !== null && Number.isFinite(p.rate));
console.log('change rows with computable gap:', valid.length);

// 간격 구간별 평균 상승률
const buckets = [[0, 2], [2, 5], [5, 15], [15, 40], [40, 80], [80, 999]];
console.log('\ngap(days)   rows   mean%   median%   max%');
for (const [lo, hi] of buckets) {
  const g = valid.filter(p => p.gapDays >= lo && p.gapDays < hi);
  if (!g.length) { console.log(`${lo}-${hi}\t0`); continue; }
  const rates = g.map(p => p.rate).sort((a, b) => a - b);
  const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
  console.log(`${lo}-${hi}\t${String(g.length).padStart(5)}\t${mean.toFixed(2).padStart(6)}\t${rates[Math.floor(rates.length/2)].toFixed(2).padStart(7)}\t${Math.max(...rates).toFixed(2).padStart(6)}`);
}

// 상관계수
const xs = valid.map(p => p.gapDays), ys = valid.map(p => p.rate);
const n = xs.length;
const mx = xs.reduce((a,b)=>a+b,0)/n, my = ys.reduce((a,b)=>a+b,0)/n;
const cov = xs.reduce((s,x,i)=>s+(x-mx)*(ys[i]-my),0)/n;
const sx = Math.sqrt(xs.reduce((s,x)=>s+(x-mx)**2,0)/n), sy = Math.sqrt(ys.reduce((s,y)=>s+(y-my)**2,0)/n);
console.log('\ncorrelation(gap, rate) =', (cov/(sx*sy)).toFixed(3), '| n =', n);
process.exit(0);
