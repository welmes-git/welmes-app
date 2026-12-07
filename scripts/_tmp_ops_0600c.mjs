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

const since = new Date(Date.now() - 86_400_000).toISOString();
const rows = [];
let cursor = null;
for (let g = 0; g < 80; g++) {
  let q = db.from('sd_product_changes').select('id,product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', since).eq('change_type', 'price_up').order('id', { ascending: true }).limit(1000);
  if (cursor !== null) q = q.gt('id', cursor);
  const { data, error } = await q;
  if (error) throw new Error(JSON.stringify(error));
  rows.push(...data);
  if (data.length < 1000) break;
  cursor = data[data.length - 1].id;
}
// rate per row
const per = [];
for (const r of rows) {
  const o = r.old_value?.source ?? r.old_value?.cost ?? null;
  const n = r.new_value?.source ?? r.new_value?.cost ?? null;
  if (!o || !n) continue;
  per.push({ id: r.product_id, rate: (n / o - 1) * 100, o, n });
}
const ge10 = per.filter(x => x.rate >= 10);
const byProd = {};
for (const x of ge10) { byProd[x.id] = byProd[x.id] || []; byProd[x.id].push(x.rate); }
const ids = Object.keys(byProd).map(Number);
const { data: prods } = await db.from('products_admin').select('id,name,created_at').in('id', ids.length ? ids : [0]);
const nameMap = Object.fromEntries((prods || []).map(p => [p.id, p]));
const bands = {};
for (const x of per) { const b = Math.floor(x.rate); bands[b] = (bands[b] || 0) + 1; }
const rates = per.map(x => x.rate).sort((a, b) => a - b);

console.log(JSON.stringify({
  priceUpRows: rows.length,
  parsedRows: per.length,
  min: rates[0], median: rates[Math.floor(rates.length / 2)], max: rates[rates.length - 1],
  over6: per.filter(x => x.rate > 6).length,
  ge10: { products: ids.length, rows: ge10.length, detail: ids.map(id => ({ id, name: (nameMap[id]?.name ?? '').slice(0, 45), created: nameMap[id]?.created_at?.slice(0, 10), rates: byProd[id].map(r => +r.toFixed(2)) })) },
  histBands: Object.entries(bands).sort((a, b) => a[0] - b[0]),
}, null, 2));
