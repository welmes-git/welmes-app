import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const ids=[2414,2421,2422,2423,2424,2429,2431,2436,2438,2441,2442,2444];
const {data:p}=await db.from('products_admin').select('id,name,jan,sd_product_id,status,stock,set_options,created_at,updated_at,sd_last_checked_at,wholesale_price').in('id',ids).order('id');
p.forEach(x=>console.log(x.id,'|',x.status,'s'+x.stock,'| opts',(x.set_options||[]).length,'| created',x.created_at.slice(0,10),'| chk',x.sd_last_checked_at?.slice(11,19),'| wp',x.wholesale_price,'|',x.name.slice(0,40)));
// how many 販売終了 total now
const {count}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%');
const {count:act}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%').eq('status','active');
console.log('販売終了 total',count,'active',act);
// all P&G/ジレット products status
const {data:gil}=await db.from('products_admin').select('id,status,stock,name').like('name','%ジレット%').order('id');
console.log('ジレット products',gil.length,'inactive',gil.filter(g=>g.status!=='active').length,'active',gil.filter(g=>g.status==='active').length);
console.log('active ジレット:',gil.filter(g=>g.status==='active').map(g=>g.id+':'+g.stock).join(','));
