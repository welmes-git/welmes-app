// READ-ONLY — 구조 불변식 확인: 도매=반올림(매입×1.25), 소비자가=반올림(도매×1.5)
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const hu = (x) => Math.floor(x + 0.5);
async function check(from, to, label) {
  const { data: ch } = await db.from('sd_product_changes')
    .select('product_id,change_type,old_value,new_value')
    .gte('created_at', from).lt('created_at', to).eq('change_type', 'price_up');
  let wBad = 0, oBad = 0, sBad = 0, sBadIds = [];
  for (const r of ch) {
    const s0 = +r.old_value.source, s1 = +r.new_value.source;
    const w1 = +r.new_value.wholesale, o1 = +r.new_value.original;
    if (w1 !== hu(s1 * 1.25)) wBad++;
    if (o1 !== hu(w1 * 1.5)) oBad++;
    const k = s1 / s0;
    if (Math.abs(s1 - s0 * k) > 1) sBad++;
    if (s1 !== hu(s0 * k)) sBadIds.push([r.product_id, r.new_value.option, s0, s1, +(s0 * k).toFixed(3)]);
  }
  console.log(label, JSON.stringify({ rows: ch.length, wholesaleRuleBad: wBad, originalRuleBad: oBad, sourceRatioBad: sBad }));
  return { ch, sBadIds };
}
const a = await check('2026-11-29T00:10:00Z', '2026-11-29T00:16:00Z', 'RUN114');
const b = await check('2026-11-28T23:10:00Z', '2026-11-28T23:16:00Z', 'RUN113');
const c = await check('2026-11-28T22:10:00Z', '2026-11-28T22:16:00Z', 'RUN112');
// 매입(source)이 실제로 어떤 반올림인지: 구값×k 의 소수부 분포
const frac = a.ch.map(r => { const k = +r.new_value.source / +r.old_value.source; const v = +r.old_value.source * k; return +(v - Math.floor(v)).toFixed(3); });
frac.sort((x, y) => x - y);
console.log('FRACTION_DIST', JSON.stringify({ min: frac[0], p25: frac[Math.floor(frac.length * 0.25)], p50: frac[Math.floor(frac.length * 0.5)], max: frac[frac.length - 1] }));
