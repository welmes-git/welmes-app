import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const q=async()=>{const {count}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).not('sd_last_checked_at','is',null);return count;};
console.log('cov now',await q());
const {count:all}=await db.from('products_admin').select('id',{count:'exact',head:true});
const {count:sd}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null);
console.log('total',all,'sd',sd);
// today's checked distribution by hour
const {data:rows}=await db.from('products_admin').select('sd_last_checked_at').not('sd_product_id','is',null).not('sd_last_checked_at','is',null).gte('sd_last_checked_at','2026-11-27T00:00:00Z');
const h={};rows.forEach(r=>{const k=r.sd_last_checked_at.slice(11,13);h[k]=(h[k]||0)+1;});
console.log('today by hour UTC',JSON.stringify(h));
// count checked before today (base)
console.log('checked before today', (await q()) - rows.length);
