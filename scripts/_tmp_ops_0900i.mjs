// READ-ONLY — run 112(4583–4622) 옵션합 + 3회차 불변식 확정
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

async function bandInfo(lo, hi, errIds) {
  const { data } = await db.from('products_admin').select('id,status,stock,set_options,name').gte('id', lo).lte('id', hi).order('id');
  let all = 0, excl = 0;
  for (const p of data) { const n = (p.set_options || []).length; all += n; if (!errIds.includes(p.id)) excl += n; }
  return {
    count: data.length, first: data[0]?.id, last: data[data.length - 1]?.id,
    contiguous: data.every((p, i) => i === 0 || p.id === data[i - 1].id + 1),
    optSumAll: all, optSumExclErr: excl,
    inactive: data.filter(p => p.status === 'inactive').map(p => p.id),
  };
}
console.log('BAND112', JSON.stringify(await bandInfo(4583, 4622, [])));
console.log('BAND113', JSON.stringify(await bandInfo(4623, 4662, [4627])));
console.log('BAND114', JSON.stringify(await bandInfo(4663, 4702, [4675])));

// 3회차 changes count
for (const [label, from, to] of [['112', '2026-11-28T22:10:00Z', '2026-11-28T22:16:00Z'], ['113', '2026-11-28T23:10:00Z', '2026-11-28T23:16:00Z'], ['114', '2026-11-29T00:10:00Z', '2026-11-29T00:16:00Z']]) {
  const { data } = await db.from('sd_product_changes').select('product_id,change_type').gte('created_at', from).lt('created_at', to);
  const pu = data.filter(r => r.change_type === 'price_up');
  const so = data.filter(r => r.change_type === 'sold_out');
  console.log('RUN' + label, JSON.stringify({ rows: data.length, price_up: pu.length, sold_out: so.length, distinctProducts: new Set(data.map(r => r.product_id)).size, soldOutIds: [...new Set(so.map(r => r.product_id))] }));
}
// 4675 / 4665 / 4697 販売終了 flag + 전 이력
for (const id of [4675, 4665, 4697]) {
  const { data: h } = await db.from('sd_product_changes').select('id', { count: 'exact' }).eq('product_id', id);
  const { data: p } = await db.from('products_admin').select('id,name,status,stock').eq('id', id);
  console.log('ITEM' + id, JSON.stringify({ changes: h.length, term: p[0].name.includes('【販売終了】'), status: p[0].status, stock: p[0].stock }));
}
