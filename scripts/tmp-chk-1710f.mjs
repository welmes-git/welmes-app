import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const {data:p}=await db.from('products_admin').select('id,name,set_options').in('id',[3157,3146,3163,3176]);
p.forEach(x=>console.log(x.id,JSON.stringify((x.set_options||[]).map(o=>o.label||o.option||Object.keys(o))),x.name.slice(0,40)));
// last checked at for band
const {data:b}=await db.from('products_admin').select('id,sd_last_checked_at').gte('id',3137).lte('id',3176).order('id');
console.log('band checked nonnull',b.filter(x=>x.sd_last_checked_at).length,'/',b.length);
console.log('max',b.map(x=>x.sd_last_checked_at).filter(Boolean).sort().pop());
