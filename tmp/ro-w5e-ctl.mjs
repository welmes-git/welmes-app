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

// 대조군 4상품이 11-24에 이미 인상을 반영받았는지
const ctl = [951, 479, 857, 900];
const { data } = await db.from('sd_product_changes')
  .select('product_id,created_at,change_type,old_value,new_value')
  .in('product_id', ctl).order('created_at');
for (const r of data) {
  const rate = ((r.new_value.source / r.old_value.source - 1) * 100).toFixed(2);
  console.log(`#${r.product_id} ${r.created_at.slice(0,19)} ${r.change_type} ${r.new_value.option||''} ${r.old_value.source}->${r.new_value.source} +${rate}%`);
}

// 전체 상품 등록일 분포 (모두 09-29인지)
const { count } = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_product_id', 'is', null);
const { data: dates } = await db.from('products_admin')
  .select('created_at').not('sd_product_id', 'is', null).order('created_at').limit(1);
const { data: datesLate } = await db.from('products_admin')
  .select('created_at').not('sd_product_id', 'is', null).order('created_at', { ascending: false }).limit(1);
console.log('\nSD-linked products:', count, '| oldest created', dates?.[0]?.created_at, '| newest', datesLate?.[0]?.created_at);
process.exit(0);
