import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });

// 1. gaps 3227, 3312 exist?
const {data:g}=await db.from('products_admin').select('id,status,stock,sd_last_checked_at,sd_product_id').in('id',[3227,3312,3252,3282,3294,3322]);
console.log('GAP-CHECK', JSON.stringify(g));

// 2. per-run bands: option sums for selected products
const runs=[['17:10','2026-11-27T08:10:05Z','2026-11-27T08:14:00Z',3137,3176],['18:10','2026-11-27T09:10:05Z','2026-11-27T09:14:00Z',3177,3216],['19:10','2026-11-27T10:10:05Z','2026-11-27T10:14:30Z',3217,3257],['20:10','2026-11-27T11:10:05Z','2026-11-27T11:14:30Z',3258,3297],['21:10','2026-11-27T12:10:05Z','2026-11-27T12:14:30Z',3298,3338]];
for(const [n,s,e,lo,hi] of runs){
  let all=[],from=0;
  while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at',s).lte('created_at',e).order('id').range(from,from+999);all=all.concat(data);if(data.length<1000)break;from+=1000;}
  const pu=all.filter(x=>x.change_type==='price_up');
  const so=all.filter(x=>x.change_type==='sold_out');
  const puP=new Set(pu.map(x=>x.product_id));
  const {data:pa}=await db.from('products_admin').select('id,set_options').in('id',[...puP]);
  const optSum=pa.reduce((a,x)=>a+(x.set_options||[]).length,0);
  // band option sum: all products in band that exist
  const {data:band}=await db.from('products_admin').select('id,set_options').gte('id',lo).lte('id',hi);
  const bandOpt=band.reduce((a,x)=>a+(x.set_options||[]).length,0);
  console.log(n,'pu='+pu.length,'so='+so.length,'puProducts='+puP.size,'optSumOfPU='+optSum,'bandProducts='+band.length,'bandOptSum='+bandOpt,'bandMinusPUopt='+(bandOpt-optSum));
}
