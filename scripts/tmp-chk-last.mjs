import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const since='2026-11-25T15:49:17Z';
const lines=fs.readFileSync('scripts/.sd-monitor.log','utf8').split('\n');
let cur=null;const runs=[];
lines.forEach(l=>{
  const m=l.match(/🚀 (\S+) 슈퍼딜리버리/);
  if(m){cur={start:m[1],ns:[],pa:[],so:0,up:0};runs.push(cur);return;}
  if(!cur)return;
  const w=l.match(/⚠ \[(\d+)\] (.*)/);
  if(w){if(l.includes('no_sets'))cur.ns.push(+w[1]);else if(l.includes('일부 옵션'))cur.pa.push(+w[1]);}
  if(l.includes('🔺'))cur.up++;
  if(l.includes('⛔'))cur.so++;
});
const win=runs.filter(r=>r.start>=since);
const ns=[...new Set(win.flatMap(r=>r.ns))].sort((a,b)=>a-b);
const pa=[...new Set(win.flatMap(r=>r.pa))].sort((a,b)=>a-b);
console.log('window runs',win.length,'no_sets distinct',ns.length,'partial distinct',pa.length);
const {data:p}=await db.from('products_admin').select('id,name,status,stock,set_options').in('id',ns).order('id');
const opt=x=>Array.isArray(x.set_options)?x.set_options.length:0;
const marked=p.filter(x=>x.name.includes('【販売終了】'));
console.log('no_sets: marked',marked.length,'opts',marked.reduce((a,x)=>a+opt(x),0),'| unmarked',p.length-marked.length,'opts',p.filter(x=>!x.name.includes('【販売終了】')).reduce((a,x)=>a+opt(x),0),'| total opts',p.reduce((a,x)=>a+opt(x),0));
console.log('marked ids',marked.map(x=>x.id).join(','),'| unmarked ids',p.filter(x=>!x.name.includes('【販売終了】')).map(x=>x.id).join(','));
// max sold_out per run over whole log
const sorted=[...runs].sort((a,b)=>b.so-a.so).slice(0,5);
console.log('top sold_out runs',sorted.map(r=>r.start.slice(5,16)+':'+r.so).join(' '));
console.log('partial ids',pa.join(','));
