import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
async function cnt(a,b){const {count}=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',a).lt('created_at',b);return count;}
const out=await cnt('2026-11-26T07:07:51.356Z','2026-11-26T10:31:45.250Z');
const inn=await cnt('2026-11-27T07:02:31.000Z','2026-11-27T10:31:45.250Z');
console.log('outflow(11-26 07:07:51~10:31:45)',out,'inflow(11-27 07:02:31~10:31:45)',inn);
console.log('2418 -',out,'+',inn,'=',2418-out+inn,'vs 2268');
// ⛔ in current window
const since='2026-11-26T10:31:45.250Z';
let all=[],from=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type').gte('created_at',since).order('id').range(from,from+999); all=all.concat(data); if(data.length<1000)break; from+=1000;}
const so=all.filter(x=>x.change_type==='sold_out');
console.log('window rows',all.length,'sold_out',so.length,'price_up',all.length-so.length);
// how many of sold_out are 販売終了
const ids=[...new Set(so.map(x=>x.product_id))];
const {data:p}=await db.from('products_admin').select('id,name,status,stock').in('id',ids);
const hy=p.filter(x=>(x.name||'').includes('【販売終了】'));
console.log('sold_out products',ids.length,'with 販売終了 name',hy.length,'-> real depletion',ids.length-hy.length);
console.log('inactive count among sold_out',p.filter(x=>x.status==='inactive').length);
