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

// id 기준으로 안정 정렬 (유일 키)
let all = [];
let lastId = -1;
for (;;) {
  const { data, error } = await db.from('sd_product_changes')
    .select('id,product_id,created_at,change_type,old_value,new_value')
    .eq('change_type', 'price_up')
    .gt('id', lastId).order('id', { ascending: true }).limit(1000);
  if (error) throw new Error(error.message);
  if (!data.length) break;
  all = all.concat(data);
  lastId = data[data.length - 1].id;
  if (data.length < 1000) break;
}
const uniq = new Map(all.map(r => [r.id, r]));
all = [...uniq.values()];
console.log('price_up rows (dedup by id)', all.length);
console.log('id range', all[0]?.id, '->', all[all.length-1]?.id);

const ids = [...new Set(all.map(r => r.product_id))];
let prods = [];
for (let i = 0; i < ids.length; i += 200) {
  const { data } = await db.from('products_admin')
    .select('id,created_at,set_options,sd_product_id').in('id', ids.slice(i, i + 200));
  prods = prods.concat(data);
}
const pmap = new Map(prods.map(p => [p.id, p]));

const rates = [];
for (const r of all) {
  const p = pmap.get(r.product_id);
  if (!p) { rates.push({ pid: r.product_id, opt: null, units: null, rate: null, missing: true }); continue; }
  const opts = typeof p.set_options === 'string' ? JSON.parse(p.set_options) : p.set_options;
  const o = (opts || []).find(x => x.id === r.new_value?.option);
  const units = o?.unitsPerSet || 1;
  const rate = (r.new_value.source / r.old_value.source - 1) * 100;
  rates.push({ pid: r.product_id, opt: r.new_value.option, units, rate, created: p.created_at, sd: p.sd_product_id, at: r.created_at });
}
const ok = rates.filter(r => r.rate !== null && Number.isFinite(r.rate));
console.log('products', new Set(ok.map(r=>r.pid)).size, 'rows', ok.length);

const bucket = { '<=6':0, '6-10':0, '10-15':0, '15-20':0, '20-25':0, '25-50':0, '>=50':0 };
for (const r of ok) {
  if (r.rate <= 6) bucket['<=6']++; else if (r.rate <= 10) bucket['6-10']++;
  else if (r.rate <= 15) bucket['10-15']++; else if (r.rate <= 20) bucket['15-20']++;
  else if (r.rate <= 25) bucket['20-25']++; else if (r.rate <= 50) bucket['25-50']++; else bucket['>=50']++;
}
console.log('buckets', JSON.stringify(bucket));

console.log('\n--- all rows >10% ---');
for (const r of ok.filter(x=>x.rate>10).sort((a,b)=>b.rate-a.rate)) {
  console.log(`#${r.pid} sd=${r.sd} ${r.opt} ${r.units}pt +${r.rate.toFixed(2)}% @${r.at.slice(0,19)}`);
}
process.exit(0);
