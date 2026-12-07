import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const q=async(f)=>(await f).count;
// window now = 24h from now
const now=Date.now();
const S=new Date(now-86400000).toISOString();
console.log('now',new Date(now).toISOString(),'since',S);
const total=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',S));
const pu=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',S).eq('change_type','price_up'));
const so=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',S).eq('change_type','sold_out'));
console.log('total',total,'price_up',pu,'sold_out',so,'diff',total-pu-so);
