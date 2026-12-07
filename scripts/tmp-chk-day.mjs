import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const lines=fs.readFileSync('scripts/.sd-monitor.log','utf8').split('\n');
let runs=[],cur=null;
lines.forEach((l,i)=>{
  const m=l.match(/🚀 (\S+) 슈퍼딜리버리 상품 모니터링 시작/);
  if(m){cur={start:m[1],line:i+1,ids:new Set(),up:0,so:0,warn:[],summary:null,err:null};runs.push(cur);return;}
  if(!cur)return;
  const idm=l.match(/\[(\d+)\]/);
  if(l.includes('🔺')){cur.up++; if(idm)cur.ids.add(+idm[1]);}
  if(l.includes('⛔')){cur.so++; if(idm)cur.ids.add(+idm[1]);}
  if(l.includes('⚠')){cur.warn.push(l.replace(/^⚠ /,'')); if(idm)cur.ids.add(+idm[1]);}
  if(l.includes('❌')) cur.err=l.slice(0,60);
  const s=l.match(/📊 변동 체크 완료: (.+)/);
  if(s){cur.summary=s[1];cur.endLine=i+1;}
});
const today=runs.filter(r=>r.start.startsWith('2026-11-26'));
console.log('runs today',today.length);
const out=[];
for(const r of today){
  const ids=[...r.ids].sort((a,b)=>a-b);
  const lo=ids[0], hi=ids[ids.length-1];
  const t=new Date(r.start); const s=new Date(t.getTime()-60000).toISOString(); const e=new Date(t.getTime()+30*60000).toISOString();
  const {data:rows}=await db.from('sd_product_changes').select('product_id,change_type').gte('created_at',s).lt('created_at',e);
  const c={}; rows.forEach(x=>c[x.change_type]=(c[x.change_type]||0)+1);
  const dbUp=c.price_up||0, dbSo=c.sold_out||0;
  const noSets=r.warn.filter(w=>w.includes('no_sets'));
  const partial=r.warn.filter(w=>w.includes('일부 옵션'));
  out.push({start:r.start.slice(11,16), band:`${lo}-${hi}`, n:ids.length, log:[r.up,r.so,r.warn.length,r.summary?.match(/오류 (\d+)/)?.[1]], db:[dbUp,dbSo,dbUp+dbSo], diff: (r.up+ (dbSo)) - (dbUp+dbSo), err:r.err?1:0, missing:r.summary?.match(/변동 상품 (\d+)/)?.[1]});
}
out.forEach(o=>console.log(JSON.stringify(o)));
