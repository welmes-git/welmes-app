import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const {data:r}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at','2026-11-27T10:09:00Z').lte('created_at','2026-11-27T10:15:00Z');
const byP={};
r.filter(x=>x.change_type==='price_up').forEach(x=>{(byP[x.product_id]??=[]).push((x.new_value.source/x.old_value.source*100-100).toFixed(2));});
const ids=Object.keys(byP).map(Number).sort((a,b)=>a-b);
const {data:p}=await db.from('products_admin').select('id,name').in('id',ids);
const nm={}; p.forEach(x=>nm[x.id]=x.name);
for(const id of ids){
  const v=byP[id];
  const mx=Math.max(...v.map(Number));
  const maker=(nm[id]||'').match(/【(.+?)】/)?.[1]||'(なし)';
  console.log(String(id).padStart(5), mx.toFixed(2).padStart(6)+'%', maker.padEnd(12), v.join('/'), (nm[id]||'').slice(0,28));
}
