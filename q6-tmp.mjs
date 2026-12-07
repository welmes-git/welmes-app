import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './scripts/lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login');
// 3156 + 3159-3161 + 3147 exact pct
for (const id of [3156,3159,3160,3161,3147,3146,3162,3142,3143]) {
  const r = await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at').eq('id',id);
  const p=r.data[0];
  console.log(id, JSON.stringify({name:p.name.slice(0,45), status:p.status, stock:p.stock, opts:p.set_options.map(o=>o.id+'/'+o.unitsPerSet+'/'+o.sourcePrice), checked:p.sd_last_checked_at}));
}
// outflow exact: rows 11-26 07:10:13Z .. 09:10:13Z
const out = await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at','2026-11-26T07:10:13Z').lt('created_at','2026-11-26T09:10:13Z');
console.log('outflow 2h', out.count);
// next band 3217-3260
const nb = await db.from('products_admin').select('id,set_options,sd_last_checked_at').gte('id',3217).lte('id',3260).order('id');
console.log('next band rows', nb.data.length, 'nullChecked', nb.data.filter(p=>!p.sd_last_checked_at).length, 'optSumFirst40', nb.data.slice(0,40).reduce((a,p)=>a+p.set_options.length,0));
const ids = nb.data.map(p=>p.id); const missing=[]; for(let i=3217;i<=3256;i++) if(!ids.includes(i)) missing.push(i);
console.log('missing in 3217-3256', JSON.stringify(missing), 'count', nb.data.filter(p=>p.id<=3256).length);
// ids 3217-3256 nullChecked
console.log('3217-3256 nullChecked', nb.data.filter(p=>p.id<=3256 && !p.sd_last_checked_at).length);
