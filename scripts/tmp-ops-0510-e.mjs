import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const { data: ch } = await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at')
  .gte('created_at', '2026-11-28T19:10:00Z').lt('created_at', '2026-11-28T21:10:00Z').eq('change_type', 'price_up');
const rows = (ch || []).map(r => ({
  id: r.product_id, opt: r.new_value?.option,
  so: r.old_value?.source, sn: r.new_value?.source,
  wo: r.old_value?.wholesale, wn: r.new_value?.wholesale,
  at: r.created_at.slice(11, 19),
}));
const wr = r => (r.wo && r.wn) ? r.wn / r.wo : null;
const sr = r => (r.so && r.sn) ? r.sn / r.so : null;
console.log('--- rows with wholesale ratio >= 1.06 ---');
rows.filter(r => wr(r) >= 1.06).forEach(r => console.log(`${r.id} ${r.opt} src ${r.so}->${r.sn} (${(sr(r)*100-100).toFixed(3)}%) whole ${r.wo}->${r.wn} (${(wr(r)*100-100).toFixed(3)}%) at ${r.at}`));
console.log('--- min source ratio ---');
const ms = [...rows].sort((x, y) => sr(x) - sr(y))[0];
console.log(`${ms.id} ${ms.opt} src ${ms.so}->${ms.sn} = ${sr(ms).toFixed(6)} whole ${ms.wo}->${ms.wn} = ${wr(ms).toFixed(6)}`);
const ws = [...rows].sort((x, y) => wr(x) - wr(y))[0];
console.log('min wholesale ratio', `${ws.id} ${ws.opt} ${ws.wo}->${ws.wn} = ${wr(ws).toFixed(6)} src ${ws.so}->${ws.sn} = ${sr(ws).toFixed(6)}`);
const srcMin = Math.min(...rows.map(sr)), srcMax = Math.max(...rows.map(sr));
console.log(`source ratio range ${srcMin.toFixed(6)} .. ${srcMax.toFixed(6)} | below 1/0.95: ${rows.filter(r => sr(r) < 1/0.95).length}`);
console.log(`wholesale ratio below 1/0.95: ${rows.filter(r => wr(r) < 1/0.95).length} of ${rows.length}`);
console.log('--- 4478 notification detail ---');
const { data: n } = await db.from('notifications').select('id,type,payload,created_at').eq('type', 'product_price_change').gte('created_at', '2026-11-28T19:10:00Z').lt('created_at', '2026-11-28T20:10:00Z');
console.log('rows', n?.length, 'distinct products', new Set((n || []).map(x => x.payload?.productId)).size);
