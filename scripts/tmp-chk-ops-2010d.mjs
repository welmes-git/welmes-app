import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
// all 販売終了 products
let all=[], from=0;
while(true){
  const {data,error}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,sd_product_id').like('name','%【販売終了】%').order('id').range(from,from+499);
  if(error) throw new Error(error.message);
  all=all.concat(data); if(data.length<500) break; from+=500;
}
console.log('total 販売終了', all.length);
const act=all.filter(p=>p.status==='active');
const inact=all.filter(p=>p.status!=='active');
console.log('active',act.length,'inactive',inact.length);
console.log('active never checked', act.filter(p=>!p.sd_last_checked_at).length);
console.log('active checked', act.filter(p=>p.sd_last_checked_at).length);
console.log('inactive list', inact.map(p=>p.id+':'+p.status).join(','));
// how many checked since 11-25 13:00 JST (04:00Z)
const since='2026-11-25T04:00:00Z';
const checkedRecently=all.filter(p=>p.sd_last_checked_at && p.sd_last_checked_at>since);
console.log('checked since 11-25 13:00 JST:', checkedRecently.length, 'active:', checkedRecently.filter(p=>p.status==='active').length);
// queue position estimate for never-checked
const {count:nullCount}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).is('sd_last_checked_at',null);
const {count:nnCount}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null);
console.log('sd-linked',nnCount,'never checked',nullCount,'coverage',((nnCount-nullCount)/nnCount*100).toFixed(2)+'%');
