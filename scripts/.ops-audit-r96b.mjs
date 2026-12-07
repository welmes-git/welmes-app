import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');

const rounds = [
 {jst:'05:10',utc:'2026-11-27T20:10',lo:3620,hi:3659,fail:[3653]},
 {jst:'06:10',utc:'2026-11-27T21:10',lo:3660,hi:3699,fail:[]},
 {jst:'07:10',utc:'2026-11-27T22:10',lo:3700,hi:3739,fail:[]},
 {jst:'10:10',utc:'2026-11-28T01:10',lo:3740,hi:3779,fail:[]},
 {jst:'11:10',utc:'2026-11-28T02:10',lo:3780,hi:3820,fail:[]},
 {jst:'12:10',utc:'2026-11-28T03:10',lo:3821,hi:3860,fail:[]},
 {jst:'13:10',utc:'2026-11-28T04:10',lo:3861,hi:3900,fail:[]},
 {jst:'14:10',utc:'2026-11-28T05:10',lo:3901,hi:3940,fail:[3919]},
 {jst:'15:10',utc:'2026-11-28T06:10',lo:3941,hi:3980,fail:[3979]},
 {jst:'16:10',utc:'2026-11-28T07:10',lo:3981,hi:4020,fail:[4000]},
];
const out=[];
for(const r of rounds){
  const {data:prods,error}=await db.from('products_admin').select('id,set_options,status,stock,sd_last_checked_at,name').gte('id',r.lo).lte('id',r.hi).order('id');
  if(error)throw new Error(error.message);
  const optSum=prods.reduce((s,p)=>s+((p.set_options||[]).length),0);
  const {data:rows,error:e2}=await db.from('sd_product_changes').select('id,product_id,change_type,old_value,new_value,created_at').gte('created_at',r.utc+':00.000Z').lt('created_at',new Date(Date.parse(r.utc+':00.000Z')+900000).toISOString()).order('id');
  if(e2)throw new Error(e2.message);
  const up=rows.filter(x=>x.change_type==='price_up');
  const sold=rows.filter(x=>x.change_type!=='price_up');
  const failOpts=prods.filter(p=>r.fail.includes(p.id)).reduce((s,p)=>s+((p.set_options||[]).length),0);
  const nullCnt=prods.filter(p=>p.sd_last_checked_at===null).length;
  out.push({jst:r.jst,band:`${r.lo}-${r.hi}`,ids:prods.length,optSum,failOpts,expected:optSum-failOpts,upRows:up.length,diff:(optSum-failOpts)-up.length,soldRows:sold.length,nullInBand:nullCnt,
    failNames:prods.filter(p=>r.fail.includes(p.id)).map(p=>({id:p.id,opts:(p.set_options||[]).length,st:p.status,stock:p.stock,name:p.name.slice(0,30)}))});
}
console.log(JSON.stringify(out,null,1));
process.exit(0);
