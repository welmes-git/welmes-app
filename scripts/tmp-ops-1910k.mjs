import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const {count:nullc}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).is('sd_last_checked_at',null);
console.log('NULL chk among SD-linked',nullc);
const {count:cov}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).not('sd_last_checked_at','is',null);
console.log('checked',cov,'hours to exhaust NULL at 40/h',(nullc/40).toFixed(1));
// non-null oldest
const {data:o}=await db.from('products_admin').select('id,sd_last_checked_at').not('sd_product_id','is',null).not('sd_last_checked_at','is',null).order('sd_last_checked_at',{ascending:true}).limit(5);
console.log('oldest checked',o.map(x=>x.id+':'+x.sd_last_checked_at).join(' | '));
// 販売終了 active count and status distribution
const {data:hy}=await db.from('products_admin').select('id,status,stock').like('name','%【販売終了】%');
const st={};hy.forEach(x=>st[x.status]=(st[x.status]||0)+1);
console.log('販売終了 total',hy.length,JSON.stringify(st));
