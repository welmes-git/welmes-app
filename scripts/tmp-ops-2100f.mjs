import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const since='2026-11-26T12:12:09.492Z';
const c1=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',since);
const c2=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',since).eq('change_type','price_up');
const c3=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',since).eq('change_type','sold_out');
console.log('total',c1.count,'price_up',c2.count,'sold_out',c3.count);
// pagination with created_at,id ordering
let all=[],from=0;
while(true){const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at').gte('created_at',since).order('created_at',{ascending:true}).order('id',{ascending:true}).range(from,from+999);if(error){console.log('ERR',error.message);break;}all=all.concat(data);if(data.length<1000)break;from+=1000;}
console.log('paginated total',all.length,'first',all[0]?.created_at,'last',all[all.length-1]?.created_at);
// hourly histogram
const h={};all.forEach(x=>{const k=x.created_at.slice(0,13);h[k]=(h[k]||0)+1;});
console.log(Object.entries(h).sort().map(([k,v])=>k+'Z:'+v).join(' '));
