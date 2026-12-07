import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// exact names of the バウンシア duplicates
const ids=[3123,3126,3127,3128,3129,3322,5956,5957,5958,5959,5960,5961,5133];
const {data}=await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at,set_options').in('id',ids).order('id');
data.forEach(x=>console.log(x.id,'|',x.status,'st='+x.stock,'opts='+(x.set_options||[]).length,'sd='+x.sd_product_id,'|',x.name));
console.log('--- 牛乳石鹸 total ---');
const {data:all}=await db.from('products_admin').select('id,name,status,stock').like('name','%牛乳石鹸共進社%');
console.log('count',all.length,'active',all.filter(x=>x.status==='active').length);
const hy=all.filter(x=>x.name.includes('【販売終了】'));
console.log('販売終了 marked',hy.length,hy.map(x=>x.id+(x.status==='active'?'(A)':'(I)')).join(','));
