import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './scripts/lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login');

// history for new 10% products
for (const id of [3146,3162,3159,3160,3161,3147,3104,3123,3129,3156]) {
  const r = await db.from('sd_product_changes').select('change_type,created_at').eq('product_id',id).order('created_at');
  console.log(id, 'history', r.data.length, r.data[0]?.created_at, '→', r.data[r.data.length-1]?.created_at);
}
// 【販売終了】 totals
let ended=[], from=0;
while(true){const r=await db.from('products_admin').select('id,status,stock,name').like('name','%【販売終了】%').range(from,from+999);
 if(r.error)throw new Error(r.error.message); ended.push(...r.data); if(r.data.length<1000)break; from+=1000;}
console.log(JSON.stringify({endedTotal:ended.length, endedActive:ended.filter(p=>p.status==='active').length, endedStock50:ended.filter(p=>p.stock===50).length}));
// coverage
const cov = await db.from('products_admin').select('sd_last_checked_at',{count:'exact',head:true}).not('sd_product_id','is',null).not('sd_last_checked_at','is',null);
const all = await db.from('products_admin').select('id',{count:'exact',head:true});
const sd = await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null);
const nullsd = await db.from('products_admin').select('id',{count:'exact',head:true}).is('sd_product_id',null);
const inactive = await db.from('products_admin').select('id',{count:'exact',head:true}).eq('status','inactive');
const stock0 = await db.from('products_admin').select('id',{count:'exact',head:true}).eq('stock',0);
console.log(JSON.stringify({checkedNonSdNull:cov.count, total:all.count, sdLinked:sd.count, nullSd:nullsd.count, inactive:inactive.count, stock0:stock0.count}));
