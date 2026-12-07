import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');

async function queue(limit){
  const rows=[]; let from=0;
  while(rows.length<limit){
    const { data, error } = await db.from('products_admin')
      .select('id,name,set_options,sd_product_id,sd_last_checked_at')
      .is('sd_last_checked_at', null).not('sd_product_id','is', null)
      .order('id',{ascending:true}).range(from, from+999);
    if(error) throw new Error(error.message);
    rows.push(...data);
    if(data.length<1000) break;
    from+=1000;
  }
  return rows.slice(0,limit);
}
const q = await queue(45);
const q40 = q.slice(0,40);
const dist = {};
for(const r of q40){ const n=(r.set_options||[]).length; dist[n]=(dist[n]||0)+1; }
const optSum40 = q40.reduce((s,r)=>s+((r.set_options||[]).length),0);

// no_sets candidates
const nsIds=[3653,3919,3979,4000,4151,4154,4404,4405,4406,4407,4408,4455,4450];
const { data: ns } = await db.from('products_admin').select('id,name,status,stock,set_options,sd_product_id,sd_last_checked_at,created_at').in('id',nsIds).order('id');
const nsRows=(ns||[]).map(r=>({id:r.id,status:r.status,stock:r.stock,opts:(r.set_options||[]).length,sd:r.sd_product_id?'y':'n',checked:r.sd_last_checked_at?r.sd_last_checked_at.slice(5,19):null,created:(r.created_at||'').slice(0,10),name:(r.name||'').slice(0,40)}));

// 4404-4408 manufacturer group check
const { data: vape } = await db.from('products_admin').select('id,name,status,stock,set_options').gte('id',4400).lte('id',4412).order('id');
const vapeRows=(vape||[]).map(r=>({id:r.id,opts:(r.set_options||[]).length,status:r.status,stock:r.stock,name:(r.name||'').slice(0,42)}));

console.log(JSON.stringify({
  queue:{first:q[0]?.id,fortieth:q40[39]?.id,fortyFirst:q[40]?.id,optSum40,dist,first45:q.map(r=>r.id)},
  noSets:nsRows,
  vape:vapeRows
},null,1));
process.exit(0);
