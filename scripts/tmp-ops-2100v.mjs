import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// 19:10 run: compare created_at of 10%+ vs 5% group
const ids=[3223,3250,3253,3224,3225,3226,3228,3217,3229,3245,3247];
const {data}=await db.from('products_admin').select('id,name,created_at').in('id',ids).order('id');
data.forEach(x=>console.log(x.id,x.created_at.slice(0,10),(x.name||'').slice(0,30)));
// count distinct created_at dates across all sd-linked
let rows=[],f=0;
while(true){const {data:d}=await db.from('products_admin').select('id,created_at,sd_product_id').not('sd_product_id','is',null).order('id').range(f,f+999);rows=rows.concat(d);if(d.length<1000)break;f+=1000;}
const byDate={};rows.forEach(x=>{const k=x.created_at.slice(0,10);byDate[k]=(byDate[k]||0)+1;});
console.log('created_at distribution (sd-linked):',JSON.stringify(byDate));
