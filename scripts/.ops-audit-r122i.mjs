import {createClient} from '@supabase/supabase-js';import{createSupabase,loadEnvFiles}from'./lib/sd-core.mjs';process.chdir(new URL('../',import.meta.url).pathname);loadEnvFiles();const db=createSupabase(createClient);const a=await db.auth.signInWithPassword({email:process.env.WELMES_ADMIN_EMAIL,password:process.env.WELMES_ADMIN_PASSWORD});if(a.error)throw a.error;
const q=async(s,e)=>{const o=[];let f=0;while(true){const{data:d,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at').gte('created_at',s).lt('created_at',e).order('id',{ascending:true}).range(f,f+999);if(error)throw error;o.push(...d);if(d.length<1000)break;f+=1000;}return o;};
const w=await q('2026-11-28T04:43:52Z','2026-11-29T09:10:00Z');
const prior=await q('2026-11-28T04:43:52Z','2026-11-28T08:43:52Z');
const more=await q('2026-11-28T08:43:52Z','2026-11-28T09:10:00Z');
console.log('w',w.length,'prior 13:43-17:43JST',prior.length,'more 17:43-18:10JST',more.length,'sum',prior.length+more.length);
process.exit(0);
