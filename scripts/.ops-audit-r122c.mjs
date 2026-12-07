import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a=await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if(a.error) throw new Error(a.error.message);
const q=async(s,e)=>{const out=[];let f=0;while(true){const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at').gte('created_at',s).lt('created_at',e).order('id',{ascending:true}).range(f,f+999);if(error)throw new Error(error.message);out.push(...data);if(data.length<1000)break;f+=1000;}return out;};
const now=await q('2026-11-29T08:10:00Z','2026-11-29T09:10:00Z');
const prev=await q('2026-11-28T08:10:00Z','2026-11-28T09:10:00Z');
console.log('window(08:10-09:10Z) now rows',now.length,'prev rows',prev.length,'delta',now.length-prev.length);
console.log('exact move: prior 24h 2347 - out + in =',2347-prev.length+now.length);
const all=[];let f=0;while(true){const {data,error}=await db.from('products_admin').select('id,set_options').order('id').range(f,f+999);if(error)throw new Error(error.message);all.push(...data);if(data.length<1000)break;f+=1000;}
const oc=id=>{const p=all.find(x=>x.id===id);return p?(p.set_options||[]).length:0;};
const failed=[4956,4957,4958,4959,4960,4961,4962,4963,4964,4965,4966,4967,4968,4969,4970,4971,4972,4973,4974,4975,4976,4977,4978,4979,4980,4981,4982,4983,4984];
const succ=Array.from({length:40},(_,i)=>4864+i).filter(id=>!failed.includes(id));
console.log('success products',succ.length,'optSum',succ.reduce((s,id)=>s+oc(id),0),'failed',failed.length,'failedOptSum',failed.reduce((s,id)=>s+oc(id),0));
console.log('16:10 run121 actual db rows',(await q('2026-11-29T07:10:00Z','2026-11-29T07:22:00Z')).length);
process.exit(0);
