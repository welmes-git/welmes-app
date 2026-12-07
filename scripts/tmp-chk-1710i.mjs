import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
// per-run counts inside window since 2026-11-26T08:11:07Z
const since='2026-11-26T08:11:07Z';
const {data:all}=await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at',since).order('created_at',{ascending:true});
const buckets={};
all.forEach(r=>{const k=r.created_at.slice(0,13)+':'+String(Math.floor(+r.created_at.slice(14,16)/10)*10).padStart(2,'0');buckets[k]=(buckets[k]||0)+1;});
const keys=Object.keys(buckets).sort();
console.log('bucket count',keys.length);
let s=0;keys.forEach(k=>{s+=buckets[k];});
console.log('sum',s,'rows',all.length);
console.log(keys.map(k=>k+'='+buckets[k]).join(' '));
