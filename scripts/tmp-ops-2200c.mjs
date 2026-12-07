import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// K10: 販売終了 + active + checked TODAY (i.e. checked and still left active)
const {data:a}=await db.from('products_admin').select('id,name,stock,sd_last_checked_at').like('name','%【販売終了】%').eq('status','active').not('sd_last_checked_at','is',null).gte('sd_last_checked_at','2026-11-27T00:00:00Z').order('sd_last_checked_at');
console.log('=== 販売終了 + active + checked today:',a.length);
a.forEach(x=>console.log('  ',x.id,'st='+x.stock,'chk='+x.sd_last_checked_at.slice(11,16)+'Z','|',x.name.replace('【販売終了】','').slice(0,44)));
// also yesterday for continuity
const {data:b}=await db.from('products_admin').select('id').like('name','%【販売終了】%').eq('status','active').not('sd_last_checked_at','is',null).gte('sd_last_checked_at','2026-11-26T00:00:00Z').lt('sd_last_checked_at','2026-11-27T00:00:00Z');
console.log('checked 11-26 and still active:',b.length);
// 販売終了 active never checked
const {count:never}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%').eq('status','active').is('sd_last_checked_at',null);
console.log('販売終了 active never checked:',never);
