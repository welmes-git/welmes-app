// READ-ONLY — 소비자가(original) 규칙 정밀 확인
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const { data: ch } = await db.from('sd_product_changes')
  .select('product_id,change_type,old_value,new_value')
  .gte('created_at', '2026-11-29T00:10:00Z').lt('created_at', '2026-11-29T00:16:00Z')
  .eq('change_type', 'price_up').order('id');

const hu = (x) => Math.floor(x + 0.5);
const rows = ch.map(r => ({
  pid: r.product_id, opt: r.new_value.option,
  s0: +r.old_value.source, s1: +r.new_value.source,
  w0: +r.old_value.wholesale, w1: +r.new_value.wholesale,
  o0: +r.old_value.original, o1: +r.new_value.original,
}));
// 후보 규칙들
const rules = {
  'k=src, round': (x, k) => hu(x * k),
  'k=src, trunc': (x, k) => Math.floor(x * k),
  'k=wh, round': (x, k) => hu(x * k),
};
const test = { original: {}, wholesale: {} };
for (const [name, fn] of Object.entries(rules)) {
  test.original[name] = rows.filter(r => fn(r.o0, r.s1 / r.s0) !== r.o1).length;
  test.wholesale[name] = rows.filter(r => fn(r.w0, r.s1 / r.s0) !== r.w1).length;
}
// 소비자가 = 매입 × 고정배율 구조인가
const orPerWh = {}, whPerSrc = {};
for (const r of rows) {
  const a = (r.o1 / r.w1).toFixed(3); orPerWh[a] = (orPerWh[a] || 0) + 1;
  const b = (r.w1 / r.s1).toFixed(3); whPerSrc[b] = (whPerSrc[b] || 0) + 1;
}
console.log('ORIGINAL_RULES', JSON.stringify({ rows: rows.length, mismatchByRule: test, originalPerWholesale: orPerWh, wholesalePerSource: whPerSrc }));

// 매입 배율 k' = w1/w0 이 원천 배율과 같은가
const diff = rows.map(r => +(r.w1 / r.w0 - r.s1 / r.s0).toFixed(6));
const badW = rows.filter((r, i) => Math.abs(diff[i]) > 0.0008);
console.log('WH_RATIO', JSON.stringify({ bad: badW.length, sample: badW.slice(0, 5).map(r => [r.pid, r.opt, r.s0, r.s1, r.w0, r.w1]) }));
const diffO = rows.map(r => +(r.o1 / r.o0 - r.s1 / r.s0).toFixed(6));
const badO = rows.filter((r, i) => Math.abs(diffO[i]) > 0.0008);
console.log('OR_RATIO', JSON.stringify({ bad: badO.length, sample: badO.slice(0, 7).map(r => [r.pid, r.opt, r.o0, r.o1, +(r.o1 / r.o0).toFixed(6), +(r.s1 / r.s0).toFixed(6)]) }));
