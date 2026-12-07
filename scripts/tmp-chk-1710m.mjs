import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
// manufacturer block check: name prefix for 3137-3176
const {data}=await db.from('products_admin').select('id,name').gte('id',3137).lte('id',3176).order('id');
let prev=null,blocks=[];
data.forEach(p=>{const m=(p.name.match(/^【([^】]+)】/)||[,'(none)'])[1];if(m!==prev){blocks.push(m+'@'+p.id);prev=m;}});
console.log('blocks',blocks.length,blocks.join(' | '));
// 2153 exited?
const {data:p2153}=await db.from('products_admin').select('id,name').eq('id',2153);
console.log('2153',JSON.stringify(p2153[0]));
const {data:c2153}=await db.from('sd_product_changes').select('created_at').eq('product_id',2153).order('created_at');
console.log('2153 changes',c2153.length,c2153[0]?.created_at,c2153[c2153.length-1]?.created_at);
// NULL remaining
const {count:nu}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).is('sd_last_checked_at',null);
console.log('NULL remaining',nu);
