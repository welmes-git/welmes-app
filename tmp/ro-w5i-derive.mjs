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

const ids = [1050, 1046, 1069, 1045, 951];
const { data } = await db.from('products_admin').select('id,name,set_options').in('id', ids);
for (const p of data) {
  const opts = typeof p.set_options === 'string' ? JSON.parse(p.set_options) : p.set_options;
  console.log(`#${p.id}`);
  for (const o of opts || []) {
    const derived = Math.round(o.wholesalePrice * 1.5);
    const derivedSrc = Math.round(o.sourcePrice * 1.875);
    console.log(`  ${o.id}: src=${o.sourcePrice} ws=${o.wholesalePrice} orig=${o.originalPrice} | ws*1.5=${derived} src*1.875=${derivedSrc} | match_ws1.5=${o.originalPrice===derived} match_src1.875=${o.originalPrice===derivedSrc}`);
  }
}

// 전체 상품에서 originalPrice == round(sourcePrice*1.875) 비율
const { count } = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_product_id','is',null);
let prods = [];
for (let from = 0; from < count; from += 1000) {
  const { data: d } = await db.from('products_admin').select('id,set_options')
    .not('sd_product_id','is',null).order('id').range(from, Math.min(from+999, count-1));
  prods = prods.concat(d);
}
let tot=0, m1875=0, m15=0;
for (const p of prods) {
  const opts = typeof p.set_options==='string'?JSON.parse(p.set_options):p.set_options;
  for (const o of opts||[]) {
    if (!o.originalPrice || !o.sourcePrice) continue;
    tot++;
    if (o.originalPrice === Math.round(o.sourcePrice*1.875)) m1875++;
    if (o.originalPrice === Math.round(o.wholesalePrice*1.5)) m15++;
  }
}
console.log(`\nall options with prices: ${tot} | orig==src*1.875: ${m1875} (${(m1875/tot*100).toFixed(1)}%) | orig==ws*1.5: ${m15} (${(m15/tot*100).toFixed(1)}%)`);
process.exit(0);
