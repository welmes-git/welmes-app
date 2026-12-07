import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const {data:rows}=await db.from('sd_product_changes').select('*').gte('created_at','2026-11-26T12:10:00Z').lt('created_at','2026-11-26T12:40:00Z').limit(3);
console.log(JSON.stringify(rows,null,1).slice(0,1500));
