// READ-ONLY — 24h 창 확정값 + 09:10 대역 구성
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const NOW = new Date();
const WIN_START = new Date(NOW.getTime() - 86_400_000);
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
const pu = rows.filter(r => r.change_type === 'price_up');
const so = rows.filter(r => r.change_type === 'sold_out');
console.log('WINDOW_SETTLED', JSON.stringify({
  at: NOW.toISOString(), since: WIN_START.toISOString(),
  total: rows.length, price_up: pu.length, sold_out: so.length,
  soldOutUnique: new Set(so.map(r => r.product_id)).size,
}));

// JST hour buckets last 3
const b = {};
for (const r of rows) {
  const k = new Date(new Date(r.created_at).getTime() + 9 * 3600_000).toISOString().slice(0, 13);
  b[k] = b[k] || { t: 0, p: 0, s: 0 }; b[k].t++; b[k][r.change_type === 'price_up' ? 'p' : 's']++;
}
console.log('HOURS', JSON.stringify(Object.keys(b).sort().slice(-4).map(k => [k, b[k]])));

// band composition 4663-4702
const { data: band } = await db.from('products_admin').select('id,name,status,stock,set_options').gte('id', 4663).lte('id', 4702).order('id');
const brand = (n) => (n.match(/【([^】]+)】/g) || []).slice(0, 1).join('');
const tally = {};
for (const p of band) { const k = brand(p.name) || '(none)'; tally[k] = (tally[k] || 0) + 1; }
console.log('BAND_BRANDS', JSON.stringify({ tally, count: band.length }));

// sold_out in 09:10 same-second price_up?
const { data: soRows } = await db.from('sd_product_changes').select('product_id,created_at,change_type')
  .gte('created_at', '2026-11-29T00:10:00Z').lt('created_at', '2026-11-29T00:16:00Z').eq('change_type', 'sold_out');
const sec = (d) => new Date(d).toISOString().slice(0, 19);
const puSecs = new Set(rows.filter(r => r.change_type === 'price_up').map(r => sec(r.created_at)));
const { data: puRows0910 } = await db.from('sd_product_changes').select('product_id,created_at')
  .gte('created_at', '2026-11-29T00:10:00Z').lt('created_at', '2026-11-29T00:16:00Z').eq('change_type', 'price_up');
const puSecSet = new Set(puRows0910.map(r => sec(r.created_at)));
console.log('SOLD_OUT_SAME_SECOND', JSON.stringify(soRows.map(r => [r.product_id, sec(r.created_at), puSecSet.has(sec(r.created_at))])));

// 4665/4697 name termination flag
const { data: t } = await db.from('products_admin').select('id,name,status,stock').in('id', [4665, 4697]);
console.log('TERMFLAG', JSON.stringify(t.map(p => [p.id, p.name.includes('【販売終了】'), p.status, p.stock])));
