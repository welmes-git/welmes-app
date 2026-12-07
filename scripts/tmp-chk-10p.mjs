import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const {data:rows}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at','2026-11-26T15:05:00Z').lt('created_at','2026-11-26T15:40:00Z');
const hi=rows.filter(r=>r.change_type==='price_up'&&r.new_value.source/r.old_value.source>=1.10);
const ids=[...new Set(hi.map(r=>r.product_id))];
const {data:p}=await db.from('products_admin').select('id,name,status,stock').in('id',ids).order('id');
p.forEach(x=>{
  const rs=hi.filter(r=>r.product_id===x.id);
  console.log(x.id,'|',x.status,'s'+x.stock,'|',rs.map(r=>r.new_value.option+' '+r.old_value.source+'->'+r.new_value.source+' ('+((r.new_value.source/r.old_value.source-1)*100).toFixed(2)+'%)').join(' / '),'|',x.name.slice(0,34));
});
console.log('--- soldout at 00:10');
const so=rows.filter(r=>r.change_type==='sold_out').map(r=>r.product_id);
const {data:s}=await db.from('products_admin').select('id,name,status,stock').in('id',so);
s.forEach(x=>console.log(x.id,x.status,x.stock,x.name.slice(0,36)));
