import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });

// 牛乳石鹸共進社 cluster
const {data:mk}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at').like('name','%牛乳石鹸共進社%').order('id');
console.log('=== 牛乳石鹸共進社', mk.length);
mk.forEach(x=>console.log(' ',x.id,x.status,'st='+x.stock,(x.name||'').replace('【牛乳石鹸共進社】','').slice(0,40),'chk='+(x.sd_last_checked_at||'NULL').slice(0,16)));

// per-run 10%+ and ratio profile
const runs=[['17:10','2026-11-27T08:10:05Z','2026-11-27T08:15:00Z'],['18:10','2026-11-27T09:10:05Z','2026-11-27T09:15:00Z'],['19:10','2026-11-27T10:10:05Z','2026-11-27T10:15:00Z'],['20:10','2026-11-27T11:10:05Z','2026-11-27T11:15:00Z'],['21:10','2026-11-27T12:10:05Z','2026-11-27T12:15:00Z']];
for(const [n,s,e] of runs){
  let all=[],f=0;
  while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at',s).lte('created_at',e).order('id').range(f,f+999);all=all.concat(data);if(data.length<1000)break;f+=1000;}
  const pu=all.filter(x=>x.change_type==='price_up');
  const ten=pu.filter(x=>x.new_value.source/x.old_value.source>=1.10);
  const pids=[...new Set(ten.map(x=>x.product_id))];
  const ratios=pu.map(x=>x.new_value.source/x.old_value.source).sort((a,b)=>a-b);
  console.log(n,'pu='+pu.length,'10%+rows='+ten.length,'products='+pids.join(',')||'-','max='+((ratios[ratios.length-1]-1)*100).toFixed(2)+'%','med='+((ratios[Math.floor(ratios.length/2)]-1)*100).toFixed(3)+'%');
}
