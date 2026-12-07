import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const {data:p}=await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at,created_at,updated_at').in('id',[2368,2369,2370,1515,1778,1823,1827,1934]);
p.forEach(x=>console.log(x.id,'|',x.status,'stock',x.stock,'| sd',x.sd_product_id,'| checked',x.sd_last_checked_at,'| created',x.created_at,'| upd',x.updated_at,'|',x.name.slice(0,40)));
// max id / total products
const {count:tot}=await db.from('products_admin').select('id',{count:'exact',head:true});
const {data:mx}=await db.from('products_admin').select('id').order('id',{ascending:false}).limit(1);
console.log('products total',tot,'max id',mx[0].id);
// 21:10 band queue preview: next 45 never-checked by id
const {data:q}=await db.from('products_admin').select('id,sd_last_checked_at').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(45);
console.log('queue head ids', q.map(x=>x.id).join(','));
