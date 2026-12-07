import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const {data:out}=await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at','2026-11-26T07:10:13Z').lt('created_at','2026-11-26T08:11:07Z');
const c={};out.forEach(r=>c[r.change_type]=(c[r.change_type]||0)+1);
console.log('outflow',out.length,JSON.stringify(c));
console.log('out sold_out ids',out.filter(r=>r.change_type==='sold_out').map(r=>r.product_id).join(','));
// 3159-3162 ratios same run
const {data:run}=await db.from('sd_product_changes').select('product_id,old_value,new_value').gte('created_at','2026-11-27T08:10:00Z').lt('created_at','2026-11-27T08:20:00Z');
const g={};
run.forEach(r=>{const k=r.product_id;(g[k]||=[]).push(((r.new_value.source/r.old_value.source-1)*100).toFixed(2));});
[3146,3147,3159,3160,3161,3162,3156,3157].forEach(id=>console.log('run17',id,(g[id]||['err']).join(' / ')));
// n cycle
[3146,3162].forEach(id=>{const rows=run.filter(r=>r.product_id===id);rows.forEach(r=>{const n=Math.log(r.new_value.source/r.old_value.source)/Math.log(1/0.95);console.log('n',id,r.old_value.option,'n=',n.toFixed(2));});});
// 3146 name/type: 什器セット single option
// check products 3163-3176 single option count
const {data:kao}=await db.from('products_admin').select('id,set_options').gte('id',3163).lte('id',3176);
console.log('3163-3176',kao.length,'single-opt',kao.filter(p=>(p.set_options||[]).length===1).length);
// 販売終了 active count in band 3137-3176
const {data:band}=await db.from('products_admin').select('id,name,status,stock').gte('id',3137).lte('id',3176).like('name','%【販売終了】%');
console.log('band hyouji',band.length);
