import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const {data:all}=await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at').like('name','%牛乳石鹸共進社%').order('id');
const norm=s=>s.replace('【販売終了】','').replace('【牛乳石鹸共進社】','').replace(/[\s　]/g,'').replace(/詰替用|詰替え/g,'詰替');
const byN={};
all.forEach(x=>{(byN[norm(x.name)]??=[]).push(x);});
console.log('=== 牛乳石鹸共進社: normalized-name groups with >1 id ===');
let pairs=0;
for(const [k,v] of Object.entries(byN)){
  if(v.length<2)continue;
  const ended=v.filter(x=>x.name.includes('【販売終了】'));
  const live=v.filter(x=>!x.name.includes('【販売終了】'));
  if(ended.length&&live.length){pairs++;
    console.log(' PAIR:',k.slice(0,42));
    v.forEach(x=>console.log('    ',x.id,x.name.includes('【販売終了】')?'ENDED ':'LIVE  ',x.status,'st='+x.stock,'sd='+x.sd_product_id));
  } else if(live.length>1){
    console.log(' DUP-ACTIVE:',k.slice(0,42));
    v.forEach(x=>console.log('    ',x.id,x.status,'st='+x.stock,'sd='+x.sd_product_id,'opts'));
  }
}
console.log('ended/live pairs =',pairs);
