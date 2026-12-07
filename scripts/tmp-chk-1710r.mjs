import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
for (const [o,n,lbl] of [[5120,6066,'3146 S1'],[310,389,'3162 S1'],[2930,3680,'3162 S2']]) {
  const {data}=await db.from('sd_product_changes').select('product_id,created_at,old_value,new_value').filter('old_value->>source','eq',String(o)).filter('new_value->>source','eq',String(n));
  console.log(lbl,o+'->'+n,'matches',data.length,data.map(d=>d.product_id).join(','));
}
// distinct products in 17:10 run
const {data:run}=await db.from('sd_product_changes').select('product_id').gte('created_at','2026-11-27T08:10:00Z').lt('created_at','2026-11-27T08:20:00Z');
console.log('run distinct products',new Set(run.map(r=>r.product_id)).size,'rows',run.length);
// 3157 option count
const {data:p}=await db.from('products_admin').select('id,set_options').in('id',[3157,3158,3162]);
p.forEach(x=>console.log(x.id,'opts',x.set_options.length));
