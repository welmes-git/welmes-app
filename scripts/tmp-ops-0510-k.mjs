import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const ids = [3504, 3505, 3538, 4148];
const { data } = await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').in('product_id', ids).eq('change_type','price_up').order('created_at');
const byP = {};
for (const r of data || []) (byP[r.product_id] ||= []).push(r);
for (const id of ids) {
  const rs = byP[id] || [];
  const pct = rs.map(r => ((r.new_value.wholesale / r.old_value.wholesale - 1) * 100).toFixed(2));
  console.log(`${id}: rows ${rs.length} pct ${pct.join('/')} at ${rs[0]?.created_at} → window start 2026-11-27T20:04:51Z ${rs[0]?.created_at < '2026-11-27T20:04:51Z' ? 'OUTSIDE(유출)' : 'inside'}`);
}
// 4450 vs 4449 line
const { data: sk } = await db.from('products_admin').select('id,name,status,stock,set_options').in('id',[4448,4449,4450,4451,4452]);
(sk||[]).sort((x,y)=>x.id-y.id).forEach(p => console.log(`${p.id} ${p.status}/${p.stock} opt=${(p.set_options||[]).length} ${String(p.name)}`));
