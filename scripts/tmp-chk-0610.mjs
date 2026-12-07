import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');

const out = {};

// 1) band 3620-3665 option sums + status
{
  const ids = [];
  for (let i = 3620; i <= 3665; i++) ids.push(i);
  const r = await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at').in('id', ids).order('id');
  if (r.error) throw new Error(r.error.message);
  out.band = r.data.map(x => ({ id: x.id, st: x.status, stock: x.stock, opt: (x.set_options||[]).length, chk: x.sd_last_checked_at ? 'Y' : 'N', name: (x.name||'').slice(0, 40) }));
  out.bandMissing = ids.filter(i => !r.data.find(x => x.id === i));
}

// 2) 05:10 band 3620-3659 total option sum
out.bandOptSum = (out.band.filter(x => x.id >= 3620 && x.id <= 3659).reduce((s, x) => s + x.opt, 0));

// 3) dav remaining + errors
{
  const r = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options').in('id', [3592, 3595, 3596, 3597, 3507, 3653, 3633, 3658, 3629, 3630, 3635, 3651]).order('id');
  out.watch = r.data.map(x => ({ id: x.id, st: x.status, stock: x.stock, opt: (x.set_options||[]).length, chk: x.sd_last_checked_at, name: (x.name||'').slice(0, 46) }));
}

// 4) global counters
{
  const { count: total } = await db.from('products_admin').select('*', { count: 'exact', head: true });
  const { count: nullChk } = await db.from('products_admin').select('*', { count: 'exact', head: true }).is('sd_last_checked_at', null);
  const { count: inactive } = await db.from('products_admin').select('*', { count: 'exact', head: true }).eq('status', 'inactive');
  const { count: stock0 } = await db.from('products_admin').select('*', { count: 'exact', head: true }).eq('stock', 0);
  const { count: sdLinked } = await db.from('products_admin').select('*', { count: 'exact', head: true }).not('sd_product_id', 'is', null);
  out.global = { total, nullChk, inactive, stock0, sdLinked, covered: total - nullChk };
}

// 5) 【販売終了】 count + active
{
  const { data } = await db.from('products_admin').select('id,status').ilike('name', '%販売終了%');
  out.haiban = { total: data.length, active: data.filter(x => x.status === 'active').length };
}

// 6) 24h window changes
{
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  let all = [], from = 0;
  while (true) {
    const r = await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('created_at', since).order('id').range(from, from + 999);
    if (r.error) throw new Error(r.error.message);
    all = all.concat(r.data);
    if (r.data.length < 1000) break;
    from += 1000;
  }
  out.window = { since, total: all.length };
  const pu = all.filter(x => x.change_type === 'price_up');
  const so = all.filter(x => x.change_type === 'sold_out');
  out.window.priceUp = pu.length;
  out.window.soldOut = so.length;
  out.window.types = all.reduce((m, x) => (m[x.change_type] = (m[x.change_type] || 0) + 1, m), {});
  // 10%+
  const hi = pu.filter(x => x.new_value?.source && x.old_value?.source && x.new_value.source / x.old_value.source >= 1.10);
  const byProd = {};
  for (const h of hi) {
    const p = h.product_id;
    byProd[p] = byProd[p] || { rows: 0, rates: [] };
    byProd[p].rows++;
    byProd[p].rates.push((h.new_value.source / h.old_value.source - 1) * 100);
  }
  out.window.hi10 = { rows: hi.length, products: Object.keys(byProd).length, detail: byProd };
  // multipliers
  const mults = {};
  for (const h of pu) {
    if (!h.new_value?.source || !h.old_value?.source) continue;
    const m = (h.new_value.source / h.old_value.source).toFixed(3);
    mults[m] = (mults[m] || 0) + 1;
  }
  out.window.multTop = Object.entries(mults).sort((a, b) => b[1] - a[1]).slice(0, 12);
  // sold_out product ids
  out.window.soldOutIds = [...new Set(so.map(x => x.product_id))];
  // validation: wholesale = round(source*1.25), original = round(wholesale*1.5)
  let bad = 0;
  for (const h of pu) {
    const n = h.new_value || {};
    if (n.source == null || n.wholesale == null || n.original == null) continue;
    if (Math.round(n.source * 1.25) !== n.wholesale) bad++;
    else if (Math.round(n.wholesale * 1.5) !== n.original) bad++;
  }
  out.window.valBad = bad;
  out.window.valChecked = pu.length;
}

console.log(JSON.stringify(out, null, 1));
