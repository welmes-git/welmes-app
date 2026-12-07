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
for (let from = 0; from < 8000; from += 1000) {
  const { data, error } = await db.from('sd_product_changes')
    .select('id,product_id,created_at,change_type,old_value,new_value')
    .eq('change_type', 'price_up')
    .order('created_at', { ascending: true }).order('id', { ascending: true })
    .range(from, from + 999);
  if (error) throw new Error(error.message);
  if (!data.length) break;
  all = all.concat(data);
  if (data.length < 1000) break;
}

const parsed = [];
for (const r of all) {
  let o = r.old_value, n = r.new_value;
  if (typeof o === 'string') { try { o = JSON.parse(o); } catch { o = null; } }
  if (typeof n === 'string') { try { n = JSON.parse(n); } catch { n = null; } }
  parsed.push({ ...r, o, n });
}

const bad = parsed.filter(p => !p.o || !p.n || typeof p.o.source !== 'number' || typeof p.n.source !== 'number');
console.log('rows', parsed.length, '| unparsable/non-numeric', bad.length);
if (bad.length) console.log('sample bad:', JSON.stringify(bad.slice(0,3), null, 1));

const good = parsed.filter(p => p.o?.source > 0 && p.n?.source > 0);
const withRate = good.map(p => ({ id: p.id, pid: p.product_id, at: p.created_at, opt: p.n.option, old: p.o.source, nw: p.n.source, rate: (p.n.source / p.o.source - 1) * 100 }));
withRate.sort((a, b) => b.rate - a.rate);
console.log('good rows', withRate.length);
console.log('max rates:');
for (const r of withRate.slice(0, 20)) console.log(`  #${r.pid} ${r.opt} ${r.old}->${r.nw} = +${r.rate.toFixed(2)}%  ${r.at.slice(0,19)}`);

const over10 = withRate.filter(r => r.rate > 10);
console.log('\nrows >10%:', over10.length, '| distinct products:', new Set(over10.map(r=>r.pid)).size);
console.log('rows >6% :', withRate.filter(r => r.rate > 6).length);
console.log('rows <=6%:', withRate.filter(r => r.rate <= 6).length);

// 날짜별 >10% 건수
const byDay = {};
for (const r of over10) { const d = r.at.slice(0,10); byDay[d] = (byDay[d]||0)+1; }
console.log('>10% by day:', JSON.stringify(byDay));
process.exit(0);
