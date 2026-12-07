import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const CUT = '2026-11-28T20:25:00Z', W = '2026-11-27T20:25:00Z';
async function page(type) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('sd_product_changes').select('id,product_id,change_type,created_at')
      .gte('created_at', W).lt('created_at', CUT).eq('change_type', type).order('id').range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}
const up = await page('price_up'); const so = await page('sold_out');
console.log(`price_up ${up.length} sold_out ${so.length}`);
const upset = new Set(up.map(r => r.product_id));
const soIds = [...new Set(so.map(r => r.product_id))].sort((x,y)=>x-y);
const noCo = soIds.filter(i => !upset.has(i));
console.log(`⛔ ${soIds.length} | price_up 동반 ${soIds.length - noCo.length} | 미동반 ${noCo.length}: ${noCo.join(',')||'none'}`);
// same-second check
const soFirst = new Map();
for (const r of so) if (!soFirst.has(r.product_id)) soFirst.set(r.product_id, r.created_at);
const upTimes = new Map();
for (const r of up) (upTimes.get(r.product_id) || upTimes.set(r.product_id, []).get(r.product_id)).push(r.created_at);
let sameSec = 0; const notSame = [];
for (const id of soIds) {
  const t = soFirst.get(id); const ts = upTimes.get(id) || [];
  if (ts.some(x => Math.abs(Date.parse(x) - Date.parse(t)) < 2000)) sameSec++; else notSame.push(id);
}
console.log(`같은 시점(±2초) price_up 동반: ${sameSec}/${soIds.length} | 불일치: ${notSame.join(',')||'none'}`);
