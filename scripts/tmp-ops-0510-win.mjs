import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const CUT = '2026-11-28T20:25:00.000Z';
const BASE = '2026-11-28T17:03:23.985Z';
const W = new Date(Date.parse(CUT) - 86400000).toISOString();
async function cnt(f, t, type) {
  let q = db.from('sd_product_changes').select('id', { count: 'exact', head: true }).gte('created_at', f).lt('created_at', t);
  if (type) q = q.eq('change_type', type);
  const { count, error } = await q; if (error) throw new Error(error.message); return count;
}
const out = { t: await cnt(new Date(Date.parse(BASE) - 86400000).toISOString(), W), u: await cnt(new Date(Date.parse(BASE) - 86400000).toISOString(), W, 'price_up'), s: await cnt(new Date(Date.parse(BASE) - 86400000).toISOString(), W, 'sold_out') };
const inf = { t: await cnt(BASE, CUT), u: await cnt(BASE, CUT, 'price_up'), s: await cnt(BASE, CUT, 'sold_out') };
const cur = { t: await cnt(W, CUT), u: await cnt(W, CUT, 'price_up'), s: await cnt(W, CUT, 'sold_out') };
console.log(`base window start ${new Date(Date.parse(BASE)-86400000).toISOString()} → ${BASE} : 2112`);
console.log(`new  window ${W} → ${CUT}`);
console.log(`OUT ${out.t} (up ${out.u} / so ${out.s})`);
console.log(`IN  ${inf.t} (up ${inf.u} / so ${inf.s})`);
console.log(`2112 - ${out.t} + ${inf.t} = ${2112 - out.t + inf.t}   | measured ${cur.t} (up ${cur.u} + so ${cur.s})  diff ${2112 - out.t + inf.t - cur.t}`);
