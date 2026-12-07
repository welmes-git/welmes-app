import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
let rows=[],f=0;
while(true){const {data}=await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at').order('id').range(f,f+999);rows=rows.concat(data);if(data.length<1000)break;f+=1000;}
console.log('products fetched',rows.length);
const ended=rows.filter(x=>x.name.includes('【販売終了】'));
const actEnded=ended.filter(x=>x.status==='active');
const norm=s=>s.replace(/【[^】]*】/g,'').replace(/[\s　]/g,'')
  .replace(/詰替用|詰替え|つめかえ用|つめかえ|詰め替え/g,'詰替').replace(/ポンプ付|ポンプ/g,'ポンプ').toLowerCase();
const liveByNorm={};
rows.filter(x=>!x.name.includes('【販売終了】')&&x.status==='active').forEach(x=>{(liveByNorm[norm(x.name)]??=[]).push(x);});
let withTwin=[],noTwin=[];
for(const e of actEnded){
  const tw=(liveByNorm[norm(e.name)]||[]).filter(t=>t.sd_product_id!==e.sd_product_id);
  (tw.length?withTwin:noTwin).push({e,tw});
}
console.log('ended total',ended.length,'active',actEnded.length);
console.log('WITH live twin:',withTwin.length);
withTwin.forEach(({e,tw})=>console.log('  END',e.id,'sd='+e.sd_product_id,'-> LIVE',tw.map(t=>t.id+'/sd'+t.sd_product_id+'/st'+t.stock).join(','),'|',e.name.replace('【販売終了】','').slice(0,40)));
console.log('WITHOUT live twin:',noTwin.length);
console.log(noTwin.map(x=>x.e.id).join(','));
