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

const byHour = new Map();
for (const r of all) {
  const h = r.created_at.slice(0, 13);
  const rate = (r.new_value.source / r.old_value.source - 1) * 100;
  if (!byHour.has(h)) byHour.set(h, []);
  byHour.get(h).push({ rate, pid: r.product_id });
}
console.log('hour(UTC)  rows  products  med%   max%');
for (const [h, rs] of [...byHour.entries()].sort()) {
  const rates = rs.map(r => r.rate).sort((a, b) => a - b);
  console.log(`${h}  ${String(rs.length).padStart(4)}  ${String(new Set(rs.map(r=>r.pid)).size).padStart(4)}  ${rates[Math.floor(rates.length/2)].toFixed(2).padStart(6)}  ${Math.max(...rates).toFixed(2).padStart(6)}`);
}
process.exit(0);
