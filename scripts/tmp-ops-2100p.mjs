import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// 17:10 run manufacturer comparison for 3162 / 3146
const s='2026-11-27T08:10:05Z',e='2026-11-27T08:15:00Z';
let all=[],f=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,old_value,new_value,change_type').gte('created_at',s).lte('created_at',e).order('id').range(f,f+999);all=all.concat(data);if(data.length<1000)break;f+=1000;}
const pu=all.filter(x=>x.change_type==='price_up');
const pids=[...new Set(pu.map(x=>x.product_id))];
const {data:p}=await db.from('products_admin').select('id,name').in('id',pids);
const nm=new Map(p.map(v=>[v.id,v.name]));
const byP={};pu.forEach(v=>{(byP[v.product_id]??=[]).push(v.new_value.source/v.old_value.source);});
console.log('=== 17:10 run (68 price_up rows, 40 products) manufacturer grouping ===');
const rows=Object.entries(byP).map(([id,rs])=>({id:+id,name:nm.get(+id),mx:Math.max(...rs),mn:Math.min(...rs)})).sort((a,b)=>b.mx-a.mx);
rows.forEach(r=>console.log(' ',r.id,(r.mx*100-100).toFixed(2)+'%','~',(r.mn*100-100).toFixed(2)+'%','|',(r.name||'').replace(/【.*?】/,'').slice(0,38),'|',(r.name||'').match(/【(.+?)】/)?.[1]||''));
// NULL frontier
const {count:nullCnt}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).is('sd_last_checked_at',null);
const {count:stale}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).not('sd_last_checked_at','is',null).lt('sd_last_checked_at','2026-11-01T00:00:00Z');
const {count:cov}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).not('sd_last_checked_at','is',null);
console.log('NULL chk',nullCnt,'stale(<11-01)',stale,'covered',cov);
