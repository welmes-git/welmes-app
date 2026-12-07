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

// created_at + product_id + option 조합으로 중복 제거 (id 는 UUID 이며 옵션별로 각각 존재)
let all = [];
let cursor = '1970-01-01T00:00:00Z';
for (let i = 0; i < 40; i++) {
  const { data, error } = await db.from('sd_product_changes')
    .select('product_id,created_at,change_type,old_value,new_value')
    .eq('change_type', 'price_up')
    .gt('created_at', cursor)
    .order('created_at', { ascending: true }).limit(1000);
  if (error) throw new Error(error.message);
  if (!data.length) break;
  all = all.concat(data);
  const next = data[data.length - 1].created_at;
  if (next === cursor) break;
  cursor = next;
  if (data.length < 1000) break;
}
const seen = new Set();
all = all.filter(r => {
  const k = `${r.product_id}|${r.created_at}|${r.new_value?.option}`;
  if (seen.has(k)) return false;
  seen.add(k); return true;
});
console.log('unique price_up rows', all.length, '| span', all[0]?.created_at?.slice(0,19), '->', all[all.length-1]?.created_at?.slice(0,19));

const ids = [...new Set(all.map(r => r.product_id))];
let prods = [];
for (let i = 0; i < ids.length; i += 200) {
  const { data } = await db.from('products_admin')
    .select('id,created_at,set_options,sd_product_id').in('id', ids.slice(i, i + 200));
  prods = prods.concat(data);
}
const pmap = new Map(prods.map(p => [p.id, p]));

const ok = [];
for (const r of all) {
  const p = pmap.get(r.product_id); if (!p) continue;
  const opts = typeof p.set_options === 'string' ? JSON.parse(p.set_options) : p.set_options;
  const o = (opts || []).find(x => x.id === r.new_value?.option);
  const rate = (r.new_value.source / r.old_value.source - 1) * 100;
  ok.push({ pid: r.product_id, opt: r.new_value.option, units: o?.unitsPerSet || 1, rate, at: r.created_at, sd: p.sd_product_id });
}
console.log('products', new Set(ok.map(r=>r.pid)).size, 'rows', ok.length);

const bucket = { '<=6':0, '6-10':0, '10-15':0, '15-20':0, '20-25':0, '25-50':0, '>50':0 };
for (const r of ok) {
  if (r.rate <= 6) bucket['<=6']++; else if (r.rate <= 10) bucket['6-10']++;
  else if (r.rate <= 15) bucket['10-15']++; else if (r.rate <= 20) bucket['15-20']++;
  else if (r.rate <= 25) bucket['20-25']++; else if (r.rate <= 50) bucket['25-50']++; else bucket['>50']++;
}
console.log('buckets', JSON.stringify(bucket));

const over10 = ok.filter(x => x.rate > 10).sort((a,b)=>b.rate-a.rate);
console.log(`\n--- rows >10% (${over10.length}) ---`);
for (const r of over10) console.log(`#${r.pid} sd=${r.sd} ${r.opt} ${r.units}pt +${r.rate.toFixed(2)}% @${r.at.slice(0,19)}`);

const byDay = {};
for (const r of over10) { const d = r.at.slice(0,10); byDay[d] = (byDay[d]||0)+1; }
console.log('\n>10% by day:', JSON.stringify(byDay));
process.exit(0);
