import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const s='2026-11-27T13:10:04Z',e='2026-11-27T13:16:00Z';
let all=[],f=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at',s).lte('created_at',e).order('id').range(f,f+999);all=all.concat(data);if(data.length<1000)break;f+=1000;}
const pu=all.filter(x=>x.change_type==='price_up'), so=all.filter(x=>x.change_type==='sold_out');
console.log('22:10JST DB price_up',pu.length,'sold_out',so.length);
const {data:band}=await db.from('products_admin').select('id,set_options').gte('id',3339).lte('id',3378);
const bandOpt=band.reduce((a,x)=>a+(x.set_options||[]).length,0);
const puP=[...new Set(pu.map(x=>x.product_id))];
const {data:pp}=await db.from('products_admin').select('id,set_options').in('id',puP);
console.log('band products',band.length,'bandOptSum',bandOpt,'puProducts',puP.length,'puOptSum',pp.reduce((a,x)=>a+(x.set_options||[]).length,0));
const {data:errp}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options').in('id',[3353,3363,3367]);
errp.forEach(x=>console.log('ERR',x.id,x.status,'st='+x.stock,'opts='+x.set_options.length,'chk='+x.sd_last_checked_at.slice(0,16),'|',x.name.slice(0,50)));
console.log('err optsum',errp.reduce((a,x)=>a+x.set_options.length,0),'-> bandOpt - errOpt =',bandOpt-errp.reduce((a,x)=>a+x.set_options.length,0));
