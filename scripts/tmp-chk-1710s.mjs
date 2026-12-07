import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth=await db.auth.signInWithPassword({email:process.env.WELMES_ADMIN_EMAIL,password:process.env.WELMES_ADMIN_PASSWORD});
if(auth.error) throw new Error('login fail');
// 花王 run 3177-3216 count
const {data:p}=await db.from('products_admin').select('id,name').gte('id',3177).lte('id',3216).order('id');
let cnt=0;p.forEach(x=>{if(x.name.startsWith('【花王】'))cnt++;});
console.log('花王 in 3177-3216:',cnt,'/',p.length);
// first product not 花王
const nx=p.find(x=>!x.name.startsWith('【花王】'));
console.log('first non-kao',JSON.stringify(nx&&{id:nx.id,n:nx.name.slice(0,30)}));
// price_up per product in 17:10 run, top
const {data:run}=await db.from('sd_product_changes').select('product_id,old_value,new_value').gte('created_at','2026-11-27T08:10:00Z').lt('created_at','2026-11-27T08:20:00Z');
const set=new Set(run.map(r=>r.product_id));
console.log('distinct',set.size);
