import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const bands=[
 {label:'23:10',lo:2412,hi:2451,s:'2026-11-26T14:05:00Z',e:'2026-11-26T14:40:00Z'},
 {label:'00:10',lo:2452,hi:2491,s:'2026-11-26T15:05:00Z',e:'2026-11-26T15:40:00Z'},
];
for(const b of bands){
  const {data:rows}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at',b.s).lt('created_at',b.e);
  const {data:prods}=await db.from('products_admin').select('id,name,status,stock,set_options').gte('id',b.lo).lte('id',b.hi).order('id');
  const byP={}; rows.forEach(r=>(byP[r.product_id]||=[]).push(r));
  let totalOpt=0,up=0,wBad=0,oBad=0,ratios=[];const missing=[],soldout=[];
  prods.forEach(p=>{
    const n=Array.isArray(p.set_options)?p.set_options.length:0; totalOpt+=n;
    const rs=byP[p.id]||[]; up+=rs.filter(r=>r.change_type==='price_up').length;
    if(!rs.length) missing.push({id:p.id,opts:n,name:p.name.slice(0,24)});
    if(rs.some(r=>r.change_type==='sold_out')) soldout.push(p.id);
  });
  rows.filter(r=>r.change_type==='price_up').forEach(r=>{
    const nv=r.new_value,ov=r.old_value;
    if(Math.floor(nv.source*1.25+0.5)!==nv.wholesale) wBad++;
    if(Math.floor(nv.wholesale*1.5+0.5)!==nv.original) oBad++;
    ratios.push(nv.source/ov.source);
  });
  ratios.sort((a,b)=>a-b);
  const c={}; rows.forEach(r=>c[r.change_type]=(c[r.change_type]||0)+1);
  console.log('==',b.label,'rows',rows.length,JSON.stringify(c),'prod',prods.length,'sumOpts',totalOpt,'up',up,'diff',totalOpt-up,'missingOpts',missing.reduce((a,m)=>a+m.opts,0));
  console.log('   wBad',wBad,'oBad',oBad,'ratio',ratios[0]?.toFixed(6),ratios[Math.floor(ratios.length/2)]?.toFixed(6),ratios[ratios.length-1]?.toFixed(6),'10%+',ratios.filter(x=>x>=1.10).length);
  console.log('   missing',JSON.stringify(missing));
  console.log('   soldout',soldout.length);
}
// 販売終了 -> inactive conversions today
const {data:conv}=await db.from('products_admin').select('id,status,stock,name,updated_at').like('name','%【販売終了】%').neq('status','active').gte('updated_at','2026-11-26T08:00:00Z').order('updated_at');
console.log('贩売終了 inactive updated since 17:00 JST today:',conv.length);
console.log(conv.map(c=>c.id+'@'+c.updated_at.slice(11,16)).join(' '));
