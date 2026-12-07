import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });

// --supply since = 2026-11-26T12:12:09.492Z total 2275
const since='2026-11-26T12:12:09.492Z';
let all=[],from=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('created_at',since).order('id').range(from,from+999);all=all.concat(data);if(data.length<1000)break;from+=1000;}
const pu=all.filter(x=>x.change_type==='price_up');
const so=all.filter(x=>x.change_type==='sold_out');
console.log('WINDOW since',since,'total',all.length,'price_up',pu.length,'sold_out',so.length,'sum',pu.length+so.length);
const others=all.filter(x=>!['price_up','sold_out'].includes(x.change_type));
console.log('other change_types',others.length, JSON.stringify([...new Set(others.map(o=>o.change_type))]));
console.log('first',all.length?all[0].created_at:'-','last',all.length?all[all.length-1].created_at:'-');

// price validation ROUND_HALF_UP(source*1.25)
let bad=0,badEx=[];
const ratios=[];
for(const r of pu){
  const s=r.new_value.source, exp=Math.floor(s*1.25+0.5);
  if(exp!==r.new_value.wholesale){bad++; if(badEx.length<5)badEx.push(r.product_id+':'+s+'*1.25='+(s*1.25)+' exp '+exp+' got '+r.new_value.wholesale);}
  ratios.push(s/r.old_value.source);
}
console.log('ROUND_HALF_UP violations',bad,badEx.join(' | '));
ratios.sort((a,b)=>a-b);
const q=p=>ratios[Math.min(ratios.length-1,Math.floor(p*ratios.length))];
console.log('ratio min',ratios[0].toFixed(6),'med',q(0.5).toFixed(6),'max',ratios[ratios.length-1].toFixed(6),'n',ratios.length);
const exact=ratios.filter(x=>Math.abs(x-1/0.95)<1e-6).length;
console.log('exactly 1/0.95:',exact,'below 1/0.95:',ratios.filter(x=>x<1/0.95-1e-9).length);
// 10%+
const ten=pu.filter(x=>x.new_value.source/x.old_value.source>=1.10);
const tenP=[...new Set(ten.map(x=>x.product_id))];
console.log('10%+ rows',ten.length,'products',tenP.length,tenP.join(','));
