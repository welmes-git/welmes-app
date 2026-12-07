import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// 19:10 run all 39 products: ratio group vs prior-observation existence
const {data:r}=await db.from('sd_product_changes').select('product_id,old_value,new_value,change_type,created_at').gte('created_at','2026-11-27T10:10:05Z').lte('created_at','2026-11-27T10:15:00Z').eq('change_type','price_up');
const pids=[...new Set(r.map(v=>v.product_id))];
let hist=[],f=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,created_at').in('product_id',pids).order('id').range(f,f+999);hist=hist.concat(data);if(data.length<1000)break;f+=1000;}
const first={};hist.forEach(h=>{if(!first[h.product_id]||h.created_at<first[h.product_id])first[h.product_id]=h.created_at;});
const byP={};r.forEach(v=>{(byP[v.product_id]??=[]).push(v.new_value.source/v.old_value.source);});
let rows=[];
for(const id of pids){
  const rs=byP[id]; const mx=Math.max(...rs);
  rows.push({id,mx,first:first[id],rows:rs.length,prev:first[id]<'2026-11-27T10:10:05Z'});
}
rows.sort((a,b)=>b.mx-a.mx);
console.log('id | maxRatio | firstObs | prevObs?');
rows.forEach(x=>console.log(x.id,(x.mx*100-100).toFixed(2)+'%',x.first.slice(0,16),x.prev?'YES':'no'));
const ten=rows.filter(x=>x.mx>=1.10), five=rows.filter(x=>x.mx<1.10);
console.log('--- 10%+ count',ten.length,'with prevObs',ten.filter(x=>x.prev).length);
console.log('--- <10% count',five.length,'with prevObs',five.filter(x=>x.prev).length);
console.log('--- <10% firstObs dates:',[...new Set(five.map(x=>x.first.slice(0,10)))].join(','));
