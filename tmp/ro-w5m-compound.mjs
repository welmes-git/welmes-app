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

const M = 1.0537;
const LN = Math.log(M);
const hi = [1050, 1123, 1140, 1046, 1069, 1139, 1138, 1109];
const rows = all.filter(r => hi.includes(r.product_id)).sort((a,b)=>a.product_id-b.product_id || a.created_at.localeCompare(b.created_at));

console.log('pid   opt  old->new      ratio    impliedN  |  N=2(+11.0%) N=3(+17.0%) N=4(+23.3%) N=5(+29.9%)');
for (const r of rows) {
  const ratio = r.new_value.source / r.old_value.source;
  const n = Math.log(ratio) / LN;
  console.log(`${String(r.product_id).padEnd(5)} ${String(r.new_value.option).padEnd(3)} ${String(r.old_value.source).padStart(6)}->${String(r.new_value.source).padStart(6)}  ${ratio.toFixed(4)}  ${n.toFixed(2)}`);
}

// 상품별 implied N 의 옵션 간 일치도
const byP = new Map();
for (const r of rows) {
  const n = Math.log(r.new_value.source / r.old_value.source) / LN;
  if (!byP.has(r.product_id)) byP.set(r.product_id, []);
  byP.get(r.product_id).push(n);
}
console.log('\nproduct: implied N per option (std dev)');
for (const [pid, ns] of byP) {
  const mean = ns.reduce((a,b)=>a+b,0)/ns.length;
  const sd = Math.sqrt(ns.reduce((s,x)=>s+(x-mean)**2,0)/ns.length);
  console.log(`  #${pid}: ${ns.map(n=>n.toFixed(2)).join(', ')} | mean ${mean.toFixed(2)} sd ${sd.toFixed(3)}`);
}
process.exit(0);
