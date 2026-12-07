import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const {data:p}=await db.from('products_admin').select('id,name,jan,sd_product_id,status,stock,set_options,sd_last_checked_at,wholesale_price').in('id',[2257,2302,2284,2285]);
p.forEach(x=>console.log(x.id,'| jan',x.jan,'| sd',x.sd_product_id,'|',x.status,'stock',x.stock,'| opts',(x.set_options||[]).length,'| wp',x.wholesale_price,'|',x.name));
// search all products with same jan
for (const jan of [...new Set(p.map(x=>x.jan))]){
  const {data:same}=await db.from('products_admin').select('id,name,status,sd_product_id').eq('jan',jan).order('id');
  console.log('JAN',jan,'count',same.length, same.map(s=>s.id+':'+s.status+':'+s.sd_product_id).join(' | '));
}
