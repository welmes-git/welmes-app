import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const q=async(f)=>{const r=await f;return r.count;};
const S='2026-11-26T12:12:09.492Z', OLD='2026-11-26T07:10:13Z', T='2026-11-27T07:13:25Z';
const newWin=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',S));
const oldWin=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',OLD));
const evicted=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',OLD).lt('created_at',S));
const afterPrev=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gt('created_at',T));
const after1212=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gt('created_at','2026-11-27T12:12:09.492Z'));
console.log('newWin',newWin,'oldWin',oldWin,'evicted',evicted,'afterPrev',afterPrev,'after1212',after1212);
console.log('recon oldWin-evicted+added =',oldWin-evicted,'+',newWin-(oldWin-evicted),'=',newWin);
console.log('--supply 2275 + rowsAfter1212',2275,'+',after1212,'=',2275+after1212);
// sold_out breakdown 販売終了
let all=[],f=0;
while(true){const {data}=await db.from('sd_product_changes').select('product_id,change_type,created_at').gte('created_at',S).order('id').range(f,f+999);all=all.concat(data);if(data.length<1000)break;f+=1000;}
const so=[...new Set(all.filter(x=>x.change_type==='sold_out').map(x=>x.product_id))];
const {data:sp}=await db.from('products_admin').select('id,name,status,stock').in('id',so);
const hy=sp.filter(x=>x.name.includes('【販売終了】'));
console.log('sold_out products',so.length,'rows',all.filter(x=>x.change_type==='sold_out').length);
console.log('  販売終了 marked',hy.length,hy.map(x=>x.id).join(','));
console.log('  real stockout',so.length-hy.length);
