import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const blk=async(lo,hi)=>{const {data}=await db.from('products_admin').select('id,name').gte('id',lo).lte('id',hi).order('id');let prev=null,b=[];data.forEach(p=>{const m=(p.name.match(/^【([^】]+)】/)||[,'(none)'])[1];if(m!==prev){b.push(m+'@'+p.id);prev=m;}});console.log(lo+'-'+hi,'n='+data.length,'blocks='+b.length);console.log('  '+b.join(' | '));};
await blk(3057,3096); await blk(3097,3136); await blk(3177,3216);
// 3150/3151 refill ratios confirm
const {data:run}=await db.from('sd_product_changes').select('product_id,old_value,new_value').gte('created_at','2026-11-27T08:10:00Z').lt('created_at','2026-11-27T08:20:00Z');
const g={};run.forEach(r=>{const k=r.product_id;(g[k]||=[]).push(((r.new_value.source/r.old_value.source-1)*100).toFixed(2));});
[3150,3151,3153,3154].forEach(i=>console.log('refill',i,(g[i]||[]).join(' ')));
