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

// 전체 price_up 이력 페이지네이션 수집
let all = [];
for (let from = 0; from < 8000; from += 1000) {
  const { data, error } = await db.from('sd_product_changes')
    .select('product_id,created_at,change_type,old_value,new_value')
    .eq('change_type', 'price_up')
    .order('created_at', { ascending: true }).order('id', { ascending: true })
    .range(from, from + 999);
  if (error) throw new Error(error.message);
  if (!data.length) break;
  all = all.concat(data);
  if (data.length < 1000) break;
}
console.log('price_up rows', all.length);

const ids = [...new Set(all.map(r => r.product_id))];
let prods = [];
for (let i = 0; i < ids.length; i += 200) {
  const { data } = await db.from('products_admin')
    .select('id,created_at,set_options,sd_product_id').in('id', ids.slice(i, i + 200));
  prods = prods.concat(data);
}
const pmap = new Map(prods.map(p => [p.id, p]));

// 상품별 대표 상승률(S1 = 1점 옵션 우선)
const rates = [];
for (const r of all) {
  const p = pmap.get(r.product_id);
  if (!p) continue;
  const opts = typeof p.set_options === 'string' ? JSON.parse(p.set_options) : p.set_options;
  const o = (opts || []).find(x => x.id === r.new_value?.option);
  const units = o?.unitsPerSet || 1;
  const rate = (r.new_value.source / r.old_value.source - 1) * 100;
  rates.push({ pid: r.product_id, opt: r.new_value.option, units, rate, created: p.created_at, sd: p.sd_product_id });
}
rates.sort((a,b)=>b.rate-a.rate);
console.log('rows', rates.length, 'products', new Set(rates.map(r=>r.pid)).size);

const bucket = { '<=6':0, '6-10':0, '10-15':0, '15-20':0, '20-25':0, '>=25':0 };
for (const r of rates) {
  if (r.rate <= 6) bucket['<=6']++; else if (r.rate <= 10) bucket['6-10']++;
  else if (r.rate <= 15) bucket['10-15']++; else if (r.rate <= 20) bucket['15-20']++;
  else if (r.rate <= 25) bucket['20-25']++; else bucket['>=25']++;
}
console.log('rate buckets', JSON.stringify(bucket));

// 6% 초과 행 전수
console.log('\n--- rows >6% ---');
for (const r of rates.filter(x=>x.rate>6)) {
  const p = pmap.get(r.pid);
  console.log(`#${r.pid} sd=${r.sd} opt=${r.opt} ${r.units}pt +${r.rate.toFixed(2)}% created=${r.created?.slice(0,10)}`);
}
process.exit(0);
