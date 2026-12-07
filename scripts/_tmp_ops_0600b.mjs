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
if (auth.error) throw new Error('login failed');

async function fetchSince(sinceIso) {
  const rows = [];
  let cursor = null;
  for (let g = 0; g < 80; g++) {
    let q = db.from('sd_product_changes').select('id,product_id,change_type,created_at')
      .gte('created_at', sinceIso).order('id', { ascending: true }).limit(1000);
    if (cursor !== null) q = q.gt('id', cursor);
    const { data, error } = await q;
    if (error) throw new Error(JSON.stringify(error));
    rows.push(...data);
    if (data.length < 1000) break;
    cursor = data[data.length - 1].id;
  }
  return rows;
}
const cnt = (a) => ({ total: a.length, price_up: a.filter(x => x.change_type === 'price_up').length, sold_out: a.filter(x => x.change_type === 'sold_out').length });

const NOW = new Date();
const PREV_OBS = new Date('2026-11-28T17:03:23.985Z');
const winStartNow = new Date(NOW.getTime() - 86_400_000);
const winStartPrev = new Date(PREV_OBS.getTime() - 86_400_000);

const all = await fetchSince(winStartPrev.toISOString());
const nowWin = all.filter(r => new Date(r.created_at) >= winStartNow);
const prevWin = all.filter(r => new Date(r.created_at) >= winStartPrev && new Date(r.created_at) < PREV_OBS);
const outNew = all.filter(r => new Date(r.created_at) >= winStartPrev && new Date(r.created_at) < winStartNow);
const inNew = all.filter(r => new Date(r.created_at) >= PREV_OBS);

// band option sums + per-product option counts
async function prodOpts(ids) {
  const { data, error } = await db.from('products_admin').select('id,set_options').in('id', ids);
  if (error) throw new Error(JSON.stringify(error));
  const m = {};
  for (const p of data) m[p.id] = p.set_options?.length ?? 0;
  return m;
}
const bandA = await prodOpts(Array.from({ length: 40 }, (_, i) => 4543 + i));
const bandB = await prodOpts(Array.from({ length: 40 }, (_, i) => 4503 + i));
const sum = (m) => Object.values(m).reduce((a, b) => a + b, 0);

console.log(JSON.stringify({
  now: NOW.toISOString(),
  prevWindow: { start: winStartPrev.toISOString(), ...cnt(prevWin) },
  nowWindow: { start: winStartNow.toISOString(), ...cnt(nowWin) },
  outflowSincePrevWindowStart: cnt(outNew),
  inflowSincePrevObs: cnt(inNew),
  arithmetic: cnt(prevWin).total - outNew.length + inNew.length,
  band4543_4582: { products: Object.keys(bandA).length, optionSum: sum(bandA), dist: Object.values(bandA).reduce((a, n) => (a[n] = (a[n] || 0) + 1, a), {}) },
  band4503_4542: { products: Object.keys(bandB).length, optionSum: sum(bandB), dist: Object.values(bandB).reduce((a, n) => (a[n] = (a[n] || 0) + 1, a), {}) },
  p4557: bandA[4557],
}, null, 2));
