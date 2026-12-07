import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const runs=[['17:10','2026-11-27T08:09:00Z','2026-11-27T08:15:00Z',3137,3176],
            ['18:10','2026-11-27T09:09:00Z','2026-11-27T09:15:00Z',3177,3216],
            ['19:10','2026-11-27T10:09:00Z','2026-11-27T10:15:00Z',3217,3257]];
for(const [name,a,b,lo,hi] of runs){
  const {data:r}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('created_at',a).lte('created_at',b).order('created_at');
  const c={}; r.forEach(x=>c[x.change_type]=(c[x.change_type]||0)+1);
  const pu=r.filter(x=>x.change_type==='price_up');
  const ratios=pu.map(x=>x.new_value.source/x.old_value.source).sort((a,b)=>a-b);
  const ids=[...new Set(r.map(x=>x.product_id))];
  const {data:p}=await db.from('products_admin').select('id,set_options').gte('id',lo).lte('id',hi);
  const optSum=p.reduce((s,x)=>s+(x.set_options||[]).length,0);
  const changed=new Set(r.map(x=>x.product_id));
  const miss=p.filter(x=>!changed.has(x.id)).map(x=>x.id+':'+(x.set_options||[]).length);
  console.log(`== ${name} rows ${r.length} ${JSON.stringify(c)} prods ${ids.length} optSum ${optSum} bandN ${p.length}`);
  console.log(`   ratio min ${ratios[0]?.toFixed(6)} med ${ratios[Math.floor(ratios.length/2)]?.toFixed(6)} max ${ratios[ratios.length-1]?.toFixed(6)} 10%+rows ${ratios.filter(x=>x>=1.10).length}`);
  console.log(`   noRows: ${miss.join(' ')}`);
}
// 24h window reconciliation
const since=new Date(Date.now()-86400000).toISOString();
let all=[],from=0;
while(true){const {data,error}=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value').gte('created_at',since).order('created_at',{ascending:true}).order('id',{ascending:true}).range(from,from+999);
if(error)throw error; all=all.concat(data); if(data.length<1000)break; from+=1000;}
const cc={}; all.forEach(r=>cc[r.change_type]=(cc[r.change_type]||0)+1);
const pu24=all.filter(r=>r.change_type==='price_up');
let wb=0; const rr=[];
pu24.forEach(r=>{if(Math.floor(r.new_value.source*1.25+0.5)!==r.new_value.wholesale)wb++;rr.push(r.new_value.source/r.old_value.source);});
rr.sort((a,b)=>a-b);
const ten=pu24.filter(r=>r.new_value.source/r.old_value.source>=1.10);
const tenIds=[...new Set(ten.map(r=>r.product_id))];
console.log('== 24h since',since,'rows',all.length,JSON.stringify(cc));
console.log('   halfup violations',wb,'min',rr[0].toFixed(6),'med',rr[Math.floor(rr.length/2)].toFixed(6),'max',rr[rr.length-1].toFixed(6));
console.log('   10%+ rows',ten.length,'products',tenIds.length,tenIds.join(','));
console.log('   first',all[0].created_at,'last',all[all.length-1].created_at);
