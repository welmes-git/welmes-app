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
if (auth.error) throw new Error('login failed');

const NOW = new Date();
const WIN_START = new Date(NOW.getTime() - 86_400_000);
const BASELINE_TS = '2026-11-28T17:03:23.985Z';
const BASELINE = { total: 2112, price_up: 2043, sold_out: 69 };

// ---- 1. 24h window, id-ordered fixed pagination
const rows = [];
let cursor = null;
for (let g = 0; g < 60; g++) {
  let q = db.from('sd_product_changes').select('id,product_id,change_type,created_at')
    .gte('created_at', WIN_START.toISOString()).order('id', { ascending: true }).limit(1000);
  if (cursor !== null) q = q.gt('id', cursor);
  const { data, error } = await q;
  if (error) throw new Error(JSON.stringify(error));
  rows.push(...data);
  if (data.length < 1000) break;
  cursor = data[data.length - 1].id;
}
const cnt = (a) => ({ total: a.length, price_up: a.filter(x => x.change_type === 'price_up').length, sold_out: a.filter(x => x.change_type === 'sold_out').length });
const base = new Date(BASELINE_TS);
const outflow = rows.filter(r => new Date(r.created_at) < base);
const inflow = rows.filter(r => new Date(r.created_at) >= base);

// per-run inflow buckets (JST hour)
const buckets = {};
for (const r of inflow) {
  const t = new Date(r.created_at);
  const jst = new Date(t.getTime() + 9 * 3600_000);
  const k = jst.toISOString().slice(0, 13);
  buckets[k] = buckets[k] || { total: 0, price_up: 0, sold_out: 0 };
  buckets[k].total++;
  buckets[k][r.change_type] = (buckets[k][r.change_type] || 0) + 1;
}

// ---- 2. sold_out decomposition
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
const realSoldOut = soldOutIds.filter(id => !(prodInfo[id]?.name ?? '').includes('【販売終了】'));
const activeLeft = soldOutIds.filter(id => prodInfo[id]?.status === 'active');
const missing = soldOutIds.filter(id => !prodInfo[id]);

// ---- 3. status aggregates
async function countQ(builder) {
  const { count, error } = await builder;
  if (error) throw new Error(JSON.stringify(error));
  return count;
}
const totalProducts = await countQ(db.from('products_admin').select('*', { count: 'exact', head: true }));
const sdLinked = await countQ(db.from('products_admin').select('*', { count: 'exact', head: true }).not('sd_product_id', 'is', null));
const checked = await countQ(db.from('products_admin').select('*', { count: 'exact', head: true }).not('sd_last_checked_at', 'is', null).not('sd_product_id', 'is', null));
const inactive = await countQ(db.from('products_admin').select('*', { count: 'exact', head: true }).eq('status', 'inactive'));
const stock0 = await countQ(db.from('products_admin').select('*', { count: 'exact', head: true }).eq('stock', 0));
const stock0active = await countQ(db.from('products_admin').select('*', { count: 'exact', head: true }).eq('stock', 0).eq('status', 'active'));
const termAll = await countQ(db.from('products_admin').select('*', { count: 'exact', head: true }).like('name', '%【販売終了】%'));
const termActive = await countQ(db.from('products_admin').select('*', { count: 'exact', head: true }).like('name', '%【販売終了】%').eq('status', 'active'));
const { data: stock0activeRows } = await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at,updated_at').eq('stock', 0).eq('status', 'active');

// ---- 4. band option sums for recent runs
async function bandSum(fromId, toId) {
  const { data, error } = await db.from('products_admin')
    .select('id,set_options').gte('id', fromId).lte('id', toId)
    .not('sd_product_id', 'is', null).order('id', { ascending: true });
  if (error) throw new Error(JSON.stringify(error));
  const byOpt = { 1: 0, 2: 0, 3: 0, other: 0 };
  let sum = 0;
  for (const p of data) {
    const n = p.set_options?.length ?? 0;
    sum += n;
    if (byOpt[n] === undefined) byOpt.other++; else byOpt[n]++;
  }
  return { fromId, toId, products: data.length, optionSum: sum, byOpt };
}

// ---- 5. next-band prediction (queue head by sd_last_checked_at asc nullsFirst, id asc)
const { data: queue } = await db.from('products_admin')
  .select('id,set_options').is('sd_last_checked_at', null)
  .not('sd_product_id', 'is', null).order('id', { ascending: true }).limit(41);
const predOpt = { 1: 0, 2: 0, 3: 0 };
let predSum = 0;
for (const p of queue) { const n = p.set_options?.length ?? 0; predSum += n; if (predOpt[n] !== undefined) predOpt[n]++; }

// ---- 6. 10%+ list in window
const priceUpRows = rows.filter(r => r.change_type === 'price_up');
const puIds = [...new Set(priceUpRows.map(r => r.product_id))];
const nameMap = {};
for (let i = 0; i < puIds.length; i += 300) {
  const chunk = puIds.slice(i, i + 300);
  const { data, error } = await db.from('products_admin').select('id,name').in('id', chunk);
  if (error) throw new Error(JSON.stringify(error));
  for (const p of data) nameMap[p.id] = p.name;
}

console.log(JSON.stringify({
  now: NOW.toISOString(),
  winStart: WIN_START.toISOString(),
  window: cnt(rows),
  baseline: BASELINE,
  outflow: cnt(outflow),
  inflow: cnt(inflow),
  arithmetic: BASELINE.total - outflow.length + inflow.length,
  inflowBucketsJST: buckets,
  soldOut: {
    uniqueProducts: soldOutIds.length,
    terminated: { n: terminated.length, ids: terminated },
    realSoldOut: { n: realSoldOut.length, ids: realSoldOut },
    stillActive: { n: activeLeft.length, ids: activeLeft },
    missingFromProducts: missing,
  },
  status: {
    totalProducts, sdLinked, checked, notChecked: sdLinked - checked,
    coveragePct: +((checked / sdLinked) * 100).toFixed(2),
    inactive, stock0, stock0active, termAll, termActive,
    stock0activeRows,
  },
  bands: [
    await bandSum(4383, 4422),
    await bandSum(4423, 4462),
    await bandSum(4463, 4502),
    await bandSum(4503, 4542),
  ],
  prediction: { ids: queue.map(p => p.id), optionSum: predSum, byOpt: predOpt },
}, null, 2));
