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

const ids = [1045, 1046, 1050, 1069, 1053, 1040, 1041];
const { data, error } = await db.from('products_admin')
  .select('id,created_at,updated_at,sd_last_checked_at,status,stock').in('id', ids);
if (error) throw new Error(error.message);
for (const r of data.sort((a,b)=>a.id-b.id)) {
  console.log(JSON.stringify(r));
}

// 1050 계열이 몇 개월 묵은 값인지: 변경 이력 첫 등장 확인
const { data: anyRows } = await db.from('sd_product_changes')
  .select('created_at').in('product_id', ids).order('created_at').limit(5);
console.log('first change rows for these ids:', JSON.stringify(anyRows));

// 전체 상품 created_at 분포 (최근 가입 대역)
const { count } = await db.from('products_admin').select('id', { count: 'exact', head: true });
console.log('total products', count);
process.exit(0);
