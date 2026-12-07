import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
// 03:10 run rows grouped by product
const rows=[]; let from=0;
while(true){
  const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value')
    .gte('created_at','2026-11-28T18:10:00Z').lt('created_at','2026-11-28T18:20:00Z')
    .order('id',{ascending:true}).range(from,from+999);
  if(error) throw new Error(error.message); rows.push(...data); if(data.length<1000)break; from+=1000;
}
const g={}; for(const r of rows){ g[r.product_id]=g[r.product_id]||[]; g[r.product_id].push(r.change_type); }
console.log('rows',rows.length,'products',Object.keys(g).length);
const so=rows.filter(r=>r.change_type!=='price_up');
console.log('soldout',so.map(r=>`${r.product_id}@${r.created_at.slice(11,19)}`).join(' '));
console.log('4445 types',JSON.stringify(g[4445]),'4449',JSON.stringify(g[4449]),'4451',JSON.stringify(g[4451]));
// low stock scan among next band 4463-4507
const { data: nb } = await db.from('products_admin').select('id,stock,status,name').gte('id',4463).lte('id',4507).lte('stock',5).order('id');
console.log('lowstock next band', JSON.stringify(nb?.map(r=>({id:r.id,stock:r.stock,status:r.status,name:(r.name||'').slice(0,28)}))));
process.exit(0);
