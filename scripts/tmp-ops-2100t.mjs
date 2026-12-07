import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const {data:all}=await db.from('products_admin').select('id,name,status,stock,sd_product_id').like('name','%【販売終了】%').eq('status','active').order('id');
console.log('active 販売終了:',all.length);
const norm=s=>s.replace('【販売終了】','').replace(/【[^】]*】/g,'').replace(/[\s　]/g,'')
  .replace(/詰替用|詰替え|つめかえ用|つめかえ|詰め替え/g,'詰替')
  .replace(/ポンプ付|ポンプ/g,'ポンプ').toLowerCase();
const {data:live}=await db.from('products_admin').select('id,name,status,stock,sd_product_id').eq('status','active').not('name','like','%【販売終了】%');
const liveByNorm={};
live.forEach(x=>{(liveByNorm[norm(x.name)]??=[]).push(x);});
let withTwin=[],noTwin=[];
for(const e of all){
  const k=norm(e.name);
  const tw=(liveByNorm[k]||[]).filter(t=>t.sd_product_id!==e.sd_product_id);
  (tw.length?withTwin:noTwin).push({e,tw});
}
console.log('ENDED with live twin (same normalized name, different SD id):',withTwin.length);
withTwin.forEach(({e,tw})=>console.log('  ',e.id,'sd='+e.sd_product_id,'->',tw.map(t=>t.id+'/sd'+t.sd_product_id+'/st'+t.stock).join(','),'|',e.name.slice(0,44)));
console.log('ENDED without live twin:',noTwin.length);
console.log('  ids:',noTwin.map(x=>x.e.id).join(','));
