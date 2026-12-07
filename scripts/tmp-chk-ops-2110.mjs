import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

const bands = [
  { label: '20:10', ids: [2292, 2331], start: '2026-11-26T11:10:00Z', end: '2026-11-26T11:40:00Z' },
  { label: '21:10', ids: [2332, 2371], start: '2026-11-26T12:10:00Z', end: '2026-11-26T12:40:00Z' },
];

for (const b of bands) {
  const pRes = await db.from('products_admin')
    .select('id,name,status,stock,sd_product_id,sd_last_checked_at,set_options')
    .gte('id', b.ids[0]).lte('id', b.ids[1]).order('id');
  if (pRes.error) { console.log('PROD ERR', b.label, pRes.error.message); continue; }
  const prods = pRes.data;
  const rRes = await db.from('sd_product_changes')
    .select('product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', b.start).lt('created_at', b.end).order('created_at');
  if (rRes.error) { console.log('ROW ERR', b.label, rRes.error.message); continue; }
  const rows = rRes.data;
  const byProd = {};
  rows.forEach(r => (byProd[r.product_id] ||= []).push(r));
  const optCount = p => Array.isArray(p.set_options) ? p.set_options.length : 0;
  let totalOpt = 0, upRows = 0, soldOutRows = 0;
  const missing = [], soldout = [], partial = [];
  prods.forEach(p => {
    const n = optCount(p);
    totalOpt += n;
    const rs = byProd[p.id] || [];
    const up = rs.filter(r => r.change_type === 'price_up').length;
    const so = rs.filter(r => r.change_type === 'sold_out').length;
    upRows += up; soldOutRows += so;
    if (!rs.length) missing.push({ id: p.id, opts: n, status: p.status, stock: p.stock, name: String(p.name).slice(0, 30) });
    if (so) soldout.push({ id: p.id, status: p.status, stock: p.stock, name: String(p.name).slice(0, 30), up });
    if (up > 0 && up < n) partial.push({ id: p.id, opts: n, up });
  });
  const missingOpts = missing.reduce((s, m) => s + m.opts, 0);
  console.log(`== ${b.label} band ${b.ids[0]}-${b.ids[1]} products ${prods.length} sumOpts ${totalOpt} upRows ${upRows} soldOutRows ${soldOutRows} diff(opt-up) ${totalOpt - upRows}`);
  console.log('   missing', JSON.stringify(missing));
  console.log('   missingOpts', missingOpts);
  console.log('   soldout', JSON.stringify(soldout));
  console.log('   partialUp', JSON.stringify(partial));
  let bad = [], checked = 0;
  rows.filter(r => r.change_type === 'price_up').forEach(r => {
    const o = Number(r.old_value), n = Number(r.new_value);
    if (Number.isFinite(o) && Number.isFinite(n)) {
      checked++;
      const exp = Math.floor(o * 1.25 + 0.5);
      if (exp !== n) bad.push({ id: r.product_id, o, n, exp });
    }
  });
  console.log('   halfup checked', checked, 'bad', bad.length, JSON.stringify(bad.slice(0, 6)));
  const ids = [...new Set(rows.map(r => r.product_id))].sort((a, b) => a - b);
  console.log('   distinct products', ids.length, 'ids', ids.join(','));
  const unchecked = prods.filter(p => !byProd[p.id]).map(p => ({ id: p.id, checked: p.sd_last_checked_at, status: p.status, stock: p.stock }));
  console.log('   noRows', JSON.stringify(unchecked));
}
process.exit(0);
