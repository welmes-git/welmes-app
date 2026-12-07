import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const q=async(f)=>(await f).count;
const S1='2026-11-26T12:12:09.492Z', S2='2026-11-26T13:26:58.252Z';
console.log('evicted[S1,S2)=',await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',S1).lt('created_at',S2)));
console.log('2319 - 60 =',2319-60);
console.log('after 22:10 run (13:10:04Z):',await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gt('created_at','2026-11-27T13:16:30Z')));
// 3271/3272 price_up same run?
const {data:r}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').in('product_id',[3270,3271,3272,3273,3274]).gte('created_at','2026-11-27T11:10:05Z').lte('created_at','2026-11-27T11:16:00Z').order('product_id');
r.forEach(x=>console.log(x.product_id,x.change_type,x.old_value.option||'stock','->',x.new_value.option||'stock',x.old_value.source??x.old_value.stock,'->',x.new_value.source??x.new_value.stock));
