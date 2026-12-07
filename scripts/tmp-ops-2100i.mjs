import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const since='2026-11-26T12:12:09.492Z';
// A: head count no limit
const a=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',since);
console.log('A head-count',a.count,a.error?.message);
// B: count with limit 100 (like --supply)
const b=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value',{count:'exact'}).gte('created_at',since).order('created_at',{ascending:false}).limit(100);
console.log('B limit100-count',b.count,'rows',b.data.length,b.error?.message);
// C: same but order id
const c=await db.from('sd_product_changes').select('id',{count:'exact'}).gte('created_at',since).order('created_at',{ascending:false}).limit(100);
console.log('C limit100 count',c.count,'rows',c.data.length);
// D: range-based full scan count
let all=[],from=0;
while(true){const {data}=await db.from('sd_product_changes').select('id').gte('created_at',since).order('id').range(from,from+999);all=all.concat(data);if(data.length<1000)break;from+=1000;}
console.log('D full scan',all.length);
// E: max created_at
const e=await db.from('sd_product_changes').select('created_at').gte('created_at',since).order('created_at',{ascending:false}).limit(1);
console.log('E latest',e.data[0]?.created_at);
