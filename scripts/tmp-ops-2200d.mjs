import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// 6 runs value validation + ratio profile
const runs=[['17:10','2026-11-27T08:10:05Z','2026-11-27T08:15:00Z'],['18:10','2026-11-27T09:10:05Z','2026-11-27T09:15:00Z'],['19:10','2026-11-27T10:10:05Z','2026-11-27T10:15:00Z'],['20:10','2026-11-27T11:10:05Z','2026-11-27T11:15:00Z'],['21:10','2026-11-27T12:10:05Z','2026-11-27T12:15:00Z'],['22:10','2026-11-27T13:10:04Z','2026-11-27T13:16:00Z']];
let totPU=0,totSO=0,bad=0,badSO=0;
for(const [n,s,e] of runs){
  let all=[],f=0;
  while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('created_at',s).lte('created_at',e).order('id').range(f,f+999);all=all.concat(data);if(data.length<1000)break;f+=1000;}
  const pu=all.filter(x=>x.change_type==='price_up');
  const so=all.filter(x=>x.change_type==='sold_out');
  totPU+=pu.length; totSO+=so.length;
  let b=0;
  for(const r of pu){const exp=Math.floor(r.new_value.source*1.25+0.5); if(exp!==r.new_value.wholesale)b++;}
  // original price check: ROUND_HALF_UP(wholesale*1.5)
  let b2=0;
  for(const r of pu){const exp=Math.floor(r.new_value.wholesale*1.5+0.5); if(exp!==r.new_value.original)b2++;}
  let bso=0;
  for(const r of so){ if(!(r.old_value.stock>0 && r.new_value.stock===0)) bso++; }
  bad+=b; badSO+=bso;
  const rs=pu.map(x=>x.new_value.source/x.old_value.source).sort((a,b)=>a-b);
  console.log(n,'pu='+pu.length,'so='+so.length,'wholesale-viol='+b,'original-viol='+b2,'soldout-shape-viol='+bso,'min='+rs[0].toFixed(6),'med='+rs[Math.floor(rs.length/2)].toFixed(6),'max='+rs[rs.length-1].toFixed(6));
}
console.log('TOTAL 6 runs pu='+totPU,'so='+totSO,'violations='+bad,'soldoutShapeViol='+badSO);
