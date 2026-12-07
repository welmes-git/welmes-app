import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const cnt=async(s,e)=>{const {count}=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',s).lt('created_at',e);return count;};
console.log('08:06:13~08:11:07 outflow', await cnt('2026-11-26T08:06:13.443Z','2026-11-26T08:11:07.756Z'));
console.log('check 2341-'+ 'X' +'+68 = 2383 -> X=', 2341+68-2383);
// 2155
const {data:p2155}=await db.from('products_admin').select('id,name,status,stock').eq('id',2155);
console.log('2155',JSON.stringify(p2155[0]||null).slice(0,160));
// 花王 3163-3176 ratios
const {data:run}=await db.from('sd_product_changes').select('product_id,old_value,new_value').gte('created_at','2026-11-27T08:10:00Z').lt('created_at','2026-11-27T08:20:00Z');
const g={};run.forEach(r=>{const k=r.product_id;(g[k]||=[]).push(((r.new_value.source/r.old_value.source-1)*100).toFixed(2));});
for(let i=3163;i<=3176;i++) console.log('kao',i,(g[i]||['-']).join(' '));
// コスメステーション 3159-3162 and デンタルプロ 3146-3147 same-run contrast
console.log('--- 3146 vs 3147 (デンタルプロ):',(g[3146]||[]).join(','),'|',(g[3147]||[]).join(','));
console.log('--- 3159-3161 vs 3162 (コスメステーション):',(g[3159]||[]).join(','),(g[3160]||[]).join(','),(g[3161]||[]).join(','),'|',(g[3162]||[]).join(','));
