import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// next band
const {data:q}=await db.from('products_admin').select('id').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(45);
console.log('next 45 selected:',q.map(x=>x.id).join(','));
const ids=q.map(x=>x.id);
const {data:pa}=await db.from('products_admin').select('id,set_options,sd_last_checked_at').in('id',ids.slice(0,40));
console.log('first40 optsum',pa.reduce((a,x)=>a+(x.set_options||[]).length,0));
// how many of first 40 have non-null chk
console.log('first40 with prior chk:',pa.filter(x=>x.sd_last_checked_at).length);
// coverage
const {count:cov}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_last_checked_at','is',null).not('sd_product_id','is',null);
const {count:tot}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null);
const {count:all}=await db.from('products_admin').select('id',{count:'exact',head:true});
console.log('coverage nonNull',cov,'of sd-linked',tot,'=',(cov/tot*100).toFixed(2)+'%','allProducts',all);
// 販売終了 stats
const {data:hy}=await db.from('products_admin').select('id,status,updated_at').like('name','%【販売終了】%');
const act=hy.filter(x=>x.status==='active');
console.log('販売終了 total',hy.length,'active',act.length);
const todayInact=hy.filter(x=>x.status==='inactive'&&x.updated_at>='2026-11-27T00:00:00Z');
console.log('販売終了 inactive updated today',todayInact.length, todayInact.map(x=>x.id+'@'+x.updated_at.slice(11,16)).join(' '));
// inactive/stock0 totals
const {count:inact}=await db.from('products_admin').select('id',{count:'exact',head:true}).eq('status','inactive');
const {count:s0}=await db.from('products_admin').select('id',{count:'exact',head:true}).eq('stock',0);
console.log('inactive',inact,'stock0',s0);
