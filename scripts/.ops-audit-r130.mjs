import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const grab=async(cols,gte,lt)=>{const out=[];let from=0;while(true){let q=db.from('sd_product_changes').select(cols).order('id',{ascending:true}).range(from,from+999);if(gte)q=q.gte('created_at',gte);if(lt)q=q.lt('created_at',lt);const {data,error}=await q;if(error)throw new Error(error.message);out.push(...data);if(data.length<1000)break;from+=1000;}return out;};
const r=await grab('id,product_id,change_type,created_at,old_value,new_value','2026-11-29T16:10:00Z','2026-11-29T16:20:00Z');
const up=r.filter(x=>x.change_type==='price_up');
const pcts=up.map(x=>(x.new_value.source/x.old_value.source-1)*100).sort((a,b)=>a-b);
console.log('RUN130 rows',r.length,'price_up',up.length,'other',r.length-up.length,'products',new Set(r.map(x=>x.product_id)).size);
console.log('PCT min',pcts[0]?.toFixed(3),'median',pcts[Math.floor(pcts.length/2)]?.toFixed(3),'max',pcts.at(-1)?.toFixed(3),'gt6',pcts.filter(p=>p>6).length,'ge10',pcts.filter(p=>p>=10).length);
let bw=0,bc=0;for(const x of up){const n=x.new_value;const w=Math.floor(n.source*1.25+0.5),c=Math.floor(w*1.5+0.5);if(n.wholesale!==w)bw++;if(n.original!==c)bc++;}
console.log('VALUE badWholesale',bw,'badConsumer',bc);
const w=await grab('id,product_id,change_type,created_at','2026-11-28T16:21:00Z',null);
console.log('WINDOW rows',w.length,'price_up',w.filter(x=>x.change_type==='price_up').length,'other',w.filter(x=>x.change_type!=='price_up').length);
const all=[];let from=0;while(true){const {data,error}=await db.from('products_admin').select('id,status,stock,sd_last_checked_at,sd_product_id,name,set_options').order('id').range(from,from+999);if(error)throw new Error(error.message);all.push(...data);if(data.length<1000)break;from+=1000;}
const sd=all.filter(x=>x.sd_product_id);
console.log('SD total',sd.length,'covered',sd.filter(x=>x.sd_last_checked_at).length,'null',sd.filter(x=>!x.sd_last_checked_at).length);
console.log('ALL inactive',all.filter(x=>x.status==='inactive').length,'stock0',all.filter(x=>x.stock===0).length,'active0',all.filter(x=>x.status==='active'&&x.stock===0).map(x=>x.id).join(','));
const band=all.filter(x=>x.id>=5238&&x.id<=5277);
console.log('BAND 5238-5277 count',band.length,'optSum',band.reduce((s,x)=>s+(x.set_options||[]).length,0),'checkedAdvanced',band.filter(x=>x.sd_last_checked_at&&x.sd_last_checked_at>='2026-11-29T16:10:00Z').length);
const low=band.filter(x=>x.status==='active'&&x.stock<50);
console.log('BAND lowstock',low.map(x=>`${x.id}:${x.stock}:${(x.name||'').slice(0,24)}`).join(' | '));
process.exit(0);
