// READ-ONLY — 09:10 대역 값 검증 정정 (매입 배율 2모드 확인)
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({
  email: process.env.WELMES_ADMIN_EMAIL,
  password: process.env.WELMES_ADMIN_PASSWORD,
});
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const { data: ch } = await db.from('sd_product_changes')
  .select('id,product_id,change_type,created_at,old_value,new_value')
  .gte('created_at', '2026-11-29T00:10:00Z').lt('created_at', '2026-11-29T00:16:00Z')
  .eq('change_type', 'price_up').order('id');

const hu = (x) => Math.floor(x + 0.5);
let srcBad = [], whBad = [], orBad = [];
const ratios = new Set();
for (const r of ch) {
  const o = Number(r.old_value.source), n = Number(r.new_value.source);
  const ow = Number(r.old_value.wholesale), nw = Number(r.new_value.wholesale);
  const oo = Number(r.old_value.original), no = Number(r.new_value.original);
  const k = n / o;
  ratios.add(+k.toFixed(9));
  // 새 매입 = 반올림(구매입 × k)
  if (nw !== hu(ow * k)) whBad.push([r.product_id, r.new_value.option, ow, nw, +(ow * k).toFixed(2)]);
  // 새 소비자가 = 반올림(구소비자가 × k)
  if (no !== hu(oo * k)) orBad.push([r.product_id, r.new_value.option, oo, no, +(oo * k).toFixed(2)]);
  // 매입/원천 비율 보존 (0.8 모드 vs 1.25 모드)
  const ratioOld = ow / o, ratioNew = nw / n;
  if (Math.abs(ratioOld - ratioNew) > 0.002) srcBad.push([r.product_id, r.new_value.option, +ratioOld.toFixed(4), +ratioNew.toFixed(4)]);
}
const modes = {};
for (const r of ch) {
  const m = (Number(r.old_value.wholesale) / Number(r.old_value.source)).toFixed(2);
  modes[m] = (modes[m] || 0) + 1;
}
console.log('VERIFY_0910', JSON.stringify({
  rows: ch.length,
  distinctMultipliers: [...ratios].sort((a, b) => a - b),
  whBad: whBad.length, whBadSample: whBad.slice(0, 5),
  orBad: orBad.length, orBadSample: orBad.slice(0, 5),
  ratioBad: srcBad.length,
  wholesaleModes: modes,
}));
