import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

const b = { label: '23:10', ids: [2412, 2451], start: '2026-11-26T14:10:00Z', end: '2026-11-26T14:45:00Z' };
const pRes = await db.from('products_admin')
  .select('id,name,status,stock,sd_last_checked_at,set_options')
  .gte('id', b.ids[0]).lte('id', b.ids[1]).order('id');
const prods = pRes.data || [];
const rRes = await db.from('sd_product_changes')
  .select('product_id,change_type,old_value,new_value,created_at')
  .gte('created_at', b.start).lt('created_at', b.end).order('created_at');
const rows = rRes.data || [];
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
  if (!rs.length) missing.push({ id: p.id, opts: n, status: p.status, stock: p.stock, name: String(p.name).slice(0, 34) });
  if (s) soldout.push({ id: p.id, status: p.status, stock: p.stock, opts: n, up: u, name: String(p.name).slice(0, 40) });
  if (u > 0 && u < n) partial.push({ id: p.id, opts: n, up: u });
});
console.log(`== ${b.label} band ${b.ids[0]}-${b.ids[1]} products ${prods.length} sumOpts ${totalOpt} up ${up} soldOut ${so} diff ${totalOpt - up} missingOpts ${missing.reduce((s, m) => s + m.opts, 0)}`);
console.log('missing', JSON.stringify(missing));
console.log('soldout count', soldout.length);
console.log(JSON.stringify(soldout, null, 0));
console.log('partial', JSON.stringify(partial));
console.log('rows', rows.length, 'distinct', new Set(rows.map(r => r.product_id)).size);
let badN = 0, ratios = [];
rows.filter(r => r.change_type === 'price_up').forEach(r => {
  const sn = Number(r.new_value?.source), wn = Number(r.new_value?.wholesale);
  const so2 = Number(r.old_value?.source);
  if (Number.isFinite(sn) && Number.isFinite(wn)) { if (Math.floor(sn * 1.25 + 0.5) !== wn) badN++; }
  if (so2 > 0 && Number.isFinite(sn)) ratios.push(sn / so2);
});
ratios.sort((a, b2) => a - b2);
console.log('halfup bad', badN, 'ratio med', ratios[Math.floor(ratios.length / 2)]?.toFixed(6), 'max', ratios.at(-1)?.toFixed(6), '| >=1.10', ratios.filter(r => r >= 1.10).length);
// Gilette line check
const g = await db.from('products_admin').select('id,name,status,stock,set_options').ilike('name', '%ジレット%').order('id');
const gi = g.data || [];
console.log('ジレット products total', gi.length, 'inactive', gi.filter(p => p.status === 'inactive').length, 'active', gi.filter(p => p.status === 'active').length);
console.log('by id range: 2400-2460', gi.filter(p => p.id >= 2400 && p.id <= 2460).map(p => `${p.id}:${p.status}/${p.stock}`).join(' '));
process.exit(0);
