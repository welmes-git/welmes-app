import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
async function all(since, until) {
  const rows = []; let from = 0;
  while (true) {
    const { data, error } = await db.from('sd_product_changes')
      .select('id,product_id,change_type,created_at,old_value,new_value')
      .gte('created_at', since).lt('created_at', until)
      .order('id', { ascending: true }).range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) break;
    from += 1000;
  }
  return rows;
}
const nowRef = '2026-11-27T22:20:00.000Z';
const w24 = new Date(Date.parse(nowRef) - 86400000).toISOString();
const prevRef = '2026-11-27T19:25:00.000Z';
const prevStart = new Date(Date.parse(prevRef) - 86400000).toISOString();
const win = await all(w24, nowRef);
const byType = {}; for (const r of win) byType[r.change_type] = (byType[r.change_type]||0)+1;
// outflow: rows in [prevStart, w24)
const out = await all(prevStart, w24);
const outBy = {}; for (const r of out) outBy[r.change_type] = (outBy[r.change_type]||0)+1;
// inflow: rows in [prevRef, nowRef)
const inn = await all(prevRef, nowRef);
const innBy = {}; for (const r of inn) innBy[r.change_type] = (innBy[r.change_type]||0)+1;
// multipliers
const mult = {};
let below = 0, minM = 9, maxM = 0, sumPct = 0, n = 0;
const tenPct = new Map();
for (const r of win) {
  if (r.change_type !== 'price_up') continue;
  const o = r.old_value?.source, nv = r.new_value?.source;
  if (!o || !nv) continue;
  const m = +(nv/o).toFixed(6); n++;
  mult[m] = (mult[m]||0)+1;
  const pct = (nv/o - 1) * 100;
  sumPct += pct;
  if (m < minM) minM = m; if (m > maxM) maxM = m;
  if (pct >= 10) { const k = r.product_id; tenPct.set(k, (tenPct.get(k)||0)+1); }
  // value verification
  const wh = r.new_value?.wholesale, og = r.new_value?.original;
  if (wh !== undefined && Math.round(nv*1.25) !== wh) below++;
}
const multTop = Object.entries(mult).sort((a,b)=>b[1]-a[1]).slice(0,12);
const tenIds = [...tenPct.keys()];
let tenInfo = [];
if (tenIds.length) {
  const { data } = await db.from('products_admin').select('id,name,set_options,created_at').in('id', tenIds);
  tenInfo = data.map(r => ({ id: r.id, opts: (r.set_options||[]).length, created: r.created_at, name: (r.name||'').slice(0,26) }));
}
// sold_out detail in window
const sold = win.filter(r => r.change_type !== 'price_up');
const soldIds = [...new Set(sold.map(r=>r.product_id))];
const { data: soldRows } = await db.from('products_admin').select('id,name,status,stock').in('id', soldIds);
const soldMap = new Map((soldRows||[]).map(r=>[r.id,r]));
console.log(JSON.stringify({
  nowRef, w24,
  total: win.length, byType,
  prevTotal: 2217, prevRef,
  outflow: { total: out.length, byType: outBy, range: [prevStart, w24] },
  inflow: { total: inn.length, byType: innBy, range: [prevRef, nowRef] },
  check: 2217 - out.length + inn.length,
  mult: { n, min: minM, max: maxM, avgPct: +(sumPct/n).toFixed(3), top: multTop, wholesaleMismatch: below },
  tenPct: { rows: [...tenPct.values()].reduce((a,b)=>a+b,0), products: tenIds.length, info: tenInfo },
  soldOut: { rows: sold.length, products: soldIds.length, list: soldIds.map(id => ({ id, name: (soldMap.get(id)?.name||'').slice(0,34), status: soldMap.get(id)?.status, stock: soldMap.get(id)?.stock, type: sold.find(s=>s.product_id===id)?.change_type })) }
}, null, 1));
process.exit(0);
