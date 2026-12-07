import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const unmarked=[1503,1509,1643,1645,1646,1647,1696,2050,2159,2160,2200,2396];
const {data:p}=await db.from('products_admin').select('id,jan,name,sd_product_id,status,stock,set_options').in('id',unmarked).order('id');
for(const x of p){
  const {data:same}=await db.from('products_admin').select('id,status,sd_product_id,stock').eq('jan',x.jan).neq('id',x.id).order('id');
  console.log(x.id,'| jan',x.jan,'| sd',x.sd_product_id,'| dupJAN',same.length, same.map(s=>s.id+'/'+s.status+'/'+s.sd_product_id+'/s'+s.stock).join(' '),'|',x.name.slice(0,26));
}
