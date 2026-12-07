import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
// 1126-1128
const {data:a}=await db.from('products_admin').select('id,status,stock,sd_last_checked_at,name').in('id',[1126,1127,1128,1038,941]).order('id');
a.forEach(x=>console.log('CHK',x.id,x.status,'s'+x.stock,'chk',x.sd_last_checked_at,'|',x.name.slice(0,34)));
// 15 still-active 販売終了 checked w/ no_sets -> wholesale sum
const ids=[1272,1324,1334,1377,1383,1384,1387,1639,2195,2201,2257,2284,2285,2302,2472];
const {data:b}=await db.from('products_admin').select('id,name,stock,set_options,wholesale_price,original_price').in('id',ids).order('id');
let opt=0, wsum=0, osum=0;
b.forEach(x=>{const n=(x.set_options||[]).length; opt+=n; (x.set_options||[]).forEach(o=>{wsum+=Number(o.wholesalePrice)||0; osum+=Number(o.originalPrice)||0;});});
console.log('still-active delisted:',b.length,'options',opt,'wholesale sum',wsum,'original sum',osum);
// age of oldest check among them
