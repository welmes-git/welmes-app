import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
for (const id of [2294,2298]) {
  const {data:rows}=await db.from('sd_product_changes').select('change_type,old_value,new_value,created_at').eq('product_id',id).order('created_at',{ascending:false}).limit(4);
  console.log('--- ',id);
  rows.forEach(r=>console.log('  ',r.created_at,r.change_type,JSON.stringify(r.old_value).slice(0,110),'->',JSON.stringify(r.new_value).slice(0,110)));
}
const {data:one}=await db.from('products_admin').select('set_options').eq('id',2294).limit(1);
console.log(JSON.stringify(one[0].set_options).slice(0,600));
