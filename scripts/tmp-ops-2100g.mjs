import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// eviction count between old window start and new window start
const a=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at','2026-11-26T07:10:13Z').lt('created_at','2026-11-26T12:12:09.492Z');
console.log('evicted rows',a.count);
const b=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gt('created_at','2026-11-27T07:13:25Z');
console.log('added after 16:13JST',b.count);
// 3162 detail
const {data:x}=await db.from('products_admin').select('id,name,set_options,status,stock').eq('id',3162);
console.log('3162',JSON.stringify(x[0]).slice(0,400));
const {data:c}=await db.from('sd_product_changes').select('product_id,old_value,new_value,created_at').eq('product_id',3162).order('created_at');
c.forEach(r=>console.log('  ',r.created_at,r.old_value.option,r.old_value.source,'->',r.new_value.source,((r.new_value.source/r.old_value.source-1)*100).toFixed(2)+'%'));
// 3146 single option
const {data:y}=await db.from('products_admin').select('id,name,set_options').eq('id',3146);
console.log('3146',JSON.stringify(y[0]).slice(0,300));
// サンスター in 10:10 run: which products, ratios
const {data:r}=await db.from('sd_product_changes').select('product_id,old_value,new_value,change_type').gte('created_at','2026-11-27T10:10:05Z').lte('created_at','2026-11-27T10:15:00Z').eq('change_type','price_up');
const pids=[...new Set(r.map(v=>v.product_id))];
const {data:p}=await db.from('products_admin').select('id,name').in('id',pids);
const nm=new Map(p.map(v=>[v.id,v.name]));
const byP={};r.forEach(v=>{(byP[v.product_id]??=[]).push(v.new_value.source/v.old_value.source);});
const sun=Object.entries(byP).filter(([id])=>nm.get(+id)?.includes('サンスター'));
console.log('--- 19:10 run サンスター products ---');
sun.forEach(([id,rs])=>console.log(id,nm.get(+id).slice(0,40),rs.map(v=>((v-1)*100).toFixed(2)+'%').join('/')));
