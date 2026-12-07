import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const lines=fs.readFileSync('scripts/.sd-monitor.log','utf8').split('\n');
let cur=null;const runs=[];
lines.forEach(l=>{
  const m=l.match(/🚀 (\S+) 슈퍼딜리버리/);
  if(m){cur={start:m[1],ns:[],pa:[]};runs.push(cur);return;}
  if(!cur)return;
  const w=l.match(/⚠ \[(\d+)\] (.*)/);
  if(w){if(l.includes('no_sets'))cur.ns.push(+w[1]);else if(l.includes('일부 옵션'))cur.pa.push(+w[1]);}
});
const day=runs.filter(r=>r.start>='2026-11-26T00:00:00Z'&&r.start<'2026-11-27T00:00:00Z');
const ns=[...new Set(day.flatMap(r=>r.ns))].sort((a,b)=>a-b);
console.log('runs on 11-26 UTC-day',day.length,'no_sets events',day.reduce((a,r)=>a+r.ns.length,0),'distinct',ns.length);
const {data:p}=await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at').in('id',ns).order('id');
const opt=x=>Array.isArray(x.set_options)?x.set_options.length:0;
const marked=p.filter(x=>x.name.includes('【販売終了】'));
console.log('marked',marked.length,'opts',marked.reduce((a,x)=>a+opt(x),0),'| unmarked',p.length-marked.length,'opts',p.filter(x=>!x.name.includes('【販売終了】')).reduce((a,x)=>a+opt(x),0));
console.log('all active?',p.every(x=>x.status==='active'),'stock50?',p.filter(x=>x.stock===50).length,'/',p.length);
console.log('marked ids',marked.map(x=>x.id).join(','));
console.log('unmarked ids',p.filter(x=>!x.name.includes('【販売終了】')).map(x=>x.id).join(','));
console.log('partial-option events',day.reduce((a,r)=>a+r.pa.length,0),'distinct',new Set(day.flatMap(r=>r.pa)).size);
// no_sets with option total
console.log('total no_sets option-deficit',p.reduce((a,x)=>a+opt(x),0));
