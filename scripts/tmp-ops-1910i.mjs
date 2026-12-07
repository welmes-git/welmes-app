import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
async function cnt(a,b){let q=db.from('sd_product_changes').select('id',{count:'exact',head:true});if(a)q=q.gte('created_at',a);if(b)q=q.lt('created_at',b);const {count}=await q;return count;}
const OLD='2026-11-26T07:02:31.000Z', NEW='2026-11-26T10:31:45.250Z', NOW='2026-11-27T10:31:45.250Z', OLDEND='2026-11-27T07:02:31.000Z';
const out=await cnt(OLD,NEW), inn=await cnt(OLDEND,NOW), oldtot=await cnt(OLD,OLDEND), newtot=await cnt(NEW,NOW);
console.log('old window total',oldtot,'new window total',newtot);
console.log('outflow',out,'inflow',inn,'check',oldtot-out+inn,'==',newtot);
// per-run counts today
for(const [h,a,b] of [['17:10','2026-11-27T08:09:00Z','2026-11-27T08:20:00Z'],['18:10','2026-11-27T09:09:00Z','2026-11-27T09:20:00Z'],['19:10','2026-11-27T10:09:00Z','2026-11-27T10:20:00Z']]){
  console.log(h, await cnt(a,b));
}
