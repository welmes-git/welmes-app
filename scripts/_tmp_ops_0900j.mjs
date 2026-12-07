// READ-ONLY — --supply 2,234 와 창 2,337 의 차 정밀 분해
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

// --supply 가 쓴 since 그대로 재집계 (id 정렬 고정)
const SUPPLY_SINCE = '2026-11-28T00:09:23.059Z';
const rows = []; let cur = null;
for (let g = 0; g < 60; g++) {
  let q = db.from('sd_product_changes').select('id,change_type,created_at')
    .gte('created_at', SUPPLY_SINCE).order('id', { ascending: true }).limit(1000);
  if (cur !== null) q = q.gt('id', cur);
  const { data, error } = await q; if (error) throw new Error(JSON.stringify(error));
  rows.push(...data); if (data.length < 1000) break; cur = data[data.length - 1].id;
}
const pu = rows.filter(r => r.change_type === 'price_up');
const so = rows.filter(r => r.change_type === 'sold_out');
const run114 = rows.filter(r => new Date(r.created_at) >= new Date('2026-11-29T00:10:00Z'));
console.log('SUPPLY_SINCE_RECOUNT', JSON.stringify({
  since: SUPPLY_SINCE, total: rows.length, price_up: pu.length, sold_out: so.length,
  run114Rows: run114.length, withoutRun114: rows.length - run114.length,
  supplyReported: 2234, diff: rows.length - run114.length - 2234,
}));

// sold_out 64 분해 (since 동일 기준)
const ids = [...new Set(so.map(r => r.product_id))];
const info = {};
for (let i = 0; i < ids.length; i += 200) {
  const { data, error } = await db.from("products_admin").select("id,name,status,stock").in("id", ids.slice(i, i + 200));
  if (error) { console.error("ERR", JSON.stringify(error)); continue; }
  for (const p of (data || [])) info[p.id] = p;
}
const term = ids.filter(i => (info[i]?.name ?? '').includes('【販売終了】'));
const real = ids.filter(i => info[i] && !(info[i].name ?? '').includes('【販売終了】'));
const stillActive = ids.filter(i => info[i]?.status === 'active');
console.log('SOLDOUT_SPLIT', JSON.stringify({
  unique: ids.length, terminated: term.length, terminatedIds: term.sort((a, b) => a - b),
  real: real.length, missing: ids.length - term.length - real.length,
  stillActiveCount: stillActive.length, stillActiveIds: stillActive.sort((a, b) => a - b),
}));

// termActive 미관측 8건 목록
const { data: t8 } = await db.from('products_admin').select('id,name,sd_last_checked_at')
  .ilike('name', '%【販売終了】%').eq('status', 'active').is('sd_last_checked_at', null).order('id');
console.log('TERM_ACTIVE_NEVER_CHECKED', JSON.stringify(t8?.map(p => p.id)));

// 4697 / 4665 이력 상세
const { data: h } = await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value')
  .in('product_id', [4665, 4697]).order('id');
console.log('HIST_4665_4697', JSON.stringify(h.map(r => [r.product_id, r.change_type, r.created_at, r.old_value, r.new_value])));
