import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
for (const [lo, hi] of [[4383,4422],[4423,4462],[4463,4502],[4503,4542]]) {
  const { data } = await db.from('products_admin').select('id').gte('id', lo).lte('id', hi);
  console.log(`${lo}-${hi}: rows ${data?.length}`);
}
const runs = [['02:10','2026-11-28T17:10:00Z','2026-11-28T18:10:00Z'],['03:10','2026-11-28T18:10:00Z','2026-11-28T19:10:00Z'],['04:10','2026-11-28T19:10:00Z','2026-11-28T20:10:00Z'],['05:10','2026-11-28T20:10:00Z','2026-11-28T21:10:00Z']];
for (const [l,f,t] of runs) {
  const { data } = await db.from('sd_product_changes').select('old_value,new_value,change_type').gte('created_at',f).lt('created_at',t).eq('change_type','price_up');
  const ws = data.map(r => r.new_value.wholesale / r.old_value.wholesale);
  const ss = data.map(r => r.new_value.source / r.old_value.source);
  const fmt = v => (v*100-100).toFixed(3);
  console.log(`${l}: up ${data.length} | src ${fmt(Math.min(...ss))}%~${fmt(Math.max(...ss))}% | whole ${fmt(Math.min(...ws))}%~${fmt(Math.max(...ws))}% | src>=1.10 ${ss.filter(v=>v>=1.10).length} | whole>=1.06 ${ws.filter(v=>v>=1.06).length}`);
}
