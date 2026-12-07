import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
for(const id of [1650,1871,1872]){
  const {data:p}=await db.from('products_admin').select('id,name,status,stock,sd_product_id,set_options').eq('id',id).limit(1);
  console.log('==',id,p[0].status,'s'+p[0].stock,p[0].name.slice(0,46));
  console.log('   opts',JSON.stringify((p[0].set_options||[]).map(o=>o.id+':'+o.sourcePrice)));
  const {data:rows}=await db.from('sd_product_changes').select('change_type,old_value,new_value,created_at').eq('product_id',id).order('created_at');
  rows.forEach(r=>console.log('   ',r.created_at.slice(0,16),r.change_type,r.new_value.option||'',r.old_value.source??r.old_value.stock,'->',r.new_value.source??r.new_value.stock));
}
