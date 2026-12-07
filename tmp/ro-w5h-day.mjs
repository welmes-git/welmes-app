import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from '../scripts/lib/sd-core.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({
  email: process.env.WELMES_ADMIN_EMAIL,
  password: process.env.WELMES_ADMIN_PASSWORD,
});
if (auth.error) throw new Error('login failed');

const { count } = await db.from('sd_product_changes').select('id', { count: 'exact', head: true }).eq('change_type', 'price_up');
let all = [];
for (let from = 0; from < count; from += 1000) {
  const { data, error } = await db.from('sd_product_changes')
    .select('id,product_id,created_at,old_value,new_value')
    .eq('change_type', 'price_up').order('id', { ascending: true }).range(from, Math.min(from + 999, count - 1));
  if (error) throw new Error(error.message);
  all = all.concat(data);
}

const byDay = new Map();
for (const r of all) {
  const d = r.created_at.slice(0, 10);
  if (!byDay.has(d)) byDay.set(d, []);
  byDay.get(d).push(r);
}
console.log('day         rows  medRatio  p10     p90     maxRatio');
for (const [d, rs] of [...byDay.entries()].sort()) {
  const big = rs.filter(r => r.old_value.source >= 300).map(r => r.new_value.source / r.old_value.source).sort((a, b) => a - b);
  if (!big.length) { console.log(`${d}  ${String(rs.length).padStart(4)}  (no big rows)`); continue; }
  const q = (p) => big[Math.min(big.length - 1, Math.floor(big.length * p))].toFixed(4);
  console.log(`${d}  ${String(rs.length).padStart(4)}  ${q(0.5)}  ${q(0.1)}  ${q(0.9)}  ${big.at(-1).toFixed(4)}`);
}
process.exit(0);
