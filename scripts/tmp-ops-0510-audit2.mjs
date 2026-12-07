// READ-ONLY audit v2 — correct JST labels, 02:10~05:10 JST runs
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail: ' + auth.error.message);

async function pageAll(table, sel, filter) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(sel);
    if (filter) q = filter(q);
    const { data, error } = await q.order('id', { ascending: true }).range(from, from + 999);
    if (error) throw new Error(table + ': ' + error.message);
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

const prods = await pageAll('products_admin', 'id,name,status,stock,sd_last_checked_at,sd_product_id,set_options,created_at');
const pmap = new Map(prods.map(p => [p.id, p]));
const optN = id => { const p = pmap.get(id); return Array.isArray(p?.set_options) ? p.set_options.length : 0; };
console.log(`products loaded ${prods.length}`);

const WIN_SINCE = '2026-11-27T20:04:51.470Z';
const chg = await pageAll('sd_product_changes', 'id,product_id,change_type,old_value,new_value,created_at', q => q.gte('created_at', WIN_SINCE));
console.log(`changes since window start ${chg.length}`);

const RUNS = [
  { jst: '02:10', utc: '17:10', start: '2026-11-28T17:10:00Z', end: '2026-11-28T18:10:00Z' },
  { jst: '03:10', utc: '18:10', start: '2026-11-28T18:10:00Z', end: '2026-11-28T19:10:00Z' },
  { jst: '04:10', utc: '19:10', start: '2026-11-28T19:10:00Z', end: '2026-11-28T20:10:00Z' },
  { jst: '05:10', utc: '20:10', start: '2026-11-28T20:10:00Z', end: '2026-11-28T21:10:00Z' },
];

console.log('\n=== per-run (JST label / UTC hour) ===');
for (const r of RUNS) {
  const rows = chg.filter(x => x.created_at >= r.start && x.created_at < r.end);
  const up = rows.filter(x => x.change_type === 'price_up');
  const so = rows.filter(x => x.change_type === 'sold_out');
  const ids = [...new Set(rows.map(x => x.product_id))].sort((a, b) => a - b);
  const soIds = [...new Set(so.map(x => x.product_id))].sort((a, b) => a - b);
  // band = 40 ids starting from first id present
  const first = ids[0];
  const band = [];
  for (let i = first; i < first + 40; i++) band.push(i);
  const bandOpt = band.reduce((s, id) => s + optN(id), 0);
  const successIds = [...new Set(up.map(x => x.product_id))].sort((a, b) => a - b);
  const succOpt = successIds.reduce((s, id) => s + optN(id), 0);
  const failed = band.filter(id => !successIds.includes(id));
  const failedOpt = failed.reduce((s, id) => s + optN(id), 0);
  console.log(`${r.jst} JST (${r.utc}Z): band ${band[0]}..${band.at(-1)} | changed ${ids.length} | success ${successIds.length} | price_up ${up.length} | sold_out ${so.length}`);
  console.log(`   bandOptSum ${bandOpt} = succOpt ${succOpt} + failedOpt ${failedOpt}  [invariant price_up==succOpt: ${up.length === succOpt ? 'OK' : 'MISMATCH'}]`);
  console.log(`   failed/no-price_up ids: ${failed.map(id => `${id}(opt${optN(id)},${pmap.get(id)?.status}/${pmap.get(id)?.stock})`).join(' ') || 'none'}`);
  soIds.forEach(id => {
    const p = pmap.get(id);
    console.log(`   ⛔ ${id} ${p?.status}/${p?.stock} opt=${optN(id)} term=${String(p?.name).includes('【販売終了】')} ${String(p?.name).slice(0, 38)}`);
  });
  // ratio check
  const pcts = up.map(x => (x.new_value?.wholesale && x.old_value?.wholesale) ? x.new_value.wholesale / x.old_value.wholesale : null).filter(Boolean);
  const big = pcts.filter(v => v >= 1.10).length;
  console.log(`   ratio min ${Math.min(...pcts).toFixed(6)} max ${Math.max(...pcts).toFixed(6)} | >=1.10: ${big} | 6%초과: ${pcts.filter(v => v >= 1.06).length}`);
}

console.log('\n=== 24h window arithmetic ===');
const win = chg.filter(x => x.created_at >= WIN_SINCE);
const wUp = win.filter(x => x.change_type === 'price_up');
const wSo = win.filter(x => x.change_type === 'sold_out');
console.log(`window since ${WIN_SINCE}: total ${win.length} = price_up ${wUp.length} + sold_out ${wSo.length} (diff ${win.length - wUp.length - wSo.length})`);
const out = chg.filter(x => x.created_at >= '2026-11-27T17:03:23.985Z' && x.created_at < WIN_SINCE);
const inf = chg.filter(x => x.created_at >= '2026-11-28T17:03:23.985Z' && x.created_at < WIN_SINCE);
console.log(`outflow(17:03:23.985Z~20:04:51.470Z) ${out.length} (up ${out.filter(x => x.change_type === 'price_up').length} / so ${out.filter(x => x.change_type === 'sold_out').length})`);
console.log(`inflow(11-28 17:03:23.985Z~20:04:51.470Z) ${inf.length} (up ${inf.filter(x => x.change_type === 'price_up').length} / so ${inf.filter(x => x.change_type === 'sold_out').length})`);
console.log(`2112 - ${out.length} + ${inf.length} = ${2112 - out.length + inf.length} (actual ${win.length})`);

const soAll = [...new Set(wSo.map(x => x.product_id))].sort((a, b) => a - b);
const termIds = soAll.filter(id => String(pmap.get(id)?.name || '').includes('【販売終了】'));
const realIds = soAll.filter(id => !String(pmap.get(id)?.name || '').includes('【販売終了】'));
console.log(`sold_out distinct ${soAll.length} = 게재종료 ${termIds.length} + 실제소진 ${realIds.length}`);
console.log(`  게재종료: ${termIds.join(',')}`);
const bad = soAll.filter(id => { const p = pmap.get(id); return p?.status !== 'inactive' || p?.stock !== 0; });
console.log(`  status!=inactive|stock!=0: ${bad.length} ${bad.map(id => `${id}:${pmap.get(id)?.status}/${pmap.get(id)?.stock}`).join(',')}`);

console.log('\n=== 10%+ in window ===');
const bigRows = wUp.map(x => ({ id: x.product_id, opt: x.new_value?.option, o: x.old_value?.wholesale, n: x.new_value?.wholesale }))
  .filter(x => x.o && x.n && x.n / x.o >= 1.10);
const byP = {};
bigRows.forEach(x => (byP[x.id] ||= []).push(x));
console.log(`rows ${bigRows.length} products ${Object.keys(byP).length}`);
for (const [id, rs] of Object.entries(byP)) {
  const p = pmap.get(+id);
  console.log(`  ${id} rows=${rs.length} pct=${rs.map(x => ((x.n / x.o - 1) * 100).toFixed(2)).join('/')} created=${String(p?.created_at).slice(0, 10)} ${String(p?.name).slice(0, 32)}`);
}
// min ratio row identity
const minRow = wUp.map(x => ({ id: x.product_id, opt: x.new_value?.option, o: x.old_value?.wholesale, n: x.new_value?.wholesale }))
  .filter(x => x.o && x.n).sort((a, b) => a.n / a.o - b.n / b.o)[0];
console.log(`min ratio row: ${minRow.id} ${minRow.opt} ${minRow.o}->${minRow.n} = ${(minRow.n / minRow.o).toFixed(6)}`);

console.log('\n=== value verification ===');
let vBad = 0, vN = 0;
for (const x of wUp) {
  const s = x.new_value?.source, w = x.new_value?.wholesale, o = x.new_value?.original;
  if (s && w) { vN++; if (Math.round(s * 1.25) !== w) vBad++; }
  if (w && o) { vN++; if (Math.round(w * 1.5) !== o) vBad++; }
}
console.log(`checks ${vN} violations ${vBad}`);

console.log('\n=== 4450 / 4455 / 4503 detail ===');
for (const id of [4450, 4455, 4503]) {
  const p = pmap.get(id);
  const rows = chg.filter(x => x.product_id === id);
  console.log(`${id} ${p?.status}/${p?.stock} opt=${optN(id)} checked=${p?.sd_last_checked_at} term=${String(p?.name).includes('【販売終了】')} rows=${rows.length} types=${[...new Set(rows.map(r => r.change_type))].join('+')} ${String(p?.name).slice(0, 40)}`);
}

console.log('\n=== no_sets / error accumulation (window) ===');
const noSetIds = [3653, 3919, 3979, 4000, 4151, 4154, 4404, 4405, 4406, 4407, 4408, 4455];
noSetIds.forEach(id => {
  const p = pmap.get(id);
  const h = chg.filter(x => x.product_id === id).length;
  console.log(`  ${id} ${p?.status}/${p?.stock} opt=${optN(id)} hist(win)=${h} term=${String(p?.name).includes('【販売終了】')}`);
});

console.log('\n=== state ===');
const notnull = prods.filter(p => p.sd_last_checked_at).length;
console.log(`coverage ${notnull}/${prods.length} = ${(notnull / prods.length * 100).toFixed(2)}% | null ${prods.length - notnull}`);
console.log(`inactive ${prods.filter(p => p.status === 'inactive').length} stock0 ${prods.filter(p => p.stock === 0).length}`);
const term = prods.filter(p => String(p.name).includes('【販売終了】'));
console.log(`販売終了 ${term.length} active ${term.filter(p => p.status === 'active').length}`);
console.log('active&stock0:', prods.filter(p => p.stock === 0 && p.status === 'active').map(p => `${p.id}:${String(p.name).slice(0, 24)}`).join(' | '));

console.log('\n=== next band 06:10 JST ===');
const q = prods.filter(p => !p.sd_last_checked_at && p.sd_product_id).sort((a, b) => a.id - b.id).slice(0, 41);
const band = q.slice(0, 40).map(p => p.id);
console.log(`band ${band[0]}..${band.at(-1)} gaps=${band.filter((v, i) => i > 0 && v !== band[i - 1] + 1).length} optSum=${q.slice(0, 40).reduce((s, p) => s + optN(p.id), 0)} 41st=${q[40]?.id}`);
const oc = {}; q.slice(0, 40).forEach(p => (oc[optN(p.id)] = (oc[optN(p.id)] || 0) + 1));
console.log('optcounts', JSON.stringify(oc));
