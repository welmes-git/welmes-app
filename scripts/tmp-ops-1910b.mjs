import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// 19:10 only
const {data:r}=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value').gte('created_at','2026-11-27T10:05:00Z').order('created_at');
const c={}; r.forEach(x=>c[x.change_type]=(c[x.change_type]||0)+1);
console.log('19:10 rows',r.length,JSON.stringify(c),'first',r[0]?.created_at,'last',r[r.length-1]?.created_at);
const pu=r.filter(x=>x.change_type==='price_up');
const ratios=pu.map(x=>x.new_value.source/x.old_value.source).sort((a,b)=>a-b);
console.log('ratio min',ratios[0].toFixed(6),'med',ratios[Math.floor(ratios.length/2)].toFixed(6),'max',ratios[ratios.length-1].toFixed(6));
const ten=pu.filter(x=>x.new_value.source/x.old_value.source>=1.10);
console.log('10%+ rows',ten.length,'products',[...new Set(ten.map(x=>x.product_id))].join(','));
ten.forEach(x=>console.log('  10',x.product_id,(x.new_value.source/x.old_value.source*100-100).toFixed(2)+'%',x.old_value.source,'->',x.new_value.source));
// invariant: band options
const band=[];for(let i=3217;i<=3257;i++) band.push(i);
const {data:p}=await db.from('products_admin').select('id,set_options,sd_last_checked_at').in('id',band).order('id');
let tot=0, noOpt=[];
p.forEach(x=>{const n=(x.set_options||[]).length; tot+=n; if(!n) noOpt.push(x.id);});
console.log('band products',p.length,'options sum',tot,'noOpts',noOpt.join(','));
// which band products did not get changes
const changed=new Set(r.map(x=>x.product_id));
const miss=p.filter(x=>!changed.has(x.id)).map(x=>x.id+':'+(x.set_options||[]).length);
console.log('band products with no rows',miss.join(' '));
