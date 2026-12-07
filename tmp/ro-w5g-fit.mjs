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

// 6~10% 대역이 '반올림 한계'인지: 1.0537 곱한 뒤 정수 반올림이 실제 값과 일치하는 비율
let exact = 0, near = 0, notFit = 0;
const fits = [];
for (const r of all) {
  const o = r.old_value.source, n = r.new_value.source;
  const rate = (n / o - 1) * 100;
  if (rate <= 6 || rate > 10) continue;
  const predicted = Math.round(o * 1.0537);
  const ok = Math.abs(predicted - n) <= 1;
  if (ok) exact++; else { notFit++; fits.push({ pid: r.product_id, opt: r.new_value.option, o, n, rate: rate.toFixed(2), predicted }); }
}
console.log(`6-10% rows: 반올림 설명됨 ${exact} / 설명 안 됨 ${notFit}`);
if (fits.length) for (const f of fits.slice(0, 10)) console.log('  ', JSON.stringify(f));

// 전체: 1.0537 예측이 맞는 행 수 (값이 큰 행만)
const big = all.filter(r => r.old_value.source >= 300);
const hit = big.filter(r => Math.abs(Math.round(r.old_value.source * 1.0537) - r.new_value.source) <= Math.max(1, r.old_value.source * 0.001)).length;
console.log(`\nold>=300 rows ${big.length} | 1.0537 예측 적중 ${hit} (${(hit / big.length * 100).toFixed(1)}%)`);

// 예측 실패 행 = 진짜 예외
const exc = big.filter(r => Math.abs(Math.round(r.old_value.source * 1.0537) - r.new_value.source) > Math.max(1, r.old_value.source * 0.001));
const excIds = [...new Set(exc.map(r => r.product_id))];
console.log('예측 실패 상품 수', excIds.length, ':', excIds.sort((a, b) => a - b).join(' '));
process.exit(0);
