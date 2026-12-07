import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const CUT = '2026-11-28T20:04:51.470Z';       // 05:04 JST now-24h
const PREV = '2026-11-28T17:03:23.985Z';      // 01:00 report cutoff
async function c(f, t, type) {
  let q = db.from('sd_product_changes').select('id', { count: 'exact', head: true }).gte('created_at', f).lt('created_at', t);
  if (type) q = q.eq('change_type', type);
  const { count, error } = await q; if (error) throw new Error(error.message); return count;
}
const OUT_S = '2026-11-27T17:03:23.985Z', OUT_E = '2026-11-27T20:04:51.470Z';
const IN_S = '2026-11-28T17:03:23.985Z', IN_E = '2026-11-28T20:04:51.470Z';
const out = { t: await c(OUT_S, OUT_E), u: await c(OUT_S, OUT_E, 'price_up'), s: await c(OUT_S, OUT_E, 'sold_out') };
const inf = { t: await c(IN_S, IN_E), u: await c(IN_S, IN_E, 'price_up'), s: await c(IN_S, IN_E, 'sold_out') };
const winT = await c(new Date(Date.parse(CUT) - 86400000).toISOString(), CUT);
const winU = await c(new Date(Date.parse(CUT) - 86400000).toISOString(), CUT, 'price_up');
const winS = await c(new Date(Date.parse(CUT) - 86400000).toISOString(), CUT, 'sold_out');
console.log(`OUT ${out.t} (up ${out.u} / so ${out.s})`);
console.log(`IN  ${inf.t} (up ${inf.u} / so ${inf.s})`);
console.log(`2112 - ${out.t} + ${inf.t} = ${2112 - out.t + inf.t}`);
console.log(`measured at cutoff ${CUT}: total ${winT} = up ${winU} + so ${winS} (diff ${winT - winU - winS})`);

// ⛔ decomposition at cutoff
const W_S = new Date(Date.parse(CUT) - 86400000).toISOString();
const { data: soRows } = await db.from('sd_product_changes').select('product_id,created_at').gte('created_at', W_S).lt('created_at', CUT).eq('change_type', 'sold_out');
const ids = [...new Set((soRows || []).map(r => r.product_id))].sort((x, y) => x - y);
const { data: ps } = await db.from('products_admin').select('id,name,status,stock,set_options').in('id', ids);
const m = new Map((ps || []).map(p => [p.id, p]));
const term = ids.filter(i => String(m.get(i)?.name || '').includes('【販売終了】'));
const real = ids.filter(i => !String(m.get(i)?.name || '').includes('【販売終了】'));
const bad = ids.filter(i => m.get(i)?.status !== 'inactive' || m.get(i)?.stock !== 0);
console.log(`⛔ ${ids.length} = 게재종료 ${term.length} + 실제소진 ${real.length} | status/stock mismatch ${bad.length}`);
console.log(`게재종료: ${term.join(',')}`);

// 인상→소진 co-occurrence
let co = 0, noCo = [];
for (const i of ids) {
  const upRows = await db.from('sd_product_changes').select('id', { count: 'exact', head: true }).eq('product_id', i).eq('change_type', 'price_up').gte('created_at', W_S).lt('created_at', CUT);
  if ((upRows.count || 0) > 0) co++; else noCo.push(i);
}
console.log(`⛔ with price_up in window: ${co}/${ids.length} | without: ${noCo.join(',') || 'none'}`);
