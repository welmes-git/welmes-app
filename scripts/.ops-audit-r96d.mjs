import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
async function grab(pat){
  const out=[];let from=0;
  while(true){const {data,error}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options,created_at').ilike('name',pat).order('id').range(from,from+999);
  if(error)throw new Error(error.message);out.push(...data);if(data.length<1000)break;from+=1000;}
  return out;
}
const dav=await grab('%ダヴ%ボディウォッシュ%');
const lx=await grab('%ラックス%バスグロウ%');
const tb=await grab('%TSUBAKI%');
function sum(rows){
  const g={};
  for(const r of rows){const k=r.status+'/'+r.stock; g[k]=(g[k]||0)+1;}
  return {n:rows.length,g};
}
console.log(JSON.stringify({
  dav:{...sum(dav), rows:dav.map(r=>({id:r.id,st:r.status,stock:r.stock,chk:(r.sd_last_checked_at||'NULL').slice(5,16),n:r.name.replace(/【[^】]*】/g,'').slice(0,34)}))},
  lux:{...sum(lx), rows:lx.map(r=>({id:r.id,st:r.status,stock:r.stock,chk:(r.sd_last_checked_at||'NULL').slice(5,16),n:r.name.replace(/【[^】]*】/g,'').slice(0,30)}))},
  tsubaki:sum(tb)
},null,1));
process.exit(0);
