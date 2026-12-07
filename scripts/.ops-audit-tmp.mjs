import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from '/Users/kimmingyu/Developer/WELMES/app/scripts/lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const mode = process.argv[2];
if (mode === 'band') {
  const lo = +process.argv[3], hi = +process.argv[4];
  const { data, error } = await db.from('products_admin')
    .select('id,name,status,stock,sd_last_checked_at,set_options').gte('id', lo).lte('id', hi).order('id');
  if (error) throw new Error(error.message);
  let optSum = 0;
  const rows = data.map(r => {
    const opts = Array.isArray(r.set_options) ? r.set_options.length : 0;
    optSum += opts;
    return { id: r.id, status: r.status, stock: r.stock, chk: r.sd_last_checked_at, opts, name: (r.name||'').slice(0,40) };
  });
  console.log(JSON.stringify({ count: data.length, optSum, rows }, null, 0));
}
if (mode === 'changes') {
  const since = process.argv[3];
  const { data, error, count } = await db.from('sd_product_changes')
    .select('product_id,change_type,created_at', { count: 'exact' })
    .gte('created_at', since).order('id', { ascending: true }).limit(5000);
  if (error) throw new Error(error.message);
  const byType = {};
  for (const r of data) byType[r.change_type] = (byType[r.change_type]||0)+1;
  const sold = data.filter(r => r.change_type !== 'price_up').map(r => ({ p: r.product_id, t: r.change_type, at: r.created_at }));
  console.log(JSON.stringify({ since, count, byType, sold }, null, 0));
}
if (mode === 'state') {
  const total = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_product_id','is',null);
  const cov = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_product_id','is',null).not('sd_last_checked_at','is',null);
  const inact = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('status','inactive');
  const zero = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('stock',0);
  const actZero = await db.from('products_admin').select('id,name,stock,sd_last_checked_at').eq('status','active').eq('stock',0);
  const term = await db.from('products_admin').select('id,status', { count: 'exact' }).ilike('name','%【販売終了】%').limit(2000);
  const termActive = (term.data||[]).filter(r=>r.status==='active').length;
  console.log(JSON.stringify({ sdLinked: total.count, covered: cov.count, inactive: inact.count, stockZero: zero.count, activeZero: actZero.data, termTotal: term.count, termActive }));
}
if (mode === 'ids') {
  const ids = process.argv.slice(3).map(Number);
  const { data, error } = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options').in('id', ids);
  if (error) throw new Error(error.message);
  console.log(JSON.stringify(data.map(r=>({id:r.id,status:r.status,stock:r.stock,chk:r.sd_last_checked_at,opts:(r.set_options||[]).length,name:(r.name||'').slice(0,50)})), null, 0));
}
process.exit(0);
