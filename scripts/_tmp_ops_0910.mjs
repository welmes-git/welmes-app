// READ-ONLY — run 114 (4663–4702) 대사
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

const { data: band } = await db.from('products_admin')
  .select('id,name,status,stock,set_options,sd_last_checked_at,sd_product_id')
  .gte('id', 4663).lte('id', 4702).order('id', { ascending: true });

const errIds = [4675];
let optSumAll = 0, optSumExcl = 0;
for (const p of band) {
  const n = Array.isArray(p.set_options) ? p.set_options.length : 0;
  optSumAll += n;
  if (!errIds.includes(p.id)) optSumExcl += n;
}
console.log('BAND_0910', JSON.stringify({
  count: band.length,
  ids: band.map(p => p.id),
  gaps: band.length ? band.map((p, i) => i === 0 ? null : p.id - band[i - 1].id).filter((d, i) => d !== null && d !== 1) : [],
  optSumAll, optSumExcl,
  notActiveOr50: band.filter(p => p.status !== 'active' || p.stock !== 50).map(p => [p.id, p.name, p.status, p.stock]),
}));

// changes in 00:10:00Z ~ 00:16:00Z
const { data: ch, count: chc } = await db.from('sd_product_changes')
  .select('id,product_id,change_type,created_at,old_value,new_value', { count: 'exact' })
  .gte('created_at', '2026-11-29T00:10:00Z').lt('created_at', '2026-11-29T00:16:00Z').order('id');
console.log('BAND_0910_CHANGES', JSON.stringify({
  count: chc,
  price_up: ch.filter(r => r.change_type === 'price_up').length,
  sold_out: ch.filter(r => r.change_type === 'sold_out').length,
  soldOut: ch.filter(r => r.change_type === 'sold_out').map(r => [r.product_id, r.old_value, r.new_value]),
}));

// rate check + half-up check for the band's price_up
const pu = ch.filter(r => r.change_type === 'price_up');
const rows = [];
for (const r of pu) {
  const o = Number(r.old_value?.source), n = Number(r.new_value?.source);
  const wOld = Number(r.old_value?.wholesale), wNew = Number(r.new_value?.wholesale);
  const oOld = Number(r.old_value?.original), oNew = Number(r.new_value?.original);
  const halfUp = (x) => Math.floor(x + 0.5);
  rows.push({
    pid: r.product_id, opt: r.new_value?.option,
    pct: +(n / o * 100 - 100).toFixed(3),
    srcOk: n === halfUp(o * 1.0526315789) || n === Math.round(o * 1.0526315789),
    whOk: wNew === halfUp(wOld * 1.25), whOld: wOld, whNew: wNew,
    orOk: oNew === halfUp(oOld * 1.25),
  });
}
rows.sort((a, b) => a.pct - b.pct);
console.log('RATE_BAND', JSON.stringify({
  n: rows.length,
  min: rows[0]?.pct, max: rows[rows.length - 1]?.pct,
  over6: rows.filter(r => r.pct > 6).length,
  over10: rows.filter(r => r.pct >= 10).map(r => [r.pid, r.opt, r.pct]),
  whViolations: rows.filter(r => !r.whOk).map(r => [r.pid, r.opt, r.whOld, r.whNew]),
  orViolations: rows.filter(r => !r.orOk).length,
  srcViolations: rows.filter(r => !r.srcOk).length,
}));

// watch items
const { data: watch } = await db.from('products_admin')
  .select('id,name,status,stock,sd_last_checked_at').in('id', [4665, 4675, 4697, 4604, 4605, 4627, 4629]);
console.log('WATCH2', JSON.stringify(watch));

// queue for 10:10
const { data: queue } = await db.from('products_admin')
  .select('id').not('sd_product_id', 'is', null).is('sd_last_checked_at', null)
  .order('id', { ascending: true }).limit(45);
console.log('QUEUE_1010', JSON.stringify({
  first: queue?.[0]?.id, last: queue?.[queue.length - 1]?.id, count: queue?.length,
  contiguous: queue ? queue.every((x, i) => i === 0 || x.id === queue[i - 1].id + 1) : null,
  fortyFirst: queue?.[40]?.id,
}));
