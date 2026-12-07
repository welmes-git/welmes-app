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

all.sort((a,b)=> new Date(a.created_at) - new Date(b.created_at));
console.log('earliest price_up:', all[0].created_at, '| latest:', all[all.length-1].created_at);
console.log('rows', all.length, '| distinct products', new Set(all.map(r=>r.product_id)).size);

// 11-24 이후만
const recent = all.filter(r => r.created_at >= '2026-11-24');
console.log('\n11-24 이후 rows', recent.length, 'products', new Set(recent.map(r=>r.product_id)).size);
const days = {};
for (const r of recent) { const d = r.created_at.slice(0,10); days[d] = (days[d]||0)+1; }
console.log('by day', JSON.stringify(days));

// 1.0537 배율(±1%p) 적용 행 vs 예외
const big = recent.filter(r => r.old_value.source >= 300);
const std = big.filter(r => Math.abs(r.new_value.source / r.old_value.source / 1.0537 - 1) <= 0.01);
console.log('\n11-24 이후 old>=300:', big.length, '| 표준배율(±1%p) 내:', std.length, `(${(std.length/big.length*100).toFixed(1)}%)`);
console.log('예외 rows:', big.length - std.length, '| 예외 products:', new Set(big.filter(r => Math.abs(r.new_value.source/r.old_value.source/1.0537-1) > 0.01).map(r=>r.product_id)).size);
process.exit(0);
