import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const {data:q}=await db.from('products_admin').select('id,sd_last_checked_at').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(45);
console.log('head',q[0].id,'41st',q[40].id,'45th',q[44].id);
const expected=[];for(let i=0;i<41;i++){expected.push(q[0].id+i);}
const gaps=expected.filter(x=>!q.slice(0,41).some(y=>y.id===x));
console.log('gaps',gaps.join(',')||'0','nonnull in head',q.filter(x=>x.sd_last_checked_at).length);
