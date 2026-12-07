import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

const bands = [
  { label: '18:10', ids: [2212, 2251], start: '2026-11-26T09:10:00Z', end: '2026-11-26T09:40:00Z' },
  { label: '19:10', ids: [2252, 2291], start: '2026-11-26T10:10:00Z', end: '2026-11-26T10:40:00Z' },
];
for (const b of bands) {
  const prods = (await db.from('products_admin').select('id,name,status,stock,set_options')
    .gte('id', b.ids[0]).lte('id', b.ids[1]).order('id')).data || [];
  const rows = (await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value')
    .gte('created_at', b.start).lt('created_at', b.end).order('created_at')).data || [];
  const byProd = {}; rows.forEach(r => (byProd[r.product_id] ||= []).push(r));
  const n = p => Array.isArray(p.set_options) ? p.set_options.length : 0;
  let opt = 0, up = 0, so = 0; const miss = [], sold = [];
  prods.forEach(p => {
    opt += n(p); const rs = byProd[p.id] || [];
    const u = rs.filter(r => r.change_type === 'price_up').length, s = rs.filter(r => r.change_type === 'sold_out').length;
    up += u; so += s;
    if (!rs.length) miss.push({ id: p.id, opts: n(p) });
    if (s) sold.push({ id: p.id, status: p.status, stock: p.stock });
  });
  console.log(`${b.label} ${b.ids[0]}-${b.ids[1]} prods ${prods.length} sumOpts ${opt} up ${up} soldOut ${so} rows ${rows.length} diff ${opt - up} missOpts ${miss.reduce((s, m) => s + m.opts, 0)}`);
  console.log('  miss', JSON.stringify(miss), 'sold', JSON.stringify(sold));
}

// final 24h window (paged)
const since = new Date(Date.now() - 86400000).toISOString();
let all = [], page = 0;
while (true) {
  const q = await db.from('sd_product_changes')
    .select('product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', since).order('created_at').range(page * 1000, page * 1000 + 999);
  all.push(...q.data);
  if (q.data.length < 1000) break;
  page++; if (page > 6) break;
}
const c = {}; all.forEach(r => c[r.change_type] = (c[r.change_type] || 0) + 1);
console.log('24h since', since, 'rows', all.length, JSON.stringify(c), 'distinct', new Set(all.map(r => r.product_id)).size);
const ups = all.filter(r => r.change_type === 'price_up');
let ratios = [], bigMap = new Map();
ups.forEach(r => {
  const so2 = Number(r.old_value?.source), sn = Number(r.new_value?.source);
  if (so2 > 0 && Number.isFinite(sn)) {
    const rt = sn / so2; ratios.push(rt);
    if (rt >= 1.10) bigMap.set(r.product_id, (bigMap.get(r.product_id) || 0) + 1);
  }
});
ratios.sort((a, b) => a - b);
console.log('uniform 1.05-1.06', ratios.filter(r => r >= 1.05 && r <= 1.06).length, ((ratios.filter(r => r >= 1.05 && r <= 1.06).length / ratios.length) * 100).toFixed(1) + '%',
  'median', ratios[Math.floor(ratios.length / 2)].toFixed(6), 'min', ratios[0].toFixed(6), 'max', ratios.at(-1).toFixed(6));
console.log('10%+ rows', [...bigMap.values()].reduce((a, b) => a + b, 0), 'products', bigMap.size, [...bigMap.keys()].join(','));
// next band
const q2 = await db.from('products_admin').select('id,sd_last_checked_at').not('sd_product_id', 'is', null)
  .order('sd_last_checked_at', { ascending: true, nullsFirst: true }).order('id', { ascending: true }).limit(45);
const ids = q2.data.map(p => p.id);
console.log('NEXT band', ids[0] + '-' + ids[39], '41st', ids[40], 'nulls', q2.data.filter(p => !p.sd_last_checked_at).length);
const cnt = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_product_id', 'is', null).is('sd_last_checked_at', null);
console.log('NULL remaining', cnt.count);
const inactive = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('status', 'inactive');
console.log('inactive total', inactive.count);
const zero = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('stock', 0);
console.log('stock0 total', zero.count);
process.exit(0);
