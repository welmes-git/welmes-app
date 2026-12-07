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

const hi = [1050, 1123, 1140, 1046, 1069, 1139, 1138, 1109];
const mid = [1045, 1041, 1059, 1060, 1066];
const { data } = await db.from('products_admin')
  .select('id,name,sd_product_id,created_at,status,stock,set_options').in('id', [...hi, ...mid]);

for (const r of data.sort((a,b)=>a.sd_product_id?.localeCompare(b.sd_product_id))) {
  const group = hi.includes(r.id) ? '>10%' : '5%';
  const opts = typeof r.set_options === 'string' ? JSON.parse(r.set_options) : r.set_options;
  console.log(`[${group}] #${r.id} sd=${r.sd_product_id} ${r.name?.slice(0,44)} | opts=${opts?.length} | created=${r.created_at?.slice(0,10)}`);
}
process.exit(0);
