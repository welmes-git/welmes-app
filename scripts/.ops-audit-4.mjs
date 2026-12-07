import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const round = process.argv[2]; // e.g. 2026-11-27T22:1
const rows = []; let from = 0;
while (true) {
  const { data, error } = await db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value')
    .gte('created_at', round + '0:00.000Z').lt('created_at', round + '9:59.999Z')
    .order('id',{ascending:true}).range(from, from+999);
  if (error) throw new Error(error.message);
  rows.push(...data); if (data.length<1000) break; from += 1000;
}
const byP = new Map();
for (const r of rows) {
  if (!byP.has(r.product_id)) byP.set(r.product_id, { id: r.product_id, types: new Set(), pcts: [] });
  const e = byP.get(r.product_id); e.types.add(r.change_type);
  if (r.change_type === 'price_up') {
    const o = r.old_value?.source, n = r.new_value?.source;
    if (o && n) e.pcts.push(+(((n/o)-1)*100).toFixed(2));
  }
}
const { data: prods } = await db.from('products_admin').select('id,name,set_options,status,stock').in('id', [...byP.keys()]);
const m = new Map(prods.map(p=>[p.id,p]));
const out = [...byP.values()].sort((x,y)=>x.id-y.id).map(e=>{
  const p = m.get(e.id)||{};
  return { id: e.id, opts: (p.set_options||[]).length, types: [...e.types].join('+'), pcts: e.pcts, name: (p.name||'').slice(0,34), st: p.status, stock: p.stock };
});
console.log(JSON.stringify({ rows: rows.length, products: out.length, optSum: out.reduce((s,e)=>s+e.opts,0), list: out }, null, 0));
process.exit(0);
