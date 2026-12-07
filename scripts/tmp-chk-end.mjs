import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
let all=[],from=0;
while(true){
  const {data}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options,sd_product_id').like('name','%【販売終了】%').order('id').range(from,from+499);
  all=all.concat(data); if(data.length<500) break; from+=500;
}
const opt=p=>Array.isArray(p.set_options)?p.set_options.length:0;
const since='2026-11-25T04:00:00Z';
const checked=all.filter(p=>p.sd_last_checked_at&&p.sd_last_checked_at>since);
const stillActive=checked.filter(p=>p.status==='active');
const singleOpt=stillActive.filter(p=>opt(p)===1);
console.log('checked since 11-25 13:00:',checked.length,'still active:',stillActive.length,'of which single-option:',singleOpt.length);
singleOpt.forEach(p=>console.log('  SINGLE-OPT ACTIVE',p.id,'stock',p.stock,'chk',p.sd_last_checked_at,p.name.slice(0,34)));
console.log('multi-opt active:',stillActive.filter(p=>opt(p)!==1).length);
// never-checked active by option count
const never=all.filter(p=>p.status==='active'&&!p.sd_last_checked_at);
console.log('never-checked active:',never.length,'single-opt:',never.filter(p=>opt(p)===1).length,'multi:',never.filter(p=>opt(p)!==1).length);
// 2396 / 2200
const {data:s}=await db.from('products_admin').select('id,name,jan,sd_product_id,status,stock,set_options,sd_last_checked_at').in('id',[2200,2396]).order('id');
s.forEach(x=>console.log('SERIES',x.id,'| jan',x.jan,'| sd',x.sd_product_id,'| stock',x.stock,'| opts',opt(x),'| chk',x.sd_last_checked_at,'|',x.name));
