import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
// fetch all active products with jan + sd id
let all=[],from=0;
while(true){
  const {data,error}=await db.from('products_admin').select('id,jan,name,status,sd_product_id,sd_last_checked_at,stock').eq('status','active').not('jan','is',null).not('sd_product_id','is',null).order('id').range(from,from+999);
  if(error) throw new Error(error.message);
  all=all.concat(data); if(data.length<1000) break; from+=1000;
}
console.log('active w/ jan+sd', all.length);
const m=new Map();
all.forEach(p=>{ (m.get(p.jan)||m.set(p.jan,[]).get(p.jan)).push(p); });
const dupes=[...m.entries()].filter(([j,v])=>v.length>1);
console.log('duplicate JAN groups', dupes.length, 'products involved', dupes.reduce((a,[,v])=>a+v.length,0));
const diffSd=dupes.filter(([j,v])=>new Set(v.map(p=>p.sd_product_id)).size>1);
console.log('groups with DIFFERENT sd_product_id', diffSd.length);
diffSd.slice(0,15).forEach(([j,v])=>console.log('JAN',j,'->',v.map(p=>`${p.id}/${p.sd_product_id}/${p.stock}`).join(' | '),'|',v[0].name.slice(0,30)));
// how many of those have never been checked
const never=diffSd.flatMap(([,v])=>v).filter(p=>!p.sd_last_checked_at);
console.log('never-checked among diff-sd dupe products', never.length);
