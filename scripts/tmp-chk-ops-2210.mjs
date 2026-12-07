import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

const bands = [
  { label: '22:10', ids: [2372, 2411], start: '2026-11-26T13:10:00Z', end: '2026-11-26T13:45:00Z' },
];

for (const b of bands) {
  const pRes = await db.from('products_admin')
    .select('id,name,status,stock,sd_product_id,sd_last_checked_at,set_options')
    .gte('id', b.ids[0]).lte('id', b.ids[1]).order('id');
  if (pRes.error) { console.log('PROD ERR', pRes.error.message); continue; }
  const prods = pRes.data;
  const rRes = await db.from('sd_product_changes')
    .select('product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', b.start).lt('created_at', b.end).order('created_at');
  if (rRes.error) { console.log('ROW ERR', rRes.error.message); continue; }
  const rows = rRes.data;
  const byProd = {};
  rows.forEach(r => (byProd[r.product_id] ||= []).push(r));
  const optCount = p => Array.isArray(p.set_options) ? p.set_options.length : 0;
  let totalOpt = 0, up = 0, so = 0;
  const missing = [], soldout = [], partial = [];
  prods.forEach(p => {
    const n = optCount(p); totalOpt += n;
    const rs = byProd[p.id] || [];
    const u = rs.filter(r => r.change_type === 'price_up').length;
    const s = rs.filter(r => r.change_type === 'sold_out').length;
    up += u; so += s;
    if (!rs.length) missing.push({ id: p.id, opts: n, status: p.status, stock: p.stock, name: String(p.name).slice(0, 30) });
    if (s) soldout.push({ id: p.id, status: p.status, stock: p.stock, name: String(p.name).slice(0, 30), up: u });
  });
  console.log(`== ${b.label} band ${b.ids[0]}-${b.ids[1]} products ${prods.length} sumOpts ${totalOpt} up ${up} soldOut ${so} diff ${totalOpt - up} missingOpts ${missing.reduce((s, m) => s + m.opts, 0)}`);
  console.log('   missing', JSON.stringify(missing));
  console.log('   soldout', JSON.stringify(soldout));
  console.log('   rowsTotal', rows.length, 'distinct', new Set(rows.map(r => r.product_id)).size);
  let badN = 0, badO = 0, ratios = [], big = [];
  rows.filter(r => r.change_type === 'price_up').forEach(r => {
    const sn = Number(r.new_value?.source), wn = Number(r.new_value?.wholesale);
    const so2 = Number(r.old_value?.source), wo = Number(r.old_value?.wholesale);
    if (Number.isFinite(sn) && Number.isFinite(wn)) {
      if (Math.floor(sn * 1.25 + 0.5) !== wn) badN++;
      if (Math.floor(so2 * 1.25 + 0.5) !== wo) badO++;
      if (so2 > 0) { const rt = sn / so2; ratios.push(rt); if (rt >= 1.10) big.push({ id: r.product_id, opt: r.old_value?.option, so2, sn, rt: +rt.toFixed(4) }); }
    }
  });
  ratios.sort((a, b2) => a - b2);
  console.log(`   halfup new bad ${badN} old bad ${badO} | ratio min ${ratios[0]?.toFixed(6)} med ${ratios[Math.floor(ratios.length / 2)]?.toFixed(6)} max ${ratios.at(-1)?.toFixed(6)} | >=1.10 ${big.length}`, JSON.stringify(big));
  const noRows = prods.filter(p => !byProd[p.id]).map(p => ({ id: p.id, checked: p.sd_last_checked_at, status: p.status, stock: p.stock, opts: optCount(p) }));
  console.log('   noRows', JSON.stringify(noRows));
}

// next band prediction
const q = await db.from('products_admin')
  .select('id,sd_last_checked_at').not('sd_product_id', 'is', null)
  .order('sd_last_checked_at', { ascending: true, nullsFirst: true }).order('id', { ascending: true }).limit(45);
const ids = q.data.map(p => p.id);
console.log('NEXT45', ids.join(','), '| nulls', q.data.filter(p => !p.sd_last_checked_at).length, '| 41st', ids[40]);
const cnt = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_product_id', 'is', null).is('sd_last_checked_at', null);
console.log('NULL remaining', cnt.count);
// 24h window
const since = new Date(Date.now() - 86400000).toISOString();
const ch = await db.from('sd_product_changes').select('product_id,change_type', { count: 'exact' }).gte('created_at', since);
const t = {};
ch.data.forEach(r => t[r.change_type] = (t[r.change_type] || 0) + 1);
console.log('24h since', since, 'total', ch.count, JSON.stringify(t));
process.exit(0);
