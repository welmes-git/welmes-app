import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const rows=[]; let from=0;
while(true){
  const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value')
    .gte('created_at','2026-11-28T18:05:00.724Z').lt('created_at','2026-11-28T18:16:00.000Z')
    .order('id',{ascending:true}).range(from,from+999);
  if(error) throw new Error(error.message); rows.push(...data); if(data.length<1000)break; from+=1000;
}
const up=rows.filter(r=>r.change_type==='price_up');
const ms=up.map(r=>r.new_value.source/r.old_value.source);
console.log('rows',rows.length,'up',up.length,'min',Math.min(...ms).toFixed(6),'max',Math.max(...ms).toFixed(6),'maxpct',((Math.max(...ms)-1)*100).toFixed(3));
const per={}; for(const r of up){per[r.product_id]=(per[r.product_id]||0)+1;}
console.log('products with price_up',Object.keys(per).length);
console.log('sold_out ids',rows.filter(r=>r.change_type!=='price_up').map(r=>r.product_id));
// 02:10 band invariant
const b=[]; from=0;
while(true){
  const {data,error}=await db.from('products_admin').select('id,set_options').gte('id',4383).lte('id',4422).order('id').range(from,from+999);
  if(error) throw new Error(error.message); b.push(...data); if(data.length<1000)break; from+=1000;
}
console.log('band 4383-4422 count',b.length,'optSum',b.reduce((s,r)=>s+(r.set_options||[]).length,0));
process.exit(0);
