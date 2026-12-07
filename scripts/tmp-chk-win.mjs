import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const prevSince='2026-11-25T11:41:34Z', prevNow='2026-11-26T11:41:34Z';
const nowSince='2026-11-25T15:49:17Z', nowNow='2026-11-26T15:49:17Z';
async function cnt(s,e){
  let n=0,from=0;
  while(true){const {data,error}=await db.from('sd_product_changes').select('product_id').gte('created_at',s).lt('created_at',e).order('created_at').range(from,from+999);if(error)throw new Error(error.message);n+=data.length;if(data.length<1000)break;from+=1000;}
  return n;
}
const out=await cnt(prevSince,nowSince);
const inn=await cnt(prevNow,nowNow);
console.log('prev total 2110  outflow(+1h..+4h08m ago range)',out,'inflow',inn,'=> expected',2110-out+inn);
console.log('actual now 2173  diff', 2110-out+inn-2173);
// distinct JAN in 24h window
const since=new Date(Date.now()-86400000).toISOString();
let rows=[],from=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id').gte('created_at',since).order('created_at').range(from,from+999);rows=rows.concat(data);if(data.length<1000)break;from+=1000;}
const ids=[...new Set(rows.map(r=>r.product_id))];
let prods=[],f2=0;
while(true){const {data}=await db.from('products_admin').select('id,jan').in('id',ids).order('id').range(f2,f2+999);prods=prods.concat(data);if(data.length<1000)break;f2+=1000;}
console.log('rows',rows.length,'distinct product_id',ids.length,'distinct JAN',new Set(prods.map(p=>p.jan).filter(Boolean)).size,'null jan',prods.filter(p=>!p.jan).length);
