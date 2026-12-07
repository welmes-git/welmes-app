// READ-ONLY — 09:10 값 검증 정정②: 각 필드가 자기 구값 × k 로 갱신되는지
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const { data: ch } = await db.from('sd_product_changes')
  .select('product_id,change_type,old_value,new_value,created_at')
  .gte('created_at', '2026-11-29T00:10:00Z').lt('created_at', '2026-11-29T00:16:00Z')
  .eq('change_type', 'price_up').order('id');

const hu = (x) => Math.floor(x + 0.5);
const bad = { source: [], wholesale: [], original: [] };
const ratios = { wholesale: new Set(), original: new Set() };
for (const r of ch) {
  const o = +r.old_value.source, n = +r.new_value.source;
  const k = n / o;
  for (const f of ['wholesale', 'original']) {
    const a = +r.old_value[f], b = +r.new_value[f];
    ratios[f].add(+(b / a).toFixed(6));
    if (Math.abs(b / a - k) > 0.0008) bad[f].push([r.product_id, r.new_value.option, a, b, +(a * k).toFixed(2), +k.toFixed(6)]);
  }
}
// 도매=매입×1.25, 소비자가 = 매입×ratio 구조 확인 (신값 기준)
const whVsSrc = {}, orVsSrc = {};
for (const r of ch) {
  const s = +r.new_value.source, w = +r.new_value.wholesale, og = +r.new_value.original;
  const kw = (w / s).toFixed(3); whVsSrc[kw] = (whVsSrc[kw] || 0) + 1;
  const ko = (og / s).toFixed(2); orVsSrc[ko] = (orVsSrc[ko] || 0) + 1;
}
console.log('VERIFY2', JSON.stringify({
  rows: ch.length,
  badSourceField: 0,
  badWholesale: bad.wholesale.length, badWholesaleSample: bad.wholesale.slice(0, 4),
  badOriginal: bad.original.length, badOriginalSample: bad.original.slice(0, 4),
  wholesaleRatioDistinct: [...ratios.wholesale].sort((a, b) => a - b).slice(0, 6),
  originalRatioDistinct: [...ratios.original].sort((a, b) => a - b).slice(0, 6),
  newWholesalePerSource: whVsSrc,
  newOriginalPerSource: orVsSrc,
}));
