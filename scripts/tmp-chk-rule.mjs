import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
let all=[],from=0;
while(true){const {data}=await db.from('products_admin').select('id,name,status,stock').like('name','%【販売終了】%').order('id').range(from,from+499);all=all.concat(data);if(data.length<500)break;from+=500;}
const since='2026-11-25T04:00:00Z';
const ids=all.map(p=>p.id);
let rows=[],f=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type').in('product_id',ids).gte('created_at',since).order('created_at').range(f,f+999);rows=rows.concat(data);if(data.length<1000)break;f+=1000;}
const byP={};rows.forEach(r=>(byP[r.product_id]||=new Set()).add(r.change_type));
const seen=all.filter(p=>byP[p.id]);
const sold=seen.filter(p=>byP[p.id].has('sold_out'));
const onlyUp=seen.filter(p=>!byP[p.id].has('sold_out'));
console.log('販売終了 total',all.length,'active',all.filter(p=>p.status==='active').length,'inactive',all.filter(p=>p.status!=='active').length);
console.log('seen in 24h window:',seen.length);
console.log(' with sold_out:',sold.length,'-> inactive:',sold.filter(p=>p.status!=='active').length,'-> still active:',sold.filter(p=>p.status==='active').length);
console.log(' without sold_out:',onlyUp.length,'-> inactive:',onlyUp.filter(p=>p.status!=='active').length,'-> still active:',onlyUp.filter(p=>p.status==='active').length);
const bad=sold.filter(p=>p.status==='active');
if(bad.length) console.log(' sold_out but active:',bad.map(p=>p.id+':s'+p.stock).join(','));
