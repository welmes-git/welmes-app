import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const fams=[
 ['アパガード　アパキッズ','%アパガード　アパキッズ%'],
 ['麗白　ハトムギ','%麗白　ハトムギ%'],
 ['肌ラボ　白潤','%肌ラボ　白潤%'],
 ['ジレット','%ジレット%'],
];
for(const [label,pat] of fams){
  const {data}=await db.from('products_admin').select('id,status,stock,name,sd_last_checked_at,set_options').like('name',pat).order('id');
  const act=data.filter(d=>d.status==='active');
  console.log(`== ${label}: total ${data.length} active ${act.length} inactive ${data.length-act.length}`);
  data.forEach(d=>console.log(`   ${d.id} ${d.status} s${d.stock} opts${(d.set_options||[]).length} chk${(d.sd_last_checked_at||'NULL').slice(11,19)} ${d.name.slice(0,42)}`));
}
