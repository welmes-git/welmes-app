import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const {data:r}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at','2026-11-27T10:09:00Z').lte('created_at','2026-11-27T10:15:00Z');
const puPids=new Set(r.filter(x=>x.change_type==='price_up').map(x=>x.product_id));
const soPids=new Set(r.filter(x=>x.change_type==='sold_out').map(x=>x.product_id));
const {data:p}=await db.from('products_admin').select('id,set_options,status,stock,name').in('id',[...puPids,...soPids]);
let optPU=0, optSO=0;
p.forEach(x=>{const n=(x.set_options||[]).length; if(puPids.has(x.id))optPU+=n; if(soPids.has(x.id))optSO+=n;});
console.log('price_up products',puPids.size,'optSum',optPU,'rows',r.filter(x=>x.change_type==='price_up').length);
console.log('sold_out products',soPids.size,'optSum',optSO,'rows',r.filter(x=>x.change_type==='sold_out').length);
// check 3248 detail
const {data:d}=await db.from('products_admin').select('id,name,status,stock,set_options').eq('id',3248);
console.log('3248',JSON.stringify(d[0]).slice(0,300));
// 3252 / 3223 / 3250 / 3253 detail
const {data:d2}=await db.from('products_admin').select('id,name,status,stock,set_options,created_at,sd_last_checked_at').in('id',[3223,3250,3253,3252,3227]).order('id');
d2.forEach(x=>console.log('D',x.id,x.status,'stock',x.stock,'opts',(x.set_options||[]).length,'chk',x.sd_last_checked_at,'created',x.created_at,(x.name||'').slice(0,40)));
// first-observation ages for 10%+ products
const {data:ch}=await db.from('sd_product_changes').select('product_id,created_at').in('product_id',[3223,3250,3253,3146,3162,3104,2929]).order('created_at');
const first={}; ch.forEach(x=>{if(!first[x.product_id])first[x.product_id]=x.created_at;});
console.log('first obs',JSON.stringify(first));
