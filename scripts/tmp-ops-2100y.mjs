import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const {data:p}=await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at,created_at').in('id',[3322,5960,3129,5958,3252,3085,3086]);
p.forEach(x=>console.log(x.id,'sd='+x.sd_product_id,'st='+x.stock,'chk='+(x.sd_last_checked_at||'NULL'),'|',x.name.replace('【牛乳石鹸共進社】','')));
