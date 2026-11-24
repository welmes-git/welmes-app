import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';

const [field, ...ids] = process.argv.slice(2);
const valid = field === 'jan' ? /^(?:\d{8}|\d{12,14})$/ : /^\d{1,12}$/;
if (!['jan', 'sd_product_id'].includes(field) || !ids.length || ids.length > 20 || !ids.every(id => valid.test(id))) {
  throw new Error('Use jan or sd_product_id followed by 1–20 exact identifiers');
}
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('WELMES 상품 조회 인증 실패');
const { data, error } = await db.from('products_admin').select('id,name,jan,sd_product_id,status,sd_last_checked_at').in(field, ids);
if (error) throw new Error('WELMES 상품 조회 실패');
console.log(JSON.stringify({ observedAt: new Date().toISOString(), field, ids, matches: data }));
