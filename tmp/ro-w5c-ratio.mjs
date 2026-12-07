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

const ids = [1050, 1123, 1140, 1046, 1069, 1139, 1138, 1109, 1045, 1041, 1059, 1060, 1066];
const { data: ch } = await db.from('sd_product_changes')
  .select('product_id,created_at,old_value,new_value')
  .in('product_id', ids).eq('change_type', 'price_up').order('created_at');
const { data: prods } = await db.from('products_admin').select('id,name,set_options').in('id', ids);
const pmap = new Map(prods.map(p => [p.id, p]));

console.log('pid   opt  src%    orig%   ratioOld ratioNew  판정');
for (const r of ch) {
  const p = pmap.get(r.product_id);
  const opts = typeof p.set_options === 'string' ? JSON.parse(p.set_options) : p.set_options;
  const o = (opts || []).find(x => x.id === r.new_value?.option);
  if (!o) continue;
  const srcRate = (r.new_value.source / r.old_value.source - 1) * 100;
  const origRate = (r.new_value.original / r.old_value.original - 1) * 100;
  const ratioOld = r.old_value.original / r.old_value.source;
  const ratioNew = r.new_value.original / r.new_value.source;
  const judge = Math.abs(srcRate - origRate) < 1.5 ? '가격표 개정(비율 유지)' : '상이';
  console.log(`${String(r.product_id).padEnd(5)} ${r.new_value.option.padEnd(3)} ${srcRate.toFixed(2).padStart(6)} ${origRate.toFixed(2).padStart(7)}  ${ratioOld.toFixed(3)}    ${ratioNew.toFixed(3)}    ${judge}`);
}
process.exit(0);
