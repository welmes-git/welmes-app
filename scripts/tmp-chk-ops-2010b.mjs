import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const bands = [
  { label: '18:10', ids: [2212,2251], start: '2026-11-26T09:10:00Z', end: '2026-11-26T09:30:00Z' },
  { label: '19:10', ids: [2252,2291], start: '2026-11-26T10:10:00Z', end: '2026-11-26T10:30:00Z' },
  { label: '20:10', ids: [2292,2331], start: '2026-11-26T11:10:00Z', end: '2026-11-26T11:40:00Z' },
];
for (const b of bands) {
  const { data: prods } = await db.from('products_admin')
    .select('id,name,status,stock,sd_product_id,sd_last_checked_at,set_options')
    .gte('id', b.ids[0]).lte('id', b.ids[1]).order('id');
  const { data: rows } = await db.from('sd_product_changes')
    .select('product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', b.start).lt('created_at', b.end).order('created_at');
  const byProd = {};
  rows.forEach(r => (byProd[r.product_id] ||= []).push(r));
  const optCount = p => Array.isArray(p.set_options) ? p.set_options.length : null;
  let totalOpt = 0, upRows = 0, missingOpt = 0; const missing = [], soldout = [], partial = [];
  prods.forEach(p => {
    const n = optCount(p);
    totalOpt += (n ?? 0);
    const rs = byProd[p.id] || [];
    const up = rs.filter(r => r.change_type === 'price_up').length;
    upRows += up;
    if (!rs.length) { missing.push({ id: p.id, name: p.name.slice(0,30), opts: n, status: p.status, stock: p.stock }); missingOpt += (n ?? 0); }
    if (rs.some(r => r.change_type === 'sold_out')) soldout.push({ id: p.id, status: p.status, stock: p.stock, name: p.name.slice(0,28) });
  });
  console.log('==', b.label, 'products', prods.length, 'sumOpts', totalOpt, 'upRows', upRows, 'diff', totalOpt - upRows, 'missingOpts', missingOpt);
  console.log('   missing', JSON.stringify(missing));
  console.log('   soldout', JSON.stringify(soldout));
}
