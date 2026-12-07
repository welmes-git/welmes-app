import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const since='2026-11-26T08:11:07Z';
let all=[],from=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at',since).order('created_at',{ascending:true}).order('id',{ascending:true}).range(from,from+999);all=all.concat(data);if(data.length<1000)break;from+=1000;}
const b={};
all.forEach(r=>{const k=r.created_at.slice(0,13)+':'+String(Math.floor(+r.created_at.slice(14,16)/10)*10).padStart(2,'0');b[k]=(b[k]||0)+1;});
const keys=Object.keys(b).sort();
console.log('rows',all.length,'buckets',keys.length);
console.log(keys.map(k=>k.slice(11)+'='+b[k]).join(' '));
