import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// エピラット line
const {data:e}=await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at').like('name','%エピラット%').order('id');
console.log('=== エピラット', e.length);
e.forEach(x=>console.log(' ',x.id,x.status,'st='+x.stock,'chk='+(x.sd_last_checked_at||'NULL').slice(0,16),'|',x.name.replace(/【[^】]*】/g,'')));
// sold_out products in window with status
const S='2026-11-26T12:12:09.492Z';
let all=[],f=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at',S).order('id').range(f,f+999);all=all.concat(data);if(data.length<1000)break;f+=1000;}
const so=all.filter(x=>x.change_type==='sold_out');
const ids=[...new Set(so.map(x=>x.product_id))];
const {data:p}=await db.from('products_admin').select('id,name,status,stock').in('id',ids);
const pm=new Map(p.map(v=>[v.id,v]));
const ended=p.filter(x=>x.name.includes('【販売終了】')).map(x=>x.id);
const real=p.filter(x=>!x.name.includes('【販売終了】')).map(x=>x.id);
console.log('sold_out products',ids.length,'ended',ended.length,'real',real.length);
console.log('real ids:',real.join(','));
// new sold_out after 07:13:25Z
const nw=so.filter(x=>x.created_at>'2026-11-27T07:13:25Z');
console.log('new sold_out after 16:13JST:',nw.length, nw.map(x=>x.product_id+'@'+x.created_at.slice(11,16)+(pm.get(x.product_id)?.name.includes('【販売終了】')?'(ENDED)':'(REAL)')).join(' '));
// left window
const left=so.filter(x=>x.created_at<'2026-11-26T17:11:00Z');
console.log('sold_out in first hour of window (about to evict):',left.length, left.map(x=>x.product_id).join(','));
