import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './scripts/lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login');

const ids1 = Array.from({length:40},(_,i)=>3137+i);
const ids2 = Array.from({length:40},(_,i)=>3177+i);
for (const [label, ids] of [['17:10 band 3137-3176', ids1], ['18:10 band 3177-3216', ids2]]) {
  const r = await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at,sd_product_id,created_at').in('id', ids).order('id');
  if (r.error) throw new Error(r.error.message);
  let optSum = 0; const missing = [];
  for (const p of r.data) {
    const n = Array.isArray(p.set_options) ? p.set_options.length : 0;
    optSum += n;
  }
  const found = new Set(r.data.map(p=>p.id));
  for (const id of ids) if (!found.has(id)) missing.push(id);
  console.log(JSON.stringify({ label, rows: r.data.length, optSum, missing, statuses: r.data.reduce((a,p)=>{a[p.status]=(a[p.status]||0)+1;return a;},{}), stock50: r.data.filter(p=>p.stock===50).length, nullChecked: r.data.filter(p=>!p.sd_last_checked_at).length, nullSd: r.data.filter(p=>p.sd_product_id===null).length }));
}
// window
const since = new Date(Date.now() - 86400000).toISOString();
let all=[],from=0,total=0;
while(true){const r=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value',{count:'exact'}).gte('created_at',since).order('created_at',{ascending:false}).range(from,from+999);
 if(r.error) throw new Error(r.error.message); all.push(...r.data); total=r.count; if(all.length>=total)break; from+=1000;}
const types={}; for(const c of all) types[c.change_type]=(types[c.change_type]||0)+1;
console.log(JSON.stringify({since,total,fetched:all.length,types}));
