import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const S=new Date(Date.now()-86400000).toISOString();
let all=[],f=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at',S).order('id').range(f,f+999);all=all.concat(data);if(data.length<1000)break;f+=1000;}
const so=all.filter(x=>x.change_type==='sold_out');
const ids=[...new Set(so.map(x=>x.product_id))];
const {data:p}=await db.from('products_admin').select('id,name').in('id',ids);
const ended=p.filter(x=>x.name.includes('【販売終了】')).map(x=>x.id).sort((a,b)=>a-b);
const real=p.filter(x=>!x.name.includes('【販売終了】')).map(x=>x.id).sort((a,b)=>a-b);
console.log('window sold_out rows',so.length,'products',ids.length);
console.log('ENDED',ended.length,':',ended.join(','));
console.log('REAL',real.length,':',real.join(','));
// paired with price_up in same run (within 5min)
const pu=all.filter(x=>x.change_type==='price_up');
const puT={};pu.forEach(x=>{(puT[x.product_id]??=[]).push(new Date(x.created_at).getTime());});
let paired=0,unp=[];
for(const s of so){const t=new Date(s.created_at).getTime();if((puT[s.product_id]||[]).some(v=>Math.abs(v-t)<=300000))paired++;else unp.push(s.product_id);}
console.log('sold_out paired with price_up ±5min:',paired,'unpaired:',unp.join(',')||'none');
