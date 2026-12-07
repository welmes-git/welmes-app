import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const mode = process.argv[2];
if (mode === 'term') {
  const act = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('status','active').ilike('name','%【販売終了】%');
  const allT = await db.from('products_admin').select('id', { count: 'exact', head: true }).ilike('name','%【販売終了】%');
  const inact = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('status','inactive').ilike('name','%【販売終了】%');
  const other = await db.from('products_admin').select('id,status').ilike('name','%【販売終了】%').neq('status','active').neq('status','inactive');
  console.log(JSON.stringify({ total: allT.count, active: act.count, inactive: inact.count, other: other.data }));
}
if (mode === 'soldclass') {
  const since = '2026-11-26T22:20:00.000Z', until = '2026-11-27T22:20:00.000Z';
  const rows = [];
  let from = 0;
  while (true) {
    const { data, error } = await db.from('sd_product_changes').select('id,product_id,change_type,created_at')
      .gte('created_at', since).lt('created_at', until).neq('change_type','price_up')
      .order('id',{ascending:true}).range(from, from+999);
    if (error) throw new Error(error.message);
    rows.push(...data); if (data.length < 1000) break; from += 1000;
  }
  const ids = [...new Set(rows.map(r=>r.product_id))];
  const { data: prods } = await db.from('products_admin').select('id,name,status,stock').in('id', ids);
  const m = new Map((prods||[]).map(p=>[p.id,p]));
  const term = [], real = [];
  for (const id of ids) {
    const p = m.get(id) || {};
    (String(p.name||'').includes('【販売終了】') ? term : real).push({ id, name: (p.name||'').slice(0,40), status: p.status, stock: p.stock, at: rows.find(r=>r.product_id===id)?.created_at });
  }
  console.log(JSON.stringify({ total: ids.length, termCount: term.length, realCount: real.length, term, real }, null, 1));
}
if (mode === 'ten') {
  const since = '2026-11-26T22:20:00.000Z', until = '2026-11-27T22:20:00.000Z';
  const rows = [];
  let from = 0;
  while (true) {
    const { data, error } = await db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value')
      .gte('created_at', since).lt('created_at', until).eq('change_type','price_up')
      .order('id',{ascending:true}).range(from, from+999);
    if (error) throw new Error(error.message);
    rows.push(...data); if (data.length < 1000) break; from += 1000;
  }
  const byP = new Map();
  for (const r of rows) {
    const o = r.old_value?.source, nv = r.new_value?.source;
    if (!o || !nv) continue;
    const pct = (nv/o-1)*100;
    if (pct < 10) continue;
    if (!byP.has(r.product_id)) byP.set(r.product_id, { id: r.product_id, rows: [], first: r.created_at });
    byP.get(r.product_id).rows.push({ opt: r.new_value?.option, from: o, to: nv, pct: +pct.toFixed(2), at: r.created_at });
  }
  console.log(JSON.stringify([...byP.values()], null, 1));
}
if (mode === 'band2') {
  const lo = +process.argv[3], hi = +process.argv[4];
  const { data, error } = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options').gte('id',lo).lte('id',hi).order('id');
  if (error) throw new Error(error.message);
  let optSum = 0; for (const r of data) optSum += (r.set_options||[]).length;
  console.log(JSON.stringify({ count: data.length, optSum, rows: data.map(r=>({id:r.id,st:r.status,stock:r.stock,o:(r.set_options||[]).length,chk:r.sd_last_checked_at,n:(r.name||'').slice(0,34)})) }, null, 0));
}
process.exit(0);
