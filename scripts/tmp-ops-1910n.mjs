import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// was 3248 auto-inactivated in this run? check updated_at / status history not available; check stock
const {data:x}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options,updated_at').eq('id',3248);
console.log('3248',x[0].status,'stock',x[0].stock,'updated',x[0].updated_at,'opts',x[0].set_options.map(o=>o.id+':'+o.unitsPerSet).join(','));
// how many 販売終了 went inactive recently (updated_at today)
const {data:hy}=await db.from('products_admin').select('id,status,updated_at').like('name','%【販売終了】%').eq('status','inactive').gte('updated_at','2026-11-27T00:00:00Z').order('updated_at');
console.log('販売終了 inactive updated today:',hy.length, hy.map(h=>h.id+'@'+h.updated_at.slice(11,16)).join(' '));
// active ones with 410 history
const {data:a}=await db.from('products_admin').select('id,status,stock,sd_last_checked_at').in('id',[3085,3086,3252,3129,3018,3073]).order('id');
a.forEach(v=>console.log('E',v.id,v.status,'stock',v.stock,'chk',v.sd_last_checked_at));
