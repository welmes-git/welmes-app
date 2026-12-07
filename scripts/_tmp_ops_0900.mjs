// READ-ONLY 대사 스크립트 — 2026-11-29 09:00 JST 회차
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({
  email: process.env.WELMES_ADMIN_EMAIL,
  password: process.env.WELMES_ADMIN_PASSWORD,
});
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const NOW = new Date();
const WIN_START = new Date(NOW.getTime() - 86_400_000);
console.log('NOW', NOW.toISOString(), '| WIN_START', WIN_START.toISOString());

// ---- 1. 24h window, id-ordered fixed pagination
const rows = [];
let cursor = null;
for (let g = 0; g < 60; g++) {
  let q = db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value')
    .gte('created_at', WIN_START.toISOString()).order('id', { ascending: true }).limit(1000);
  if (cursor !== null) q = q.gt('id', cursor);
  const { data, error } = await q;
  if (error) throw new Error(JSON.stringify(error));
  rows.push(...data);
  if (data.length < 1000) break;
  cursor = data[data.length - 1].id;
}
const cnt = (a) => ({ total: a.length, price_up: a.filter(x => x.change_type === 'price_up').length, sold_out: a.filter(x => x.change_type === 'sold_out').length });
console.log('WINDOW', JSON.stringify(cnt(rows)));

// ---- 2. per-JST-hour buckets (last 4 hours)
const buckets = {};
for (const r of rows) {
  const jst = new Date(new Date(r.created_at).getTime() + 9 * 3600_000);
  const k = jst.toISOString().slice(0, 13);
  buckets[k] = buckets[k] || { total: 0, price_up: 0, sold_out: 0 };
  buckets[k].total++;
  buckets[k][r.change_type] = (buckets[k][r.change_type] || 0) + 1;
}
const keys = Object.keys(buckets).sort().slice(-6);
console.log('HOURS', JSON.stringify(keys.map(k => [k, buckets[k]])));

// ---- 3. sold_out decomposition (unique ids)
const soldOutIds = [...new Set(rows.filter(r => r.change_type === 'sold_out').map(r => r.product_id))];
const prodInfo = {};
for (let i = 0; i < soldOutIds.length; i += 200) {
  const chunk = soldOutIds.slice(i, i + 200);
  const { data, error } = await db.from('products_admin')
    .select('id,name,status,stock,sd_last_checked_at,set_options').in('id', chunk);
  if (error) throw new Error(JSON.stringify(error));
  for (const p of data) prodInfo[p.id] = p;
}
const terminated = soldOutIds.filter(id => (prodInfo[id]?.name ?? '').includes('【販売終了】'));
const realSoldOut = soldOutIds.filter(id => prodInfo[id] && !(prodInfo[id]?.name ?? '').includes('【販売終了】'));
const missing = soldOutIds.filter(id => !prodInfo[id]);
console.log('SOLDOUT_DECOMP', JSON.stringify({
  unique: soldOutIds.length,
  terminated: terminated.length, terminatedIds: terminated,
  realSoldOut: realSoldOut.length, realSoldOutIds: realSoldOut,
  missing: missing.length, missingIds: missing,
}));

// ---- 4. 10%+ rows in window
const pu = rows.filter(r => r.change_type === 'price_up');
const big = [];
for (const r of pu) {
  const o = Number(r.old_value?.source), n = Number(r.new_value?.source);
  if (!o || !n) continue;
  const pct = (n / o - 1) * 100;
  if (pct >= 10) big.push({ pid: r.product_id, opt: r.new_value?.option, o, n, pct: +pct.toFixed(2), at: r.created_at });
}
const bigPids = [...new Set(big.map(b => b.pid))];
console.log('BIG10', JSON.stringify({ rows: big.length, products: bigPids.length, pids: bigPids, detail: big }));

// ---- 5. rate distribution
const rates = pu.map(r => Number(r.new_value?.source) / Number(r.old_value?.source)).filter(x => isFinite(x));
rates.sort((a, b) => a - b);
const q = (p) => rates[Math.floor((rates.length - 1) * p)];
const band = rates.filter(x => x >= 1.052 && x <= 1.058).length;
console.log('RATES', JSON.stringify({
  n: rates.length, min: +rates[0].toFixed(6), p50: +q(0.5).toFixed(6), p90: +q(0.9).toFixed(6), max: +rates[rates.length - 1].toFixed(6),
  band1053_1058: band, bandPct: +(band / rates.length * 100).toFixed(2),
}));

// ---- 6. coverage / status
async function countWhere(apply) {
  let total = 0; let c = null; let guard = 0;
  while (guard++ < 100) {
    let qq = apply(db.from('products_admin').select('id', { count: 'exact', head: true }));
    const { count, error } = await qq;
    if (error) throw new Error(JSON.stringify(error));
    total = count; break;
  }
  return total;
}
const totalAll = await countWhere(q => q);
const sdLinked = await countWhere(q => q.not('sd_product_id', 'is', null));
const checked = await countWhere(q => q.not('sd_last_checked_at', 'is', null));
const inactive = await countWhere(q => q.eq('status', 'inactive'));
const stock0 = await countWhere(q => q.eq('stock', 0));
const activeStock0 = await countWhere(q => q.eq('status', 'active').eq('stock', 0));
const termActive = await countWhere(q => q.ilike('name', '%【販売終了】%').eq('status', 'active'));
const termAll = await countWhere(q => q.ilike('name', '%【販売終了】%'));
console.log('COVERAGE', JSON.stringify({
  totalAll, sdLinked, checked, nullChecked: sdLinked - checked,
  coveragePct: +(checked / sdLinked * 100).toFixed(2), inactive, stock0, activeStock0, termAll, termActive,
}));

// ---- 7. active + stock 0 detail
const { data: a0 } = await db.from('products_admin').select('id,name,sd_product_id,stock,sd_last_checked_at').eq('status', 'active').eq('stock', 0).limit(20);
console.log('ACTIVE_STOCK0', JSON.stringify(a0));

// ---- 8. queue prediction for next run (09:10)
const { data: queue } = await db.from('products_admin')
  .select('id,sd_last_checked_at,sd_product_id')
  .not('sd_product_id', 'is', null)
  .is('sd_last_checked_at', null)
  .order('id', { ascending: true }).limit(45);
console.log('QUEUE_NEXT', JSON.stringify({
  first: queue?.[0]?.id, last: queue?.[queue.length - 1]?.id, count: queue?.length,
  ids: queue?.map(x => x.id),
  contiguous: queue ? queue.every((x, i) => i === 0 || x.id === queue[i - 1].id + 1) : null,
  fortyFirst: queue?.[40]?.id,
}));

// ---- 9. 08:10 run (4623-4662) invariant: option sum of succeeded products
const { data: bandRows } = await db.from('products_admin')
  .select('id,name,status,stock,set_options,sd_last_checked_at')
  .gte('id', 4623).lte('id', 4662).order('id', { ascending: true });
let optSumAll = 0, optSumExclErr = 0;
const errIds = [4627];
for (const p of bandRows) {
  const n = Array.isArray(p.set_options) ? p.set_options.length : 0;
  optSumAll += n;
  if (!errIds.includes(p.id)) optSumExclErr += n;
}
console.log('BAND_0810', JSON.stringify({
  count: bandRows.length, optSumAll, optSumExclErr,
  inactive: bandRows.filter(p => p.status === 'inactive').map(p => p.id),
  stockLt50: bandRows.filter(p => p.stock !== 50).map(p => [p.id, p.status, p.stock]),
  names: bandRows.filter(p => p.status !== 'active' || p.stock !== 50).map(p => [p.id, p.name, p.status, p.stock]),
}));

// ---- 10. 4627 / 4629 / 4645 / 4651 state
const { data: watch } = await db.from('products_admin')
  .select('id,name,status,stock,sd_last_checked_at').in('id', [4627, 4629, 4645, 4646, 4651]);
console.log('WATCH', JSON.stringify(watch));

// ---- 11. changelog count for 08:10 band exactly (created_at window 23:10:00~23:15:30Z)
const { data: band10, count: band10c } = await db.from('sd_product_changes')
  .select('id,product_id,change_type,created_at', { count: 'exact' })
  .gte('created_at', '2026-11-28T23:10:00Z').lt('created_at', '2026-11-28T23:16:00Z').order('id');
console.log('BAND0810_CHANGES', JSON.stringify({
  count: band10c,
  price_up: band10.filter(r => r.change_type === 'price_up').length,
  sold_out: band10.filter(r => r.change_type === 'sold_out').length,
  soldOutPids: [...new Set(band10.filter(r => r.change_type === 'sold_out').map(r => r.product_id))],
}));
