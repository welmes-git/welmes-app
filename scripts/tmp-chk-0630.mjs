import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const out = {};

// ダヴ duplicates: sd ids + jan + created_at
{
  const { data } = await db.from('products_admin').select('id,name,status,stock,sd_product_id,jan_code,created_at,sd_last_checked_at,source_url').ilike('name', '%ダヴ%ボディウォッシュ%').order('id');
  out.dav = data.map(x => ({ id: x.id, st: x.status, s: x.stock, sd: x.sd_product_id, jan: x.jan_code, cr: (x.created_at||'').slice(0,10), chk: x.sd_last_checked_at ? 'Y' : 'N', nm: x.name.replace('【販売終了】','[終]') }));
  // group by normalized name
  const norm = s => s.replace('【販売終了】','').replace(/[【】\s　]/g,'');
  const g = {};
  for (const x of out.dav) { const k = norm(x.nm); (g[k] = g[k] || []).push(x); }
  out.dupGroups = Object.entries(g).filter(([k, v]) => v.length > 1).map(([k, v]) => ({ name: k.slice(0,44), n: v.length, ids: v.map(y => `${y.id}:${y.st}:${y.chk}`) }));
  out.davTotal = out.dav.length;
  out.davNull = out.dav.filter(x => x.chk === 'N').length;
}

// haiban active list
{
  const { data } = await db.from('products_admin').select('id,status,stock,sd_last_checked_at,name').ilike('name', '%販売終了%').eq('status','active').order('id');
  out.haibanActiveIds = data.map(x => x.id);
  out.haibanActiveNull = data.filter(x => !x.sd_last_checked_at).map(x => x.id);
}

// 24h window: id-ordered pagination, exact
{
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  let all = [], from = 0;
  while (true) {
    const r = await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at', since).order('id', { ascending: true }).range(from, from + 999);
    if (r.error) throw new Error(r.error.message);
    all = all.concat(r.data);
    if (r.data.length < 1000) break;
    from += 1000;
  }
  out.w = { since, total: all.length, price_up: all.filter(x => x.change_type === 'price_up').length, sold_out: all.filter(x => x.change_type === 'sold_out').length, minT: all.length ? all[0].created_at : null, maxT: all.length ? all[all.length-1].created_at : null };
  // per-hour run buckets (UTC hour of created_at)
  const b = {};
  for (const x of all) { const h = x.created_at.slice(0,13); b[h] = b[h] || { pu: 0, so: 0 }; b[h][x.change_type === 'price_up' ? 'pu' : 'so']++; }
  out.hourBuckets = b;
}

// next band 3700-3745 option sum + NULL check
{
  const ids = []; for (let i = 3700; i <= 3745; i++) ids.push(i);
  const r = await db.from('products_admin').select('id,status,set_options,sd_last_checked_at').in('id', ids).order('id');
  out.next = r.data.map(x => ({ id: x.id, opt: (x.set_options||[]).length, chk: x.sd_last_checked_at ? 'Y' : 'N' }));
  out.nextOptSum3700_3739 = out.next.filter(x => x.id <= 3739).reduce((s, x) => s + x.opt, 0);
  out.nextMissing = ids.filter(i => !r.data.find(x => x.id === i));
  out.next41 = out.next.filter(x => x.id >= 3740).slice(0,3).map(x => x.id);
}
console.log(JSON.stringify(out, null, 1));
