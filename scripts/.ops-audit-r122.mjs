import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail: ' + a.error.message);
// 14:10-17:10 runs windows (UTC): 05:10,06:10,07:10,08:10
for (const [label,start,end] of [
  ['run119 14:10','2026-11-29T05:10:00Z','2026-11-29T05:22:00Z'],
  ['run120 15:10','2026-11-29T06:10:00Z','2026-11-29T06:22:00Z'],
  ['run121 16:10','2026-11-29T07:10:00Z','2026-11-29T07:22:00Z'],
  ['run122 17:10','2026-11-29T08:10:00Z','2026-11-29T08:22:00Z'],
]) {
  const rows=[]; let from=0;
  while(true){
    const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value')
      .gte('created_at',start).lt('created_at',end).order('id',{ascending:true}).range(from,from+999);
    if(error) throw new Error(error.message); rows.push(...data); if(data.length<1000)break; from+=1000;
  }
  const up=rows.filter(r=>r.change_type==='price_up');
  const ms=up.map(r=>r.new_value.source/r.old_value.source);
  console.log(label,'rows',rows.length,'products',new Set(rows.map(r=>r.product_id)).size,'price_up',up.length,'other',rows.length-up.length,
    'min',ms.length?Math.min(...ms).toFixed(6):'-','max',ms.length?Math.max(...ms).toFixed(6):'-',
    'maxpct',ms.length?((Math.max(...ms)-1)*100).toFixed(3):'-',
    'gt6',ms.filter(x=>x>1.06).length,'gt10',ms.filter(x=>x>=1.10).length);
  const other=rows.filter(r=>r.change_type!=='price_up');
  if(other.length) console.log('  other:',other.map(r=>`${r.product_id}:${r.change_type}`).join(' '));
}
// 24h window with id sort (18:10Z cut)
const w=[]; let from=0;
while(true){
  const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at')
    .gte('created_at','2026-11-28T09:10:00Z').order('id',{ascending:true}).range(from,from+999);
  if(error) throw new Error(error.message); w.push(...data); if(data.length<1000)break; from+=1000;
}
console.log('24h rows(09:10Z)',w.length,'price_up',w.filter(r=>r.change_type==='price_up').length,'sold_out',w.filter(r=>r.change_type==='sold_out').length);
// products coverage/status
const all=[]; from=0;
while(true){
  const {data,error}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,sd_product_id,set_options').order('id').range(from,from+999);
  if(error) throw new Error(error.message); all.push(...data); if(data.length<1000)break; from+=1000;
}
const nn=all.filter(r=>r.sd_last_checked_at&&r.sd_product_id);
console.log('products total',all.length,'covered',nn.length,'pct',(100*nn.length/all.length).toFixed(2),'null',all.length-nn.length,'inactive',all.filter(r=>r.status==='inactive').length,'stock0',all.filter(r=>r.stock===0).length,'active0',all.filter(r=>r.status==='active'&&r.stock===0).map(r=>r.id));
const se=all.filter(r=>(r.name||'').includes('【販売終了】'));
console.log('sales_end total',se.length,'active',se.filter(r=>r.status==='active').length,'inactive',se.filter(r=>r.status==='inactive').length);
console.log('sales_end_active_ids',se.filter(r=>r.status==='active').map(r=>r.id).join(' '));
// expected next band 4904-4944 (17:10 was 4,864-4,903)
const nb=all.filter(r=>r.id>=4864&&r.id<=4903);
console.log('band 4864-4903 count',nb.length,'optSum',nb.reduce((s,r)=>s+(r.set_options||[]).length,0),'missing',Array.from({length:40},(_,i)=>4864+i).filter(i=>!nb.find(r=>r.id===i)).join(' '),'checkedNonNull',nb.filter(r=>r.sd_last_checked_at).length);
const nx=all.filter(r=>r.id>=4904&&r.id<=4943);
console.log('NEXT 4904-4943 count',nx.length,'optSum',nx.reduce((s,r)=>s+(r.set_options||[]).length,0),'missing',Array.from({length:40},(_,i)=>4904+i).filter(i=>!nx.find(r=>r.id===i)).join(' '));
for(const id of [4951,4952,4955,4956,4983,4984,4864,4885]){const r=all.find(x=>x.id===id);if(r)console.log('ID',id,'status',r.status,'stock',r.stock,'checked',r.sd_last_checked_at,'opts',(r.set_options||[]).length,'name',(r.name||'').slice(0,50));}
process.exit(0);
