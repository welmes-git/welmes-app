import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);

const optN = so => Array.isArray(so) ? so.length : 0;
// 02:10 JST band 4383-4422
const { data: b1 } = await db.from('products_admin').select('id,status,stock,set_options,name').gte('id', 4383).lte('id', 4422).order('id');
const { data: ch1 } = await db.from('sd_product_changes').select('product_id,change_type').gte('created_at', '2026-11-28T17:10:00Z').lt('created_at', '2026-11-28T18:10:00Z');
const s1 = new Set((ch1 || []).filter(r => r.change_type === 'price_up').map(r => r.product_id));
const band1 = (b1 || []).reduce((s, p) => s + optN(p.set_options), 0);
const succ1 = [...s1].reduce((s, id) => { const p = (b1 || []).find(x => x.id === id); return s + optN(p?.set_options); }, 0);
console.log(`02:10 band 4383-4422 n=${b1?.length} bandOpt=${band1} success=${s1.size} succOpt=${succ1} upRows=${(ch1||[]).filter(r=>r.change_type==='price_up').length} so=${(ch1||[]).filter(r=>r.change_type==='sold_out').length}`);
console.log('  no-price_up:', (b1||[]).filter(p => !s1.has(p.id)).map(p => `${p.id}(opt${optN(p.set_options)})`).join(' ') || 'none');

// 4478 rows + notification
const { data: r4478 } = await db.from('sd_product_changes').select('product_id,change_type,created_at').eq('product_id', 4478).gte('created_at', '2026-11-28T19:00:00Z');
console.log('4478 rows', JSON.stringify(r4478));
const { data: n4478 } = await db.from('notifications').select('id,type,created_at').eq('type', 'product_price_change').gte('created_at', '2026-11-28T19:00:00Z').lt('created_at', '2026-11-28T20:10:00Z');
const ids = new Set((n4478 || []).map(n => n.id));
console.log(`notifications 04:10 window: ${(n4478||[]).length} rows; 4478 present? ${(n4478||[]).some(n => JSON.stringify(n).includes('4478'))}`);

// counts by denominator
const { count: sdLinked } = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_product_id', 'is', null);
const { count: checkedLinked } = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_last_checked_at', 'is', null).not('sd_product_id', 'is', null);
const { count: total } = await db.from('products_admin').select('id', { count: 'exact', head: true });
console.log(`products total=${total} sd_linked=${sdLinked} checked&linked=${checkedLinked} coverage=${(checkedLinked/sdLinked*100).toFixed(2)}%`);

// notifications count per run window (delivery volume)
for (const [label, f, t] of [['02:10','2026-11-28T17:10:00Z','2026-11-28T18:10:00Z'],['03:10','2026-11-28T18:10:00Z','2026-11-28T19:10:00Z'],['04:10','2026-11-28T19:10:00Z','2026-11-28T20:10:00Z'],['05:10','2026-11-28T20:10:00Z','2026-11-28T21:10:00Z']]) {
  const { count } = await db.from('notifications').select('id', { count: 'exact', head: true }).gte('created_at', f).lt('created_at', t);
  console.log(`notifications ${label}: ${count}`);
}
