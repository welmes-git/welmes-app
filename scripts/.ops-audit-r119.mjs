import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
// 14:10 run window (05:10Z onward)
const rows=[]; let from=0;
while(true){
  const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value')
    .gte('created_at','2026-11-29T05:10:00Z').lt('created_at','2026-11-29T05:22:00Z')
    .order('id',{ascending:true}).range(from,from+999);
  if(error) throw new Error(error.message); rows.push(...data); if(data.length<1000)break; from+=1000;
}
const g={}; for(const r of rows){ g[r.product_id]=g[r.product_id]||[]; g[r.product_id].push(r.change_type); }
const up=rows.filter(r=>r.change_type==='price_up');
const ms=up.map(r=>r.new_value.source/r.old_value.source);
console.log('run119 rows',rows.length,'products',Object.keys(g).length,'price_up',up.length,'other',rows.length-up.length);
console.log('min',Math.min(...ms).toFixed(6),'max',Math.max(...ms).toFixed(6),'maxpct',((Math.max(...ms)-1)*100).toFixed(3));
console.log('sold_out',rows.filter(r=>r.change_type!=='price_up').map(r=>`${r.product_id}@${r.created_at.slice(11,19)}`).join(' '));
console.log('product ids',Object.keys(g).join(' '));
// all-time 24h window with id sort
const w=[]; from=0;
while(true){
  const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at')
    .gte('created_at','2026-11-28T05:15:00Z')
    .order('id',{ascending:true}).range(from,from+999);
  if(error) throw new Error(error.message); w.push(...data); if(data.length<1000)break; from+=1000;
}
console.log('24h window rows',w.length,'price_up',w.filter(r=>r.change_type==='price_up').length,'other',w.filter(r=>r.change_type!=='price_up').length);
// coverage/stock/status
const all=[]; from=0;
while(true){
  const {data,error}=await db.from('products_admin').select('id,status,stock,sd_last_checked_at,sd_product_id,name').order('id').range(from,from+999);
  if(error) throw new Error(error.message); all.push(...data); if(data.length<1000)break; from+=1000;
}
const nn=all.filter(r=>r.sd_last_checked_at&&r.sd_product_id);
console.log('products total',all.length,'covered',nn.length,'null',all.length-nn.length,'inactive',all.filter(r=>r.status==='inactive').length,'stock0',all.filter(r=>r.stock===0).length,'active0',all.filter(r=>r.status==='active'&&r.stock===0).map(r=>r.id));
console.log('sales_end_active',all.filter(r=>(r.name||'').includes('【販売終了】')&&r.status==='active').map(r=>r.id).join(' '));
// band 4863-4903 option sum
const band=all.filter(r=>r.id>=4863&&r.id<=4903);
console.log('band 4863-4903 count',band.length,'optSum',band.reduce((s,r)=>s+((r.set_options||[]).length),0),'missing',Array.from({length:41},(_,i)=>4863+i).filter(i=>!band.find(r=>r.id===i)).join(' '));
process.exit(0);
