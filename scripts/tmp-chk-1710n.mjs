import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const {data}=await db.from('products_admin').select('id,name,set_options').in('id',[3146,3162,3159]);
data.forEach(p=>{console.log('==',p.id,p.name.slice(0,40));p.set_options.forEach(o=>console.log('  ',JSON.stringify(o)));});
