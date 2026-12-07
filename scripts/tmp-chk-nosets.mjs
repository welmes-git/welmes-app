import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const lines=fs.readFileSync('scripts/.sd-monitor.log','utf8').split('\n');
let cur=null; const byRun=[];
lines.forEach((l,i)=>{
  const m=l.match(/🚀 (\S+) 슈퍼딜리버리/);
  if(m){cur={start:m[1],no_sets:[],partial:[]};byRun.push(cur);return;}
  if(!cur)return;
  const w=l.match(/⚠ \[(\d+)\] (.*)/);
  if(w){ if(l.includes('no_sets')) cur.no_sets.push(+w[1]); else if(l.includes('일부 옵션')) cur.partial.push(+w[1]); }
});
const cutoff=new Date(Date.now()-86400000).toISOString();
const recent=byRun.filter(r=>r.start>=cutoff);
const ns=[...new Set(recent.flatMap(r=>r.no_sets))].sort((a,b)=>a-b);
console.log('runs in 24h',recent.length,'no_sets distinct products',ns.length);
const {data:prods}=await db.from('products_admin').select('id,name,status,stock,sd_product_id,set_options,sd_last_checked_at').in('id',ns).order('id');
const marked=prods.filter(p=>p.name.includes('【販売終了】'));
const unmarked=prods.filter(p=>!p.name.includes('【販売終了】'));
const optSum=p=>Array.isArray(p.set_options)?p.set_options.length:0;
console.log('marked',marked.length,'opts',marked.reduce((a,p)=>a+optSum(p),0));
console.log('unmarked',unmarked.length,'opts',unmarked.reduce((a,p)=>a+optSum(p),0));
console.log('total opts',prods.reduce((a,p)=>a+optSum(p),0));
console.log('marked ids',marked.map(p=>p.id).join(','));
console.log('unmarked ids',unmarked.map(p=>p.id).join(','));
unmarked.forEach(p=>console.log('  U',p.id,p.status,'stock',p.stock,'opts',optSum(p),p.name.slice(0,40)));
// duplicates by name
const nameCount={};
prods.forEach(p=>{const k=p.name.replace('【販売終了】','').trim(); (nameCount[k]=nameCount[k]||[]).push(p.id);});
const dupes=Object.entries(nameCount).filter(([k,v])=>v.length>1);
console.log('dupe name groups within no_sets:',JSON.stringify(dupes));
