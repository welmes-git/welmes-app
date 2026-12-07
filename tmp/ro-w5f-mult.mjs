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

// 단가가 큰 행만 (반올림 영향 배제): old source >= 1000
const big = all.filter(r => r.old_value?.source >= 1000)
  .map(r => ({ ratio: r.new_value.source / r.old_value.source, pid: r.product_id, opt: r.new_value.option }));
console.log('rows with old source >= 1000:', big.length);

const hist = new Map();
for (const b of big) {
  const k = (b.ratio).toFixed(3);
  hist.set(k, (hist.get(k) || 0) + 1);
}
console.log('ratio distribution (3dp):');
for (const [k, v] of [...hist.entries()].sort()) console.log(`  x${k}  ${v}`);
const ratios = big.map(b => b.ratio).sort((a,b)=>a-b);
console.log('min', ratios[0]?.toFixed(4), 'median', ratios[Math.floor(ratios.length/2)]?.toFixed(4), 'max', ratios.at(-1)?.toFixed(4));

// 5% 그룹만 (>=10% 제외) 로 다시
const small = big.filter(b => b.ratio < 1.10);
const r2 = small.map(b => b.ratio).sort((a,b)=>a-b);
console.log('\n<=10% rows', small.length, 'min', r2[0]?.toFixed(4), 'median', r2[Math.floor(r2.length/2)]?.toFixed(4), 'max', r2.at(-1)?.toFixed(4));
process.exit(0);
