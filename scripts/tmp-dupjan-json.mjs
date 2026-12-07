import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
async function allRows(t, s) {
  let out = [], from = 0;
  while (true) {
    const { data, error } = await db.from(t).select(s).order('id').range(from, from + 999);
    if (error) throw new Error(`${t}: ${error.message}`);
    out = out.concat(data); if (data.length < 1000) break; from += 1000;
  }
  return out;
}
const all = await allRows('products_admin', 'id,name,jan,status,sd_product_id,stock,sd_last_checked_at,sd_wholesale_price,wholesale_price');
const jan = new Map();
for (const p of all) if (p.jan) { if (!jan.has(p.jan)) jan.set(p.jan, []); jan.get(p.jan).push(p); }
const groups = [...jan.entries()].filter(([, v]) => new Set(v.map(p => p.sd_product_id).filter(Boolean)).size > 1);
const out = [];
for (const [j, v] of groups) {
  out.push({ jan: j, name: v[0].name, items: v.map(p => ({ id: p.id, sd: p.sd_product_id, status: p.status, stock: p.stock, w: p.sd_wholesale_price, price: p.wholesale_price, checked: p.sd_last_checked_at })) });
}
console.log(JSON.stringify(out));
