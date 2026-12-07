import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });

const since='2026-11-26T12:12:09.492Z';
let all=[],from=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('created_at',since).order('id').range(from,from+999);all=all.concat(data);if(data.length<1000)break;from+=1000;}
const pu=all.filter(x=>x.change_type==='price_up');
const ten=pu.filter(x=>x.new_value.source/x.old_value.source>=1.10);
const tenP=[...new Set(ten.map(x=>x.product_id))].sort((a,b)=>a-b);
console.log('10%+ products',tenP.join(','));

// first observation ever per product + created_at of product
const {data:prod}=await db.from('products_admin').select('id,name,created_at,set_options').in('id',tenP);
const pm=new Map(prod.map(p=>[p.id,p]));
// all changes history for these
let hist=[],f2=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,created_at').in('product_id',tenP).order('id').range(f2,f2+999);hist=hist.concat(data);if(data.length<1000)break;f2+=1000;}
const first={},cnt={};
hist.forEach(h=>{if(!first[h.product_id]||h.created_at<first[h.product_id])first[h.product_id]=h.created_at; cnt[h.product_id]=(cnt[h.product_id]||0)+1;});
const base=new Date('2026-09-29T00:00:00Z');
console.log('id | rows | firstObs | daysSinceReg | rowsInWindow | maxRatio | opts');
const tenRowsByP={};
ten.forEach(x=>{(tenRowsByP[x.product_id]??=[]).push(x.new_value.source/x.old_value.source);});
for(const id of tenP){
  const p=pm.get(id);
  const f=first[id];
  const days=((new Date(f)-new Date(p.created_at))/86400000).toFixed(1);
  const rr=tenRowsByP[id];
  console.log(id,'|',cnt[id],'|',f.slice(0,16),'|',days+'d','|',rr.length,'|',Math.max(...rr).toFixed(4),'|',(p.set_options||[]).length,'|',(p.name||'').slice(0,32));
}
// which have >1 distinct observation timestamps (i.e., prior observation existed)
console.log('--- products whose first obs is NOT the window start (prior history exists) ---');
for(const id of tenP){ if(first[id]<'2026-11-26T12:12:09Z') console.log(id,'firstObs',first[id],'rows',cnt[id]); }
