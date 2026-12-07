import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const since='2026-11-26T10:31:45.250Z';
let all=[],from=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at',since).order('id').range(from,from+999);all=all.concat(data);if(data.length<1000)break;from+=1000;}
const so=all.filter(x=>x.change_type==='sold_out');
const pu=all.filter(x=>x.change_type==='price_up');
const puByP={};pu.forEach(x=>{(puByP[x.product_id]??=[]).push(new Date(x.created_at).getTime());});
let paired=0,unpaired=[];
for(const s of so){
  const t=new Date(s.created_at).getTime();
  const near=(puByP[s.product_id]||[]).some(x=>Math.abs(x-t)<=300000);
  if(near)paired++;else unpaired.push(s.product_id);
}
console.log('sold_out',so.length,'paired with price_up within 5min',paired,'unpaired',unpaired.join(',')||'none');
