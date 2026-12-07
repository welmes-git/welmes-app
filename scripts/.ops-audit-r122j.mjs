import {createClient} from '@supabase/supabase-js';import{createSupabase,loadEnvFiles}from'./lib/sd-core.mjs';process.chdir(new URL('../',import.meta.url).pathname);loadEnvFiles();const db=createSupabase(createClient);const a=await db.auth.signInWithPassword({email:process.env.WELMES_ADMIN_EMAIL,password:process.env.WELMES_ADMIN_PASSWORD});if(a.error)throw a.error;
const q=async(s,e)=>{const o=[];let f=0;while(true){const{data:d,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at').gte('created_at',s).lt('created_at',e).order('id',{ascending:true}).range(f,f+999);if(error)throw error;o.push(...d);if(d.length<1000)break;f+=1000;}return o;};
const r119=await q('2026-11-29T05:10:00Z','2026-11-29T05:20:00Z');
const r122=await q('2026-11-29T08:10:00Z','2026-11-29T08:20:00Z');
const rng=(rows)=>[Math.min(...rows.map(r=>r.product_id)),Math.max(...rows.map(r=>r.product_id))];
console.log('run119 band',rng(r119),'rows',r119.length);
console.log('run122 band',rng(r122),'rows',r122.length);
console.log('run122 missing',Array.from({length:40},(_,i)=>4864+i).filter(i=>!r122.find(r=>r.product_id===i)).join(','));
process.exit(0);
