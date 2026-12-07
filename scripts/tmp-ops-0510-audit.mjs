// READ-ONLY audit: 2026-11-29 02:10~05:10 JST runs + 24h window
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail: ' + auth.error.message);

async function pageAll(table, build, pageSize = 1000) {
  const out = [];
  for (let from = 0; ; from += pageSize) {
    const q = build(db.from(table)).order('id', { ascending: true }).range(from, from + pageSize - 1);
    const { data, error } = await q;
    if (error) throw new Error(table + ': ' + error.message);
    out.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return out;
}

const RUNS = [
  { label: '02:10', start: '2026-11-28T16:10:00Z', end: '2026-11-28T17:10:00Z' },
  { label: '03:10', start: '2026-11-28T17:10:00Z', end: '2026-11-28T18:10:00Z' },
  { label: '04:10', start: '2026-11-28T18:10:00Z', end: '2026-11-28T19:10:00Z' },
  { label: '05:10', start: '2026-11-28T19:10:00Z', end: '2026-11-28T20:10:00Z' },
];
const WIN_SINCE = '2026-11-27T20:04:51.470Z';

const prods = await pageAll('products_admin',
  q => q.select('id,name,status,stock,sd_last_checked_at,sd_product_id,set_options,created_at')
        .gte('id', 4383).lte('id', 4542));
const pmap = new Map(prods.map(p => [p.id, p]));
const optN = p => (Array.isArray(p?.set_options) ? p.set_options.length : 0);

// all changes from window start through now
const chg = await pageAll('sd_product_changes',
  q => q.select('id,product_id,change_type,old_value,new_value,created_at').gte('created_at', WIN_SINCE));

const inWin = (r, a, b) => r.created_at >= a && r.created_at < b;

console.log('=== per-run ===');
let prevUp = null;
for (const run of RUNS) {
  const rows = chg.filter(r => inWin(r, run.start, run.end));
  const ids = [...new Set(rows.map(r => r.product_id))].sort((a, b) => a - b);
  const up = rows.filter(r => r.change_type === 'price_up');
  const so = rows.filter(r => r.change_type === 'sold_out');
  const optSum = ids.reduce((s, id) => s + optN(pmap.get(id)), 0);
  const soIds = [...new Set(so.map(r => r.product_id))].sort((a, b) => a - b);
  console.log(`${run.label}: ids ${ids[0]}..${ids.at(-1)} n=${ids.length} contiguous=${ids.at(-1) - ids[0] + 1 === ids.length}` +
    ` | price_up ${up.length} | sold_out ${so.length} | optSum ${optSum} | diff ${up.length - optSum}`);
  console.log(`   sold_out ids: ${soIds.join(',')}`);
  soIds.forEach(id => {
    const p = pmap.get(id);
    console.log(`     ${id} status=${p?.status} stock=${p?.stock} opt=${optN(p)} term=${String(p?.name).includes('【販売終了】')} ${String(p?.name).slice(0, 40)}`);
  });
  const noRows = ids.filter(id => !rows.some(r => r.product_id === id && r.change_type === 'price_up'));
  if (noRows.length) console.log(`   products without price_up: ${noRows.join(',')}`);
  prevUp = up.length;
}

console.log('\n=== 24h window ===');
const win = chg.filter(r => r.created_at >= WIN_SINCE);
const wUp = win.filter(r => r.change_type === 'price_up');
const wSo = win.filter(r => r.change_type === 'sold_out');
console.log(`since ${WIN_SINCE} total=${win.length} price_up=${wUp.length} sold_out=${wSo.length} sum=${wUp.length + wSo.length} diff=${win.length - wUp.length - wSo.length}`);

const soAll = [...new Set(wSo.map(r => r.product_id))].sort((a, b) => a - b);
console.log(`sold_out distinct products: ${soAll.length}`);
const termIds = [], realIds = [];
for (const id of soAll) {
  const p = pmap.get(id);
  (String(p?.name || '').includes('【販売終了】') ? termIds : realIds).push(id);
}
console.log(`  게재종료표기 ${termIds.length}: ${termIds.join(',')}`);
console.log(`  실제소진 ${realIds.length}: ${realIds.join(',')}`);

// sold_out status check
const bad = soAll.filter(id => { const p = pmap.get(id); return !p || p.status !== 'inactive' || p.stock !== 0; });
console.log(`  status!=inactive or stock!=0 among sold_out: ${bad.length} ${bad.map(id => { const p = pmap.get(id); return `${id}:${p?.status}/${p?.stock}`; }).join(',')}`);

console.log('\n=== 10% up in window ===');
const big = wUp.map(r => {
  const o = r.old_value?.wholesale, n = r.new_value?.wholesale;
  return { id: r.product_id, opt: r.new_value?.option, pct: (o && n) ? (n - o) / o * 100 : null, o, n, created_at: r.created_at };
}).filter(r => r.pct != null && r.pct >= 10);
const bigByProd = {};
for (const r of big) (bigByProd[r.id] ||= []).push(r);
console.log(`rows=${big.length} products=${Object.keys(bigByProd).length}`);
for (const [id, rs] of Object.entries(bigByProd)) {
  const p = pmap.get(id);
  console.log(`  ${id} rows=${rs.length} pct=${rs.map(r => r.pct.toFixed(2)).join('/')} created=${p?.created_at} ${String(p?.name).slice(0, 34)}`);
}

// ratio distribution
const pcts = wUp.map(r => { const o = r.old_value?.wholesale, n = r.new_value?.wholesale; return (o && n) ? n / o : null; }).filter(Boolean);
const mult = pcts.filter(v => v >= 1.053 && v <= 1.058).length;
console.log(`\nratio: n=${pcts.length} in[1.053,1.058]=${mult} (${(mult / pcts.length * 100).toFixed(2)}%) min=${Math.min(...pcts).toFixed(6)} max=${Math.max(...pcts).toFixed(6)}`);

// value verification wholesale = round(source*1.25), original = round(wholesale*1.5)
let vBad = 0;
for (const r of wUp) {
  const s = r.new_value?.source, w = r.new_value?.wholesale, o = r.new_value?.original;
  if (s && w && Math.round(s * 1.25) !== w) vBad++;
  if (w && o && Math.round(w * 1.5) !== o) vBad++;
}
console.log(`value check violations: ${vBad}`);

console.log('\n=== state ===');
const { count: cNotNull } = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_last_checked_at', 'is', null);
const { count: cNull } = await db.from('products_admin').select('id', { count: 'exact', head: true }).is('sd_last_checked_at', null);
const { count: cInactive } = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('status', 'inactive');
const { count: cStock0 } = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('stock', 0);
const { count: cTerm } = await db.from('products_admin').select('id', { count: 'exact', head: true }).ilike('name', '%【販売終了】%');
const { count: cTermActive } = await db.from('products_admin').select('id', { count: 'exact', head: true }).ilike('name', '%【販売終了】%').eq('status', 'active');
console.log(`sd_last_checked_at notnull=${cNotNull} null=${cNull} inactive=${cInactive} stock0=${cStock0} 販売終了=${cTerm} active=${cTermActive}`);

// active & stock0
const { data: act0 } = await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at,updated_at').eq('stock', 0).eq('status', 'active');
console.log(`active&stock0: ${act0?.length}`, (act0 || []).map(p => `${p.id}:${String(p.name).slice(0, 26)}:sd=${p.sd_product_id}:upd=${String(p.updated_at).slice(0, 10)}`).join(' | '));

// no_sets accumulation candidates: active, stock 50, no change rows ever
const noSetIds = [3653, 3919, 3979, 4000, 4151, 4154, 4404, 4405, 4406, 4407, 4408, 4455];
const { data: ns } = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options').in('id', noSetIds);
console.log('\nno_sets candidates:');
(ns || []).sort((a, b) => a.id - b.id).forEach(p => console.log(`  ${p.id} status=${p.status} stock=${p.stock} opt=${optN(p)} checked=${p.sd_last_checked_at} term=${String(p.name).includes('【販売終了】')} ${String(p.name).slice(0, 34)}`));
const { data: nsHist } = await db.from('sd_product_changes').select('product_id,change_type').in('product_id', noSetIds);
const histCount = {};
(nsHist || []).forEach(r => (histCount[r.product_id] ||= 0) + 1);
console.log('  history rows:', JSON.stringify(histCount));

console.log('\n=== next band (06:10) queue ===');
const { data: q41 } = await db.from('products_admin').select('id,set_options').is('sd_last_checked_at', null).not('sd_product_id', 'is', null).order('id', { ascending: true }).limit(41);
const band = (q41 || []).slice(0, 40).map(p => p.id);
const osum = (q41 || []).slice(0, 40).reduce((s, p) => s + optN(p), 0);
const gaps = band.filter((v, i) => i > 0 && v !== band[i - 1] + 1);
console.log(`band ${band[0]}..${band.at(-1)} n=${band.length} gaps=${gaps.length}${gaps.length ? ' at ' + gaps.join(',') : ''} optSum=${osum} 41st=${q41?.[40]?.id}`);
const byOpt = {};
(q41 || []).slice(0, 40).forEach(p => (byOpt[optN(p)] = (byOpt[optN(p)] || 0) + 1));
console.log('  opt counts:', JSON.stringify(byOpt));
