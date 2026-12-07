import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const b={label:'22:10',lo:2372,hi:2411,s:'2026-11-26T13:10:00Z',e:'2026-11-26T13:40:00Z'};
const {data:rows}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at',b.s).lt('created_at',b.e);
const {data:prods}=await db.from('products_admin').select('id,name,status,stock,set_options').gte('id',b.lo).lte('id',b.hi).order('id');
const byP={}; rows.forEach(r=>(byP[r.product_id]||=[]).push(r));
let totalOpt=0,up=0,wBad=0,oBad=0,ratios=[];const missing=[],soldout=[];
prods.forEach(p=>{
  const n=Array.isArray(p.set_options)?p.set_options.length:0; totalOpt+=n;
  const rs=byP[p.id]||[]; up+=rs.filter(r=>r.change_type==='price_up').length;
  if(!rs.length) missing.push({id:p.id,opts:n,name:p.name.slice(0,26),status:p.status,stock:p.stock});
  if(rs.some(r=>r.change_type==='sold_out')) soldout.push({id:p.id,status:p.status,stock:p.stock,name:p.name.slice(0,24)});
});
rows.filter(r=>r.change_type==='price_up').forEach(r=>{
  const nv=r.new_value, ov=r.old_value;
  if(Math.floor(nv.source*1.25+0.5)!==nv.wholesale) wBad++;
  if(Math.floor(nv.wholesale*1.5+0.5)!==nv.original) oBad++;
  ratios.push(nv.source/ov.source);
});
ratios.sort((a,b)=>a-b);
const c={}; rows.forEach(r=>c[r.change_type]=(c[r.change_type]||0)+1);
console.log('rows',rows.length,JSON.stringify(c),'prod',prods.length,'sumOpts',totalOpt,'up',up,'diff',totalOpt-up);
console.log('wBad',wBad,'oBad',oBad,'ratio min',ratios[0]?.toFixed(6),'med',ratios[Math.floor(ratios.length/2)]?.toFixed(6),'max',ratios[ratios.length-1]?.toFixed(6),'10%+',ratios.filter(x=>x>=1.10).length);
console.log('missing',JSON.stringify(missing));
console.log('soldout',JSON.stringify(soldout));
// queue preview
const {data:q}=await db.from('products_admin').select('id').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(45);
const qid=q.map(x=>x.id);
console.log('queue head',qid[0],'-',qid[qid.length-1],'41st',qid[40]);
const gaps=[];for(let i=0;i<41;i++) if(qid[i]!==qid[0]+i) gaps.push(qid[0]+i);
console.log('gaps in band',gaps.length, gaps.join(','));
