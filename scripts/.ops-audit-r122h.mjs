import {createClient} from '@supabase/supabase-js';import{createSupabase,loadEnvFiles}from'./lib/sd-core.mjs';process.chdir(new URL('../',import.meta.url).pathname);loadEnvFiles();const db=createSupabase(createClient);const a=await db.auth.signInWithPassword({email:process.env.WELMES_ADMIN_EMAIL,password:process.env.WELMES_ADMIN_PASSWORD});if(a.error)throw a.error;
const q=async(s,e)=>{const o=[];let f=0;while(true){const{data:d,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at').gte('created_at',s).lt('created_at',e).order('id',{ascending:true}).range(f,f+999);if(error)throw error;o.push(...d);if(d.length<1000)break;f+=1000;}return o;};
const w=await q('2026-11-28T04:02:19Z','2026-11-29T09:10:00Z');
const out=await q('2026-11-28T04:02:19Z','2026-11-28T05:02:19Z');
const inn=await q('2026-11-29T08:02:19Z','2026-11-29T09:10:00Z');
console.log('since 04:02:19Z','w',w.length,'out',out.length,'in',inn.length,'expected',w.length-out.length+inn.length,'up',w.filter(r=>r.change_type==='price_up').length,'so',w.filter(r=>r.change_type==='sold_out').length);
process.exit(0);
