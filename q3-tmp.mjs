import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './scripts/lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login');
const since = '2026-11-26T09:10:13Z'; // anchor 24h to 18:10 run
let all=[],from=0,total=0;
while(true){const r=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value',{count:'exact'}).gte('created_at',since).order('created_at',{ascending:false}).range(from,from+999);
 if(r.error) throw new Error(r.error.message); all.push(...r.data); total=r.count; if(all.length>=total)break; from+=1000;}
const types={}; for(const c of all) types[c.change_type]=(types[c.change_type]||0)+1;
console.log(JSON.stringify({since,total,types}));
// sold_out detail
const so = all.filter(c=>c.change_type==='sold_out');
console.log('sold_out count', so.length);
import { writeFileSync } from 'node:fs';
writeFileSync('/tmp/win.json', JSON.stringify({since,total,all}));
// 10% up
const pct = [];
for (const c of all) {
  if (c.change_type!=='price_up') continue;
  const a = c.old_value?.source, b = c.new_value?.source;
  if (!a||!b) continue;
  const p = (b-a)/a*100;
  if (p >= 9.5) pct.push({ id:c.product_id, opt:c.new_value.option, a, b, p:+p.toFixed(2), at:c.created_at });
}
pct.sort((x,y)=>y.p-x.p);
const byProd = {}; for (const r of pct) (byProd[r.id] ||= []).push(r);
console.log('>=9.5% rows', pct.length, 'products', Object.keys(byProd).length);
console.log(JSON.stringify(byProd));
// half-up verify
let bad=0; for (const c of all){ if(c.change_type!=='price_up')continue; const s=c.new_value?.source, w=c.new_value?.wholesale; if(!s||!w)continue; if (Math.round(s*1.25)!==w) bad++; }
console.log('halfup violations', bad);
