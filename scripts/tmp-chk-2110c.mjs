import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const bands=[
 {label:'18:10', lo:2212, hi:2251, s:'2026-11-26T09:10:00Z', e:'2026-11-26T09:40:00Z'},
 {label:'19:10', lo:2252, hi:2291, s:'2026-11-26T10:10:00Z', e:'2026-11-26T10:40:00Z'},
 {label:'20:10', lo:2292, hi:2331, s:'2026-11-26T11:10:00Z', e:'2026-11-26T11:40:00Z'},
 {label:'21:10', lo:2332, hi:2371, s:'2026-11-26T12:10:00Z', e:'2026-11-26T12:40:00Z'},
];
for(const b of bands){
  const {data:rows}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at',b.s).lt('created_at',b.e);
  const {data:prods}=await db.from('products_admin').select('id,set_options,status,stock,name').gte('id',b.lo).lte('id',b.hi).order('id');
  const byP={}; rows.forEach(r=>(byP[r.product_id]||=[]).push(r));
  let totalOpt=0, upRows=0, wBad=0, oBad=0, wChk=0, oChk=0, ratios=[];
  const missing=[];
  prods.forEach(p=>{
    const n=Array.isArray(p.set_options)?p.set_options.length:0; totalOpt+=n;
    const rs=byP[p.id]||[]; upRows+=rs.filter(r=>r.change_type==='price_up').length;
    if(!rs.length) missing.push({id:p.id,opts:n,name:p.name.slice(0,26)});
  });
  rows.filter(r=>r.change_type==='price_up').forEach(r=>{
    const nv=r.new_value, ov=r.old_value;
    if(nv&&typeof nv==='object'){
      wChk++; if(Math.floor(nv.source*1.25+0.5)!==nv.wholesale) wBad++;
      oChk++; if(Math.floor(nv.wholesale*1.5+0.5)!==nv.original) oBad++;
      if(ov&&ov.source>0) ratios.push(nv.source/ov.source);
    }
  });
  ratios.sort((a,b)=>a-b);
  const c={}; rows.forEach(r=>c[r.change_type]=(c[r.change_type]||0)+1);
  console.log('==',b.label,'rows',rows.length,JSON.stringify(c),'prod',prods.length,'sumOpts',totalOpt,'up',upRows,'diff',totalOpt-upRows);
  console.log('   wholesale=halfup(source*1.25)',wChk,'bad',wBad,'| original=halfup(wholesale*1.5)',oChk,'bad',oBad);
  console.log('   ratio min',ratios[0]?.toFixed(6),'median',ratios[Math.floor(ratios.length/2)]?.toFixed(6),'max',ratios[ratios.length-1]?.toFixed(6),'10%+',ratios.filter(x=>x>=1.10).length);
  console.log('   missing',JSON.stringify(missing));
}
