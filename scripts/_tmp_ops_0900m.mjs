// READ-ONLY — 24h 창 산술 대사 (유출/유입) + 기준선 이동 확인
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const c = async (from, to) => {
  const { count, error } = await db.from('sd_product_changes').select('id', { count: 'exact', head: true })
    .gte('created_at', from).lt('created_at', to);
  if (error) throw new Error(JSON.stringify(error));
  return count;
};
// 08:27 시점 창: since 2026-11-27T23:27Z → 2,234 (보고 기재)
const outflow = await c('2026-11-27T23:27:00Z', '2026-11-28T00:22:41Z'); // 창 시작이 뒤로 밀린 만큼 빠진 행
const inflow = await c('2026-11-28T23:27:00Z', '2026-11-29T00:22:41Z'); // 새로 들어온 행
console.log('WINDOW_ARITH', JSON.stringify({
  baseline0827: 2234, outflow, inflow, computed: 2234 - outflow + inflow, actual: 2337,
  diff: 2337 - (2234 - outflow + inflow),
}));

// 08:27 창을 실제로 재집계 (since 23:27:00Z, to 23:27+24h)
const at0827 = await c('2026-11-27T23:27:00Z', '2026-11-28T23:27:00Z');
console.log('WINDOW_AT_0827', JSON.stringify({ recomputed: at0827, reported: 2234, diff: at0827 - 2234 }));

// 09:37 창 재집계 (since 00:37:41Z)
const at0937 = await c('2026-11-28T00:37:41Z', '2026-11-29T00:37:41Z');
console.log('WINDOW_AT_0937', JSON.stringify({ recomputed: at0937 }));
