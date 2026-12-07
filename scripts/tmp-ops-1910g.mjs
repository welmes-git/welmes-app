import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const {data:p}=await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at,sd_product_id,created_at').in('id',[3227,3252,3248]).order('id');
p.forEach(x=>console.log(x.id,x.status,'stock',x.stock,'opts',(x.set_options||[]).length,'sd',x.sd_product_id,'chk',x.sd_last_checked_at,'\n   ',x.name));
// 3227 queue rank
const {data:q}=await db.from('products_admin').select('id').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(6000);
const pos=q.findIndex(x=>x.id===3227);
console.log('\n3227 rank',pos+1,'/',q.length);
// how many products have non-null chk but no changes at all
const {count:nochg}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).not('sd_last_checked_at','is',null);
console.log('checked',nochg);
// count distinct products in sd_product_changes
const {data:all}=await db.from('sd_product_changes').select('product_id').limit(20000);
console.log('distinct changed products',new Set(all.map(x=>x.product_id)).size,'rows',all.length);
