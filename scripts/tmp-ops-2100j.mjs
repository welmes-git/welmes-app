import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// 2153 2283 present?
const {data:x}=await db.from('sd_product_changes').select('product_id,old_value,new_value,created_at').in('product_id',[2153,2283]).order('created_at');
console.log('2153/2283 rows:',JSON.stringify(x));
const {data:p}=await db.from('products_admin').select('id,name,created_at,set_options').in('id',[2153,2283]);
console.log(JSON.stringify(p.map(v=>({id:v.id,n:v.name.slice(0,30),c:v.created_at,o:(v.set_options||[]).length}))));
// window 10%+ with JST first obs
const since='2026-11-26T12:12:09.492Z';
let all=[],f=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('created_at',since).order('id').range(f,f+999);all=all.concat(data);if(data.length<1000)break;f+=1000;}
const pu=all.filter(v=>v.change_type==='price_up');
const ten=pu.filter(v=>v.new_value.source/v.old_value.source>=1.10);
const tp=[...new Set(ten.map(v=>v.product_id))];
console.log('window 10%+ rows',ten.length,'products',tp.length);
// rows per product in window
const byP={};ten.forEach(v=>{(byP[v.product_id]??=[]).push(v);});
for(const id of tp.sort((a,b)=>a-b)){
  const rs=byP[id];
  console.log(id,'rows='+rs.length,'ratios='+rs.map(v=>((v.new_value.source/v.old_value.source-1)*100).toFixed(2)).join('/'),'@'+rs[0].created_at.slice(0,16));
}
