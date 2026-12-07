import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
async function all(since, until){
  const rows=[]; let from=0;
  while(true){
    const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at')
      .gte('created_at',since).lt('created_at',until).order('id',{ascending:true}).range(from,from+999);
    if(error) throw new Error(error.message); rows.push(...data); if(data.length<1000)break; from+=1000;
  }
  return rows;
}
const R0='2026-11-28T17:03:23.985Z', R1='2026-11-28T18:16:00.000Z';
const nowStart='2026-11-27T18:16:00.000Z';
const out = await all('2026-11-27T17:03:23.985Z', nowStart);
const inn = await all(R0, R1);
const win = await all(nowStart, R1);
const cnt=(rs)=>{const o={};for(const r of rs)o[r.change_type]=(o[r.change_type]||0)+1;return {total:rs.length,...o};};
console.log('out',JSON.stringify(cnt(out)));
console.log('in',JSON.stringify(cnt(inn)));
console.log('win',JSON.stringify(cnt(win)));
console.log('check 2112-out+in =', 2112-out.length+inn.length);
console.log('out soldout ids', out.filter(r=>r.change_type!=='price_up').map(r=>r.product_id));
console.log('out price_up first/last', out[0]?.created_at, out[out.length-1]?.created_at);
// 10% aging
const { data: ten } = await db.from('sd_product_changes').select('product_id,created_at,old_value,new_value').eq('change_type','price_up')
  .in('product_id',[3504,3505,3538,3721,3722,3735,3743,3850,3851,4148]).gte('created_at','2026-11-27T16:00:00Z').lt('created_at',R1).order('created_at');
for(const r of ten){ const m=r.new_value.source/r.old_value.source; if((m-1)*100>=10) console.log('TEN',r.product_id,r.created_at.slice(5,19),((m-1)*100).toFixed(2)); }
process.exit(0);
