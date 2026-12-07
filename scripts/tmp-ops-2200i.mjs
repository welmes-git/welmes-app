import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// next band
const {data:q}=await db.from('products_admin').select('id,set_options,sd_last_checked_at').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(42);
const first40=q.slice(0,40);
console.log('next 40 ids:',first40.map(x=>x.id).join(','));
console.log('range',first40[0].id,'-',first40[39].id,'optsum',first40.reduce((a,x)=>a+(x.set_options||[]).length,0),'withPriorChk',first40.filter(x=>x.sd_last_checked_at).length);
console.log('41st:',q[40].id,'42nd:',q[41].id);
// 10%+ in current 24h window
const S=new Date(Date.now()-86400000).toISOString();
let all=[],f=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('created_at',S).order('id').range(f,f+999);all=all.concat(data);if(data.length<1000)break;f+=1000;}
const pu=all.filter(x=>x.change_type==='price_up');
const ten=pu.filter(x=>x.new_value.source/x.old_value.source>=1.10);
const tp=[...new Set(ten.map(x=>x.product_id))];
console.log('24h window pu',pu.length,'10%+ rows',ten.length,'products',tp.length);
console.log('products:',tp.sort((a,b)=>a-b).join(','));
// ratio n distribution
const base=1/0.95;
const ns=ten.map(x=>Math.log(x.new_value.source/x.old_value.source)/Math.log(base)).sort((a,b)=>a-b);
console.log('n values',ns.map(v=>v.toFixed(2)).join(' '));
