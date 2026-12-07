import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail: ' + auth.error.message);

const n = p => Array.isArray(p.set_options) ? p.set_options.length : 0;

// ── 1. 회차별 대사 ───────────────────────────────────────────────
const rounds = [
  { label: '05:10', ids: [3620, 3659], start: '2026-11-27T20:10:00Z', end: '2026-11-27T20:45:00Z' },
  { label: '06:10', ids: [3660, 3699], start: '2026-11-27T21:10:00Z', end: '2026-11-27T21:45:00Z' },
  { label: '07:10', ids: [3700, 3739], start: '2026-11-27T22:10:00Z', end: '2026-11-27T22:45:00Z' },
  { label: '10:10', ids: [3740, 3779], start: '2026-11-28T01:10:00Z', end: '2026-11-28T01:45:00Z' },
  { label: '11:10', ids: [3780, 3819], start: '2026-11-28T02:10:00Z', end: '2026-11-28T02:45:00Z' },
];
console.log('=== ROUNDS ===');
for (const b of rounds) {
  const prods = (await db.from('products_admin')
    .select('id,name,status,stock,set_options,sd_last_checked_at,created_at')
    .gte('id', b.ids[0]).lte('id', b.ids[1]).order('id')).data || [];
  const rows = (await db.from('sd_product_changes')
    .select('product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', b.start).lt('created_at', b.end).order('created_at')).data || [];
  const by = {}; rows.forEach(r => (by[r.product_id] ||= []).push(r));
  let opt = 0, up = 0, so = 0;
  const miss = [], sold = [], partial = [];
  prods.forEach(p => {
    opt += n(p);
    const rs = by[p.id] || [];
    const u = rs.filter(r => r.change_type === 'price_up').length;
    const s = rs.filter(r => r.change_type === 'sold_out').length;
    up += u; so += s;
    if (!rs.length) miss.push({ id: p.id, opts: n(p), st: p.status, stock: p.stock });
    if (s) sold.push({ id: p.id, opts: n(p), up: u, st: p.status, stock: p.stock, name: String(p.name).slice(0, 44) });
  });
  const extra = rows.filter(r => !prods.some(p => p.id === r.product_id));
  console.log(`${b.label} ${b.ids[0]}-${b.ids[1]} prods ${prods.length} sumOpts ${opt} up ${up} sold ${so} rows ${rows.length} invDiff ${opt - up - miss.reduce((s, m) => s + m.opts, 0)} outOfBand ${extra.length}`);
  console.log('  miss', JSON.stringify(miss));
  console.log('  sold', JSON.stringify(sold));
}

// ── 2. 값 검증 (5회차 price_up 전량) ────────────────────────────
console.log('=== VALUE CHECK ===');
let all = [];
for (const b of rounds) {
  const rows = (await db.from('sd_product_changes')
    .select('product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', b.start).lt('created_at', b.end)
    .eq('change_type', 'price_up').order('id')).data || [];
  all.push(...rows);
}
let badW = 0, badO = 0, badSrc = 0, badRate = 0, minR = 99, maxR = 0, rates = [];
for (const r of all) {
  const o = r.old_value, v = r.new_value;
  if (Math.round(v.source * 1.25) !== v.wholesale) badW++;
  if (Math.round(v.wholesale * 1.5) !== v.original) badO++;
  const srcRate = (v.source / o.source - 1) * 100;
  if (!(srcRate > 0)) badSrc++;
  const whRate = (v.wholesale / o.wholesale - 1) * 100;
  if (!(whRate > 0)) badRate++;
  rates.push(srcRate);
  minR = Math.min(minR, srcRate); maxR = Math.max(maxR, srcRate);
}
rates.sort((a, b) => a - b);
console.log(`price_up rows ${all.length} badWholesale ${badW} badOriginal ${badO} srcNotUp ${badSrc} wholesaleNotUp ${badRate}`);
console.log(`source rate min ${minR.toFixed(3)} median ${rates[Math.floor(rates.length / 2)].toFixed(3)} max ${maxR.toFixed(3)}`);

// ── 3. 24h 창 (id 정렬 고정) ────────────────────────────────────
console.log('=== 24H WINDOW ===');
const since = new Date(Date.now() - 86400000).toISOString();
let win = [], page = 0;
while (true) {
  const q = await db.from('sd_product_changes')
    .select('id,product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', since).order('id').range(page * 1000, page * 1000 + 999);
  win.push(...(q.data || []));
  if ((q.data || []).length < 1000) break;
  page++;
}
const cnt = t => win.filter(r => r.change_type === t).length;
console.log(`since ${since} total ${win.length} price_up ${cnt('price_up')} sold_out ${cnt('sold_out')} other ${win.length - cnt('price_up') - cnt('sold_out')}`);
const ids = new Set(win.map(r => r.id));
console.log(`unique ids ${ids.size}`);

// sold_out in window
const so = win.filter(r => r.change_type === 'sold_out').map(r => r.product_id);
const soProds = (await db.from('products_admin').select('id,name,status,stock').in('id', so)).data || [];
const ended = soProds.filter(p => String(p.name).includes('【販売終了】'));
console.log(`sold_out products ${soProds.length} ended-marked ${ended.length} real-soldout ${soProds.length - ended.length}`);
console.log('ended ids', JSON.stringify(ended.map(p => p.id)));
console.log('real ids', JSON.stringify(soProds.filter(p => !String(p.name).includes('【販売終了】')).map(p => p.id)));
console.log('abnormal status', JSON.stringify(soProds.filter(p => p.status !== 'inactive' || p.stock !== 0).map(p => ({ id: p.id, st: p.status, stock: p.stock }))));

// ── 4. 10%↑ ────────────────────────────────────────────────────
console.log('=== 10%+ ===');
const byProd = {};
for (const r of win) {
  if (r.change_type !== 'price_up') continue;
  const rate = (r.new_value.source / r.old_value.source - 1) * 100;
  if (rate >= 10) (byProd[r.product_id] ||= []).push(+rate.toFixed(2));
}
const keys = Object.keys(byProd).map(Number);
const p10 = (await db.from('products_admin').select('id,name,created_at,status,stock,set_options').in('id', keys)).data || [];
let rows10 = 0;
for (const p of p10.sort((a, b) => a.id - b.id)) {
  const rs = byProd[p.id]; rows10 += rs.length;
  console.log(`${p.id} opts ${n(p)} rates ${rs.join('/')} created ${String(p.created_at).slice(0, 10)} ${String(p.name).slice(0, 40)}`);
}
console.log(`10%+ products ${p10.length} rows ${rows10}`);

// ── 5. 커버리지·상태 ───────────────────────────────────────────
console.log('=== STATE ===');
const allP = [];
page = 0;
while (true) {
  const q = await db.from('products_admin').select('id,status,stock,sd_last_checked_at,sd_product_id,name').order('id').range(page * 1000, page * 1000 + 999);
  allP.push(...(q.data || []));
  if ((q.data || []).length < 1000) break;
  page++;
}
const checked = allP.filter(p => p.sd_last_checked_at);
const inactive = allP.filter(p => p.status === 'inactive');
const stock0 = allP.filter(p => p.stock === 0);
const active0 = allP.filter(p => p.status === 'active' && p.stock === 0);
const endedAll = allP.filter(p => String(p.name).includes('【販売終了】'));
console.log(`total ${allP.length} checked ${checked.length} (${(checked.length / allP.length * 100).toFixed(2)}%) null ${allP.length - checked.length}`);
console.log(`inactive ${inactive.length} stock0 ${stock0.length} active&stock0 ${active0.length} ${JSON.stringify(active0.map(p => ({ id: p.id, sd: p.sd_product_id })))}`);
console.log(`【販売終了】 ${endedAll.length} active ${endedAll.filter(p => p.status === 'active').length}`);

// ── 6. 다음 대역 예측 ──────────────────────────────────────────
console.log('=== NEXT BAND ===');
const nxt = (await db.from('products_admin').select('id,set_options,sd_last_checked_at,name').gte('id', 3820).lte('id', 3870).order('id')).data || [];
const holes = nxt.filter(p => p.sd_last_checked_at).map(p => p.id);
console.log(`3820-3870 count ${nxt.length} checked-already ${JSON.stringify(holes)}`);
const first40 = nxt.filter(p => !p.sd_last_checked_at).slice(0, 40);
console.log(`first40 ${first40.length} ids ${first40[0]?.id}-${first40[first40.length - 1]?.id} sumOpts ${first40.reduce((s, p) => s + n(p), 0)}`);
console.log(`41st ${nxt.filter(p => !p.sd_last_checked_at)[40]?.id}`);
console.log('first', first40[0]?.id, String(first40[0]?.name).slice(0, 50));
