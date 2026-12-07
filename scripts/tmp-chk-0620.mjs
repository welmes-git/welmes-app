import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const out = {};

// 06:10 band 3660-3699
{
  const ids = []; for (let i = 3660; i <= 3705; i++) ids.push(i);
  const r = await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at').in('id', ids).order('id');
  out.band = r.data.map(x => ({ id: x.id, st: x.status, stock: x.stock, opt: (x.set_options||[]).length, chk: x.sd_last_checked_at ? 'Y' : 'N', nm: (x.name||'').slice(0,34) }));
  out.optSum3660_3699 = out.band.filter(x => x.id <= 3699).reduce((s, x) => s + x.opt, 0);
  out.missing = ids.filter(i => !r.data.find(x => x.id === i));
  out.firstNext = out.band.filter(x => x.id >= 3700).slice(0,3).map(x => x.id);
}

// ダヴ population
{
  const { data } = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at').ilike('name', '%ダヴ%ボディウォッシュ%').order('id');
  out.dav = data.map(x => ({ id: x.id, st: x.status, s: x.stock, chk: x.sd_last_checked_at ? x.sd_last_checked_at.slice(0,16) : 'NULL', nm: x.name.replace('【販売終了】','[終]').slice(0,50) }));
}

// sold_out rows in window with same-second price_up
{
  const since = new Date(Date.now() - 26 * 3600 * 1000).toISOString();
  let all = [], from = 0;
  while (true) {
    const r = await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at', since).order('id').range(from, from + 999);
    if (r.error) throw new Error(r.error.message);
    all = all.concat(r.data);
    if (r.data.length < 1000) break;
    from += 1000;
  }
  const so = all.filter(x => x.change_type === 'sold_out');
  const pu = all.filter(x => x.change_type === 'price_up');
  const puKey = new Set(pu.map(x => x.product_id + '|' + x.created_at));
  out.soldOutAll = so.map(x => ({ id: x.product_id, t: x.created_at.slice(11,19), puSameSec: puKey.has(x.product_id + '|' + x.created_at) }));
  out.soCount = so.length; out.puCount = pu.length;
}

// haiban active list sample
{
  const { data } = await db.from('products_admin').select('id,status,stock,sd_last_checked_at').ilike('name', '%販売終了%').eq('status', 'active').order('id');
  out.haibanActive = data.length;
  out.haibanActiveNoChk = data.filter(x => !x.sd_last_checked_at).length;
}
console.log(JSON.stringify(out, null, 1));
