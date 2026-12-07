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

let all = [];
for (let from = 0; from < 6000; from += 1000) {
  const { data, error } = await db.from('sd_product_changes')
    .select('product_id,created_at,change_type,old_value,new_value')
    .eq('change_type', 'price_up')
    .order('created_at', { ascending: true }).order('product_id', { ascending: true })
    .range(from, from + 999);
  if (error) throw new Error(error.message);
  if (!data.length) break;
  all = all.concat(data);
  if (data.length < 1000) break;
}

const byDay = new Map();
for (const r of all) {
  const day = r.created_at.slice(0, 10);
  const rate = (r.new_value.source / r.old_value.source - 1) * 100;
  if (!byDay.has(day)) byDay.set(day, []);
  byDay.get(day).push(rate);
}
console.log('date        rows   min%    med%    max%   >10%count');
for (const [day, rates] of [...byDay.entries()].sort()) {
  const s = [...rates].sort((a, b) => a - b);
  const med = s[Math.floor(s.length / 2)];
  const hi = s.filter(r => r > 10).length;
  console.log(`${day}  ${String(rates.length).padStart(4)}  ${Math.min(...s).toFixed(2).padStart(6)}  ${med.toFixed(2).padStart(6)}  ${Math.max(...s).toFixed(2).padStart(6)}   ${hi}`);
}
console.log('\nrows', all.length, 'products', new Set(all.map(r => r.product_id)).size);
process.exit(0);
