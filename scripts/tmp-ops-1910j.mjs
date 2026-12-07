import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// サンスター 10%+ historical vectors
const {data:r}=await db.from('sd_product_changes').select('product_id,created_at,old_value,new_value').eq('change_type','price_up').in('product_id',[2462,2488,2489,3223,3250,3253]).order('created_at');
const g={};
r.forEach(x=>{(g[x.product_id]??=[]).push([x.created_at.slice(5,16),(x.new_value.source/x.old_value.source*100-100).toFixed(2),x.old_value.source+'→'+x.new_value.source]);});
for(const k of Object.keys(g)){console.log('---',k);g[k].forEach(v=>console.log('   ',v[0],v[1]+'%',v[2]));}
