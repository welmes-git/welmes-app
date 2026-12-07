import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail: ' + a.error.message);
const q=async(start,end)=>{const rows=[];let from=0;while(true){const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at').gte('created_at',start).lt('created_at',end).order('id',{ascending:true}).range(from,from+999);if(error)throw new Error(error.message);rows.push(...data);if(data.length<1000)break;from+=1000;}return rows;};
const now=new Date('2026-11-29T09:10:00Z');
const prev=new Date('2026-11-28T09:10:00Z');
const w=await q(prev.toISOString(),now.toISOString());
const out=w.filter(r=>new Date(r.created_at)<new Date('2026-11-28T10:10:00Z')).length;
const inn=await q('2026-11-29T08:10:00Z','2026-11-29T09:10:00Z');
console.log('WINDOW now',w.length,'out(09:10-10:10Z prevday)',out,'in(08:10-09:10Z today)',inn.length,'expected',w.length-out+inn.length);
console.log('precise: 24h rows',w.length,'price_up',w.filter(r=>r.change_type==='price_up').length,'sold_out',w.filter(r=>r.change_type==='sold_out').length,'other',w.filter(r=>!['price_up','sold_out'].includes(r.change_type)).length);
// run122 values check (17:10 08:10Z-08:20Z)
const r122=await q('2026-11-29T08:10:00Z','2026-11-29T08:22:00Z');
console.log('run122 rows',r122.length,'uniq products',new Set(r122.map(r=>r.product_id)).size);
const all=[];let from=0;while(true){const {data,error}=await db.from('products_admin').select('id,set_options').order('id').range(from,from+999);if(error)throw new Error(error.message);all.push(...data);if(data.length<1000)break;from+=1000;}
const optCount=(id)=>{const p=all.find(x=>x.id===id);return p?(p.set_options||[]).length:0;};
const succ=new Set([...Array(40)].map((_,i)=>4864+i)).filter(id=>![4956,4957,4958,4959,4960,4961,4962,4963,4964,4965,4966,4967,4968,4969,4970,4971,4972,4973,4974,4975,4976,4977,4978,4979,4980,4981,4982,4983,4984].includes(id));
console.log('run122 expected optSum (40 - 29 skipped)',[...succ].reduce((s,id)=>s+optCount(id),0),'db rows',r122.length);
process.exit(0);
