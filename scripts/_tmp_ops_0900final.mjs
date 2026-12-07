// READ-ONLY — 최종 검증: 값 규칙(|Δ|≤1) + 커버리지 델타 + 창 확정
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

// 1) 09:10 값 규칙: 각 필드 신값 ≈ 구값 × k (|Δ| ≤ 1), k = 신source/구source
const { data: ch } = await db.from('sd_product_changes')
  .select('product_id,change_type,old_value,new_value')
  .gte('created_at', '2026-11-29T00:10:00Z').lt('created_at', '2026-11-29T00:16:00Z')
  .eq('change_type', 'price_up').order('id');
let v = { source: 0, wholesale: 0, original: 0 }, worst = [];
for (const r of ch) {
  const k = +r.new_value.source / +r.old_value.source;
  for (const f of ['source', 'wholesale', 'original']) {
    const d = Math.abs(+r.new_value[f] - +r.old_value[f] * k);
    if (d > 1) { v[f]++; worst.push([r.product_id, r.new_value.option, f, +r.old_value[f], +r.new_value[f], +d.toFixed(2)]); }
  }
}
console.log('VALUE_RULE', JSON.stringify({ rows: ch.length, violations: v, worst: worst.slice(0, 6) }));

// 2) 도매/매입, 소비자가/매입 비율 (신값)
const wr = {}, orr = {};
for (const r of ch) {
  const s = +r.new_value.source, w = +r.new_value.wholesale, o = +r.new_value.original;
  const a = (w / s).toFixed(3), b = (o / s).toFixed(2);
  wr[a] = (wr[a] || 0) + 1; orr[b] = (orr[b] || 0) + 1;
}
console.log('RATIOS_NEW', JSON.stringify({ wholesalePerSource: wr, originalPerSource: orr }));

// 3) 커버리지 델타: 09:10 대역 중 09:10 이전에 이미 checked 였던 상품
const { data: band } = await db.from('products_admin').select('id,sd_last_checked_at').gte('id', 4663).lte('id', 4702);
const before = band.filter(p => p.sd_last_checked_at && new Date(p.sd_last_checked_at) < new Date('2026-11-29T00:09:00Z'));
console.log('BAND_PREV_CHECKED', JSON.stringify({ count: before.length, ids: before.map(p => p.id) }));

// 4) 창 확정
const NOW = new Date(); const WS = new Date(NOW.getTime() - 86_400_000);
const rows = []; let cur = null;
for (let g = 0; g < 60; g++) {
  let q = db.from('sd_product_changes').select('id,change_type,created_at')
    .gte('created_at', WS.toISOString()).order('id', { ascending: true }).limit(1000);
  if (cur !== null) q = q.gt('id', cur);
  const { data, error } = await q; if (error) throw new Error(JSON.stringify(error));
  rows.push(...data); if (data.length < 1000) break; cur = data[data.length - 1].id;
}
console.log('WINDOW_FINAL', JSON.stringify({
  at: NOW.toISOString(), since: WS.toISOString(), total: rows.length,
  price_up: rows.filter(r => r.change_type === 'price_up').length,
  sold_out: rows.filter(r => r.change_type === 'sold_out').length,
}));

// 5) 08:00 보고 이후 신규 sold_out (창 내 최근 2시간)
const soRecent = rows.filter(r => r.change_type === 'sold_out' && new Date(r.created_at) >= new Date('2026-11-28T22:00:00Z'));
console.log('SOLD_OUT_RECENT', JSON.stringify(soRecent.map(r => [r.created_at, r.change_type])));
