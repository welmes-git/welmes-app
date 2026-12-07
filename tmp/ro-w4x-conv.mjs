import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from '../scripts/lib/sd-core.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({
  email: process.env.WELMES_ADMIN_EMAIL,
  password: process.env.WELMES_ADMIN_PASSWORD,
});
if (auth.error) throw new Error('login failed');

// A) 12:10 배치의 신규/구 단가 충돌(수렴) 검사
const from = '2026-11-25T03:10:00Z', to = '2026-11-25T03:14:00Z';
const { data } = await db.from('sd_product_changes')
  .select('product_id,change_type,old_value,new_value')
  .gte('created_at', from).lte('created_at', to).eq('change_type', 'price_up').limit(300);
const ids = [...new Set(data.map(r => r.product_id))];
const { data: prods } = await db.from('products_admin').select('id,set_options').in('id', ids);
const pmap = new Map(prods.map(p => [p.id, typeof p.set_options === 'string' ? JSON.parse(p.set_options) : p.set_options]));

const oldU = [], newU = [];
for (const r of data) {
  const o = (pmap.get(r.product_id) || []).find(x => x.id === r.new_value?.option);
  const units = o?.unitsPerSet || 1;
  oldU.push(r.old_value.source / units);
  newU.push(r.new_value.source / units);
}
const collide = (arr) => { const m = new Map(); for (const v of arr) m.set(v, (m.get(v)||0)+1); return [...m.values()].filter(c=>c>1).length; };
console.log('rows', oldU.length);
console.log('distinct old unit prices', new Set(oldU.map(v=>v.toFixed(2))).size, '| values shared by >1 row:', collide(oldU.map(v=>v.toFixed(2))));
console.log('distinct new unit prices', new Set(newU.map(v=>v.toFixed(2))).size, '| values shared by >1 row:', collide(newU.map(v=>v.toFixed(2))));

// B) 대조군 4상품의 마지막 조회 시각 — 비교 가능한지
const ctl = [951, 479, 857, 900];
const { data: c } = await db.from('products_admin').select('id,sd_last_checked_at,created_at,status,stock').in('id', ctl);
console.log('\ncontrol group:');
for (const r of c.sort((a,b)=>a.id-b.id)) console.log(JSON.stringify(r));

// C) 3건의 최초 등록 시점 단가 vs 현재 (등록 이래 미조회 여부)
for (const id of [1046, 1050, 1069, 1045]) {
  const { data: ch } = await db.from('sd_product_changes').select('created_at').eq('product_id', id).limit(1);
  console.log(`#${id} change rows: ${ch?.length || 0}`);
}
process.exit(0);
