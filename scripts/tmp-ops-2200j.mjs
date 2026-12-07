import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// oldest non-NULL chk + queue position
const {data:o}=await db.from('products_admin').select('id,sd_last_checked_at').not('sd_product_id','is',null).not('sd_last_checked_at','is',null).order('sd_last_checked_at',{ascending:true}).limit(5);
console.log('oldest non-NULL chk:',o.map(x=>x.id+'@'+x.sd_last_checked_at.slice(0,16)).join(' '));
const {count:nulls}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).is('sd_last_checked_at',null);
console.log('NULLs',nulls,'-> first non-NULL at queue pos',nulls+1,'=',((nulls+1)/40).toFixed(1)+'h');
// 販売終了 active composition
const {data:a}=await db.from('products_admin').select('id,sd_last_checked_at').like('name','%【販売終了】%').eq('status','active');
const never=a.filter(x=>!x.sd_last_checked_at).length;
const today=a.filter(x=>x.sd_last_checked_at&&x.sd_last_checked_at>='2026-11-27T00:00:00Z').length;
const y=a.filter(x=>x.sd_last_checked_at&&x.sd_last_checked_at>='2026-11-26T00:00:00Z'&&x.sd_last_checked_at<'2026-11-27T00:00:00Z').length;
const older=a.filter(x=>x.sd_last_checked_at&&x.sd_last_checked_at<'2026-11-26T00:00:00Z').length;
console.log('販売終了 active',a.length,'= never',never,'+ today',today,'+ 11-26',y,'+ older',older,'=',never+today+y+older);
