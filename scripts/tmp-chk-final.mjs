import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const since='2026-11-25T15:49:17Z';
// log aggregation in window
const lines=fs.readFileSync('scripts/.sd-monitor.log','utf8').split('\n');
let cur=null;const runs=[];
lines.forEach(l=>{
  const m=l.match(/🚀 (\S+) 슈퍼딜리버리/);
  if(m){cur={start:m[1],up:0,so:0,ok:false};runs.push(cur);return;}
  if(!cur)return;
  if(l.includes('🔺'))cur.up++;
  if(l.includes('⛔'))cur.so++;
  if(l.includes('📊 변동 체크 완료'))cur.ok=true;
});
const win=runs.filter(r=>r.start>=since);
console.log('runs in window',win.length,'up',win.reduce((a,r)=>a+r.up,0),'sold',win.reduce((a,r)=>a+r.so,0),'sum',win.reduce((a,r)=>a+r.up+r.so,0));
// coverage
const {count:nn}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null);
const {count:nul}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).is('sd_last_checked_at',null);
console.log('sd-linked',nn,'never checked',nul,'coverage',(((nn-nul)/nn)*100).toFixed(2)+'%');
// 販売終了 active never checked
const {data:endAll}=await db.from('products_admin').select('id,status,sd_last_checked_at').like('name','%【販売終了】%');
const endActive=endAll.filter(x=>x.status==='active');
console.log('販売終了 total',endAll.length,'active',endActive.length,'inactive',endAll.length-endActive.length,'active never-checked',endActive.filter(x=>!x.sd_last_checked_at).length);
// queue position of never-checked 販売終了 (approximate rank by order)
const {data:q}=await db.from('products_admin').select('id,sd_last_checked_at').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(4000);
const neverSet=new Set(endActive.filter(x=>!x.sd_last_checked_at).map(x=>x.id));
let first=null,last=null,cnt=0;
q.forEach((row,i)=>{ if(neverSet.has(row.id)){cnt++; if(first===null)first=i+1; last=i+1;} });
console.log('never-checked 販売終了 in first 4000 queue rows:',cnt,'rank range',first,'-',last);
