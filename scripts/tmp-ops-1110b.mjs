import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

const n = p => Array.isArray(p.set_options) ? p.set_options.length : 0;

console.log('=== 3802 / 3820 anomaly ===');
const a = (await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options,created_at').in('id', [3800, 3801, 3802, 3803, 3819, 3820]).order('id')).data || [];
for (const p of a) console.log(p.id, p.status, 'stock', p.stock, 'checked', p.sd_last_checked_at, 'opts', n(p), String(p.name).slice(0, 40));

console.log('\n=== ダヴ (Unilever body wash) full state ===');
const dv = [];
let page = 0;
while (true) {
  const q = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options')
    .ilike('name', '%ダヴ%').order('id').range(page * 1000, page * 1000 + 999);
  dv.push(...(q.data || []));
  if ((q.data || []).length < 1000) break;
  page++;
}
const body = dv.filter(p => String(p.name).includes('ボディウォッシュ'));
console.log(`ダヴ total ${dv.length} ボディウォッシュ ${body.length}`);
const byStatus = {};
for (const p of body) {
  const k = `${p.status}/stock${p.stock}`;
  (byStatus[k] ||= []).push(p.id);
}
for (const [k, v] of Object.entries(byStatus)) console.log(k, v.length, JSON.stringify(v));
console.log('alive:', JSON.stringify(body.filter(p => p.status === 'active').map(p => ({ id: p.id, stock: p.stock, nm: String(p.name).replace(/【.*?】/g, '').slice(0, 34) }))));

console.log('\n=== 24h window inflow/outflow ===');
const now = Date.now();
const sinceNow = new Date(now - 86400000).toISOString();
const sincePrev = new Date(now - 86400000 - 5 * 3600000).toISOString(); // wide for outflow calc
let wide = [], pg = 0;
while (true) {
  const q = await db.from('sd_product_changes').select('id,product_id,change_type,created_at')
    .gte('created_at', new Date(now - 86400000 - 8 * 3600000).toISOString())
    .lte('created_at', new Date(now - 86400000 + 8 * 3600000).toISOString())
    .order('id').range(pg * 1000, pg * 1000 + 999);
  wide.push(...(q.data || []));
  if ((q.data || []).length < 1000) break;
  pg++;
}
// outflow: rows older than 24h but newer than 24h+? We approximate: prior baseline window started ~4h earlier.
console.log('rows in [now-32h, now-16h] band:', wide.length);
const cut = new Date(now - 86400000).toISOString();
const outRows = wide.filter(r => r.created_at < cut);
console.log(`older-than-24h rows in sample ${outRows.length} = price_up ${outRows.filter(r => r.change_type === 'price_up').length} + sold ${outRows.filter(r => r.change_type === 'sold_out').length}`);
const inRows = wide.filter(r => r.created_at >= cut);
console.log(`in-window rows ${inRows.length}`);

console.log('\n=== round-by-round 24h inflow (UTC 20:10..02:10) ===');
const roundsUtc = [
  ['20:10Z', '2026-11-27T20:10:00Z', '2026-11-27T20:45:00Z'],
  ['21:10Z', '2026-11-27T21:10:00Z', '2026-11-27T21:45:00Z'],
  ['22:10Z', '2026-11-27T22:10:00Z', '2026-11-27T22:45:00Z'],
  ['01:10Z', '2026-11-28T01:10:00Z', '2026-11-28T01:45:00Z'],
  ['02:10Z', '2026-11-28T02:10:00Z', '2026-11-28T02:45:00Z'],
];
for (const [l, s, e] of roundsUtc) {
  const r = (await db.from('sd_product_changes').select('change_type').gte('created_at', s).lt('created_at', e)).data || [];
  console.log(l, 'rows', r.length, 'up', r.filter(x => x.change_type === 'price_up').length, 'so', r.filter(x => x.change_type === 'sold_out').length);
}

console.log('\n=== brand-level 10%+ round grouping ===');
const win = [];
pg = 0;
while (true) {
  const q = await db.from('sd_product_changes').select('id,product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', sinceNow).order('id').range(pg * 1000, pg * 1000 + 999);
  win.push(...(q.data || []));
  if ((q.data || []).length < 1000) break;
  pg++;
}
const ten = win.filter(r => r.change_type === 'price_up' && (r.new_value.source / r.old_value.source - 1) * 100 >= 10);
const ids = [...new Set(ten.map(r => r.product_id))];
const pr = (await db.from('products_admin').select('id,name').in('id', ids)).data || [];
const nm = Object.fromEntries(pr.map(p => [p.id, String(p.name)]));
const byRound = {};
for (const r of ten) {
  const k = r.created_at.slice(0, 16);
  (byRound[k] ||= new Set()).add(r.product_id);
}
for (const [k, v] of Object.entries(byRound).sort()) console.log(k, [...v].join(','));

console.log('\n=== 3538 vs same-round マンダム (02:10Z) ===');
const r2 = (await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('created_at', '2026-11-28T02:10:00Z').lt('created_at', '2026-11-28T02:45:00Z').eq('change_type', 'price_up').order('id')).data || [];
const r2ids = [...new Set(r2.map(r => r.product_id))];
const r2p = (await db.from('products_admin').select('id,name').in('id', r2ids)).data || [];
const m2 = Object.fromEntries(r2p.map(p => [p.id, String(p.name)]));
const by2 = {};
for (const r of r2) (by2[r.product_id] ||= []).push(r);
for (const [id, rs] of Object.entries(by2).sort((a, b) => a[0] - b[0])) {
  const rates = rs.map(r => ((r.new_value.source / r.old_value.source - 1) * 100).toFixed(2));
  if (/マンダム|ギャツビー|ルシード/.test(m2[id] || '')) console.log(id, rates.join('/'), (m2[id] || '').slice(0, 46));
}
