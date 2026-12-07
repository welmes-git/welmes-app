import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);

async function cnt(from, to) {
  const { count, error } = await db.from('sd_product_changes').select('id', { count: 'exact', head: true })
    .gte('created_at', from).lt('created_at', to);
  if (error) throw new Error(error.message);
  return count;
}
async function typeCnt(from, to, t) {
  const { count } = await db.from('sd_product_changes').select('id', { count: 'exact', head: true })
    .gte('created_at', from).lt('created_at', to).eq('change_type', t);
  return count;
}
const ranges = [
  ['OUT 11-28 02:03~05:04 JST', '2026-11-27T17:03:23.985Z', '2026-11-27T20:04:51.470Z'],
  ['IN  11-29 02:03~05:04 JST', '2026-11-28T17:03:23.985Z', '2026-11-28T20:04:51.470Z'],
];
for (const [label, f, t] of ranges) {
  const c = await cnt(f, t);
  console.log(`${label}: total ${c} = up ${await typeCnt(f, t, 'price_up')} + so ${await typeCnt(f, t, 'sold_out')}`);
}
// 3628 detail
const { data: p } = await db.from('products_admin').select('id,name,status,stock,set_options').eq('id', 3628).single();
console.log('3628', p?.status, p?.stock, JSON.stringify(p?.set_options));
const { data: r } = await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').eq('product_id', 3628).gte('created_at', '2026-11-27T20:04:51Z');
console.log('3628 rows', JSON.stringify(r));
// notifications for 4478 failure window
const { data: n } = await db.from('notifications').select('*').gte('created_at', '2026-11-28T19:00:00Z').lt('created_at', '2026-11-28T20:00:00Z').limit(5);
console.log('notifications 04:10 window count sample', n?.length, JSON.stringify(n?.slice(0,2))?.slice(0, 600));
