import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const grab = async (table, cols, gte, lt) => { const out=[]; let from=0; while(true){ let q=db.from(table).select(cols).order('id',{ascending:true}).range(from,from+999); if(gte) q=q.gte('created_at',gte); if(lt) q=q.lt('created_at',lt); const {data,error}=await q; if(error) throw new Error(error.message); out.push(...data); if(data.length<1000)break; from+=1000; } return out; };
// run 119 rows
const r = await grab('sd_product_changes','id,product_id,change_type,created_at,old_value,new_value','2026-11-29T05:10:00Z','2026-11-29T05:20:00Z');
const up=r.filter(x=>x.change_type==='price_up');
const ratios=up.map(x=>x.new_value.source/x.old_value.source);
const pcts=ratios.map(x=>(x-1)*100);
console.log('RUN119 rows',r.length,'price_up',up.length,'band products',new Set(r.map(x=>x.product_id)).size);
console.log('PCT min',Math.min(...pcts).toFixed(3),'median',pcts.sort((a,b)=>a-b)[Math.floor(pcts.length/2)].toFixed(3),'max',Math.max(...pcts).toFixed(3),'gt6',pcts.filter(p=>p>6).length,'ge10',pcts.filter(p=>p>=10).length);
// value validation
let badW=0,badC=0;
for(const x of up){ const n=x.new_value, old=x.old_value;
  const wh=Math.round(n.source*1.25); // half-up on positive integers: Math.round(x+0.5)? use floor(x+0.5)
  const wh2=Math.floor(n.source*1.25+0.5), c2=Math.floor(wh2*1.5+0.5);
  if(n.wholesale!==wh2) badW++;
  if(n.original!==c2) badC++;
}
console.log('VALUE badWholesale',badW,'badConsumer',badC);
// 24h window at 14:20 and prior 13:21 window
const w = await grab('sd_product_changes','id,product_id,change_type,created_at','2026-11-28T05:20:00Z',null);
console.log('WINDOW now rows',w.length,'price_up',w.filter(x=>x.change_type==='price_up').length,'other',w.filter(x=>x.change_type!=='price_up').length,'uniqueOther',new Set(w.filter(x=>x.change_type!=='price_up').map(x=>x.product_id)).size);
// window boundaries arithmetic using 13:21 report baseline (2371 rows, start 2026-11-28T04:21:13Z)
const prevStart='2026-11-28T04:21:13Z', nowStart='2026-11-28T05:20:00Z';
const allw = await grab('sd_product_changes','id,product_id,change_type,created_at',prevStart,null);
const out=allw.filter(x=>x.created_at<nowStart), inn=allw.filter(x=>x.created_at>='2026-11-29T05:10:00Z');
console.log('WINDOW arithmetic prev2371 - out',out.length,'+ in',inn.length,'=',2371-out.length+inn.length);
// products
const all=[]; let from=0; while(true){ const {data,error}=await db.from('products_admin').select('id,status,stock,sd_last_checked_at,sd_product_id,name,set_options').order('id').range(from,from+999); if(error) throw new Error(error.message); all.push(...data); if(data.length<1000)break; from+=1000; }
const sd=all.filter(x=>x.sd_product_id);
console.log('SD total',sd.length,'covered',sd.filter(x=>x.sd_last_checked_at).length,'null',sd.filter(x=>!x.sd_last_checked_at).length);
console.log('ALL inactive',all.filter(x=>x.status==='inactive').length,'stock0',all.filter(x=>x.stock===0).length,'active0',all.filter(x=>x.status==='active'&&x.stock===0).map(x=>x.id).join(','));
const band=all.filter(x=>x.id>=4863&&x.id<=4903);
console.log('BAND 4863-4903 count',band.length,'optSum',band.reduce((s,x)=>s+(x.set_options||[]).length,0),'successOptSum',band.filter(x=>x.id!==4885).reduce((s,x)=>s+(x.set_options||[]).length,0));
for(const id of [4864,4885,4874,4883,4888,4889]){ const x=all.find(y=>y.id===id); console.log('DETAIL',id,x?.status,x?.stock,JSON.stringify(x?.name||'').slice(0,90),'sd',x?.sd_product_id,'checked',x?.sd_last_checked_at,'opts',(x?.set_options||[]).map(o=>o.id).join(',')); }
process.exit(0);
