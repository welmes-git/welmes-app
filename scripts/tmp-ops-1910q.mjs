import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const {count:before}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null)
  .or('sd_last_checked_at.is.null,sd_last_checked_at.lt.2026-10-19T01:10:11.407Z');
console.log('products ranked before 3227 =',before,'-> 3227 rank',before+1);
console.log('hours to reach 3227 at 40/h:',((before+1)/40).toFixed(1));
// verify band gap logic: selected ids in 19:10
const {data:q}=await db.from('products_admin').select('id').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(41);
console.log('next 41 selected:',q.map(x=>x.id).join(','));
