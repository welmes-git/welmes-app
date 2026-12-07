import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const since='2026-11-26T08:11:07Z';
let all=[],from=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value').gte('created_at',since).order('created_at',{ascending:true}).order('id',{ascending:true}).range(from,from+999);all=all.concat(data);if(data.length<1000)break;from+=1000;}
const c={};all.forEach(r=>c[r.change_type]=(c[r.change_type]||0)+1);
const pu=all.filter(r=>r.change_type==='price_up');
let wBad=0,rat=[];
pu.forEach(r=>{if(Math.floor(r.new_value.source*1.25+0.5)!==r.new_value.wholesale)wBad++;rat.push(r.new_value.source/r.old_value.source);});
rat.sort((a,b)=>a-b);
console.log('WINDOW rows',all.length,JSON.stringify(c),'half-up bad',wBad);
console.log('ratio min',rat[0].toFixed(6),'med',rat[Math.floor(rat.length/2)].toFixed(6),'max',rat[rat.length-1].toFixed(6),'=1/0.95',rat.filter(x=>Math.abs(x-1/0.95)<1e-6).length);
const ten=pu.filter(r=>r.new_value.source/r.old_value.source>=1.10);
const byP={};ten.forEach(r=>{byP[r.product_id]=(byP[r.product_id]||0)+1});
console.log('10%+ rows',ten.length,'products',Object.keys(byP).length);
console.log(JSON.stringify(byP));
// registration dates for 10% products
const ids=Object.keys(byP).map(Number);
const {data:pa}=await db.from('products_admin').select('id,name,created_at,set_options').in('id',ids).order('id');
for(const p of pa){
  const {data:f}=await db.from('sd_product_changes').select('created_at').eq('product_id',p.id).order('created_at',{ascending:true}).limit(1);
  const days=((Date.parse(f[0].created_at)-Date.parse(p.created_at))/86400000).toFixed(1);
  console.log('TEN',p.id,'opts',(p.set_options||[]).length,'firstObs',f[0].created_at.slice(0,16),'daysAfterReg',days,p.name.slice(0,34));
}
// sold_out in window
const so=all.filter(r=>r.change_type==='sold_out');
console.log('sold_out',so.length,'ids',[...new Set(so.map(r=>r.product_id))].join(','));
