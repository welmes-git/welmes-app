import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
// 1) 24h change totals by type
const since = new Date(Date.now() - 86400000).toISOString();
let all=[], from=0;
while(true){
  const {data,error}=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value').gte('created_at',since).order('created_at').range(from,from+999);
  if(error) throw new Error(error.message);
  all=all.concat(data); if(data.length<1000) break; from+=1000;
}
const c={}; all.forEach(r=>c[r.change_type]=(c[r.change_type]||0)+1);
console.log('since',since,'rows',all.length,JSON.stringify(c));
// 2) 販売終了 population
const {count:endCount}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%');
const {count:endActive}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%').eq('status','active');
const {count:endNull}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%').eq('status','active').is('sd_last_checked_at',null);
console.log('販売終了 total',endCount,'active',endActive,'active+never checked',endNull);
// 3) no_sets products from today's log window - list ids of products that had zero rows in their band but were targeted
// we know: 2050,2159,2160,2195,2200,2201,2257,2284,2285,2302
const ids=[2050,2159,2160,2195,2200,2201,2257,2284,2285,2302];
const {data:prods}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options').in('id',ids).order('id');
prods.forEach(p=>{
  const opts=Array.isArray(p.set_options)?p.set_options.length:null;
  console.log(p.id, '|', p.status, 'stock', p.stock, '| opts', opts, '| checked', p.sd_last_checked_at, '|', p.name.slice(0,34));
});
