import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const bands=[
 {label:'21:10', lo:2332, hi:2371, s:'2026-11-26T12:10:00Z', e:'2026-11-26T12:40:00Z'},
];
for(const b of bands){
  const {data:rows,error}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at',b.s).lt('created_at',b.e);
  if(error) throw new Error(error.message);
  const c={}; rows.forEach(r=>c[r.change_type]=(c[r.change_type]||0)+1);
  const {data:prods}=await db.from('products_admin').select('id,name,status,stock,set_options').gte('id',b.lo).lte('id',b.hi).order('id');
  let totalOpt=0, upRows=0;
  const byP={}; rows.forEach(r=>(byP[r.product_id]||=[]).push(r));
  const missing=[], soldout=[];
  prods.forEach(p=>{
    const n=Array.isArray(p.set_options)?p.set_options.length:0; totalOpt+=n;
    const rs=byP[p.id]||[]; const up=rs.filter(r=>r.change_type==='price_up').length; upRows+=up;
    if(!rs.length) missing.push({id:p.id,name:p.name.slice(0,30),opts:n,status:p.status,stock:p.stock});
    if(rs.some(r=>r.change_type==='sold_out')) soldout.push({id:p.id,status:p.status,stock:p.stock,name:p.name.slice(0,26)});
  });
  // half-up
  let bad=0, checked=0, ratios=[];
  rows.filter(r=>r.change_type==='price_up').forEach(r=>{
    const o=Number(r.old_value), n=Number(r.new_value);
    if(Number.isFinite(o)&&Number.isFinite(n)){ checked++; if(Math.floor(o*1.25+0.5)!==n) bad++; if(o>0) ratios.push(n/o); }
  });
  ratios.sort((a,b)=>a-b);
  console.log('==',b.label,'rows',rows.length,JSON.stringify(c),'products',prods.length,'sumOpts',totalOpt,'upRows',upRows,'diff',totalOpt-upRows);
  console.log('   halfup',checked,'bad',bad,'ratio min',ratios[0]?.toFixed(6),'median',ratios[Math.floor(ratios.length/2)]?.toFixed(6),'max',ratios[ratios.length-1]?.toFixed(6));
  console.log('   missing',JSON.stringify(missing));
  console.log('   soldout',JSON.stringify(soldout));
  const above10=rows.filter(r=>r.change_type==='price_up'&&Number(r.new_value)/Number(r.old_value)>=1.10);
  console.log('   10%+',above10.length,'products',[...new Set(above10.map(r=>r.product_id))].length);
}
