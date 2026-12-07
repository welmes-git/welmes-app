import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
async function rows(since, until) {
  const out=[]; let from=0;
  while(true){const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value').gte('created_at',since).lt('created_at',until).eq('change_type','price_up').order('id',{ascending:true}).range(from,from+999);
    if(error)throw new Error(error.message); out.push(...data); if(data.length<1000)break; from+=1000;}
  return out;
}
// histogram in 0.001 buckets
function hist(rs) {
  const b = new Map(); let n = 0;
  for (const r of rs) {
    const m = r.new_value.source / r.old_value.source;
    const k = (Math.floor(m*1000)/1000).toFixed(3);
    b.set(k, (b.get(k)||0)+1); n++;
  }
  const arr = [...b.entries()].sort((x,y)=>y[1]-x[1]);
  const within = arr.filter(([k])=>+k>=1.052 && +k<=1.058).reduce((s,[,c])=>s+c,0);
  return { n, distinct: b.size, top: arr.slice(0,10), share_1052_1058: +(within/n*100).toFixed(2) };
}
const now = await rows('2026-11-26T22:20:00.000Z','2026-11-27T22:20:00.000Z');
const old = await rows('2026-11-26T16:30:00.000Z','2026-11-27T19:25:00.000Z');
// per-round histogram
const r0510 = await rows('2026-11-27T20:10:00.000Z','2026-11-27T20:20:00.000Z');
const r0610 = await rows('2026-11-27T21:10:00.000Z','2026-11-27T21:20:00.000Z');
const r0710 = await rows('2026-11-27T22:10:00.000Z','2026-11-27T22:20:00.000Z');
const early = await rows('2026-11-27T10:10:00.000Z','2026-11-27T10:20:00.000Z');
console.log(JSON.stringify({ now: hist(now), prevReport: hist(old), r0510: hist(r0510), r0610: hist(r0610), r0710: hist(r0710), r1010_prevday: hist(early) }, null, 1));
process.exit(0);
