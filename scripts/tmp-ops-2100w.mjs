import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// failed products: any history at all?
const ids=[3252,3282,3294,3322,3312,3227];
for(const id of ids){
  const {data}=await db.from('sd_product_changes').select('change_type,created_at').eq('product_id',id).order('created_at');
  console.log('id',id,'history rows',data.length, data.map(d=>d.created_at.slice(0,16)+':'+d.change_type).join(' | ')||'(none)');
}
// rows created 11-27 between 07:13:25 and 07:53Z
const a=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gt('created_at','2026-11-27T07:13:25Z').lte('created_at','2026-11-27T07:53:00Z');
console.log('rows 07:13:25-07:53',a.count);
const b=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gt('created_at','2026-11-27T07:53:00Z');
console.log('rows after 07:53',b.count);
// 3328 detail
const {data:p}=await db.from('products_admin').select('id,name,status,stock,set_options').eq('id',3328);
console.log('3328',p[0].status,'stock',p[0].stock,'opts',p[0].set_options.map(o=>o.id).join(','));
// 19:10 10%+ rows and their option counts
const {data:r}=await db.from('sd_product_changes').select('product_id,old_value,new_value').gte('created_at','2026-11-27T10:10:05Z').lte('created_at','2026-11-27T10:15:00Z').eq('change_type','price_up');
const byP={};r.forEach(v=>{(byP[v.product_id]??=[]).push(v);});
for(const [id,rs] of Object.entries(byP)){
  const mx=Math.max(...rs.map(v=>v.new_value.source/v.old_value.source));
  if(mx>=1.10){ console.log('10%+',id,'opts='+rs.length,rs.map(v=>v.old_value.option+':'+v.old_value.source+'->'+v.new_value.source).join(' ')); }
}
