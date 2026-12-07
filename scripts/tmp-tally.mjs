import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const { data, error } = await db.from('products_admin').select('id,name,status,sd_product_id,jan,set_options').in('id', [1272,1324,1334,1377,1383,1384,1387,1639,2195,2201,2257,2284,2285,2302,2472,2688,3129,3322,3363,3453,3480,3617,3653,3693,3694,3699,3700,3822,3823,3824,3854,4154,4455,4500,4501,4502,4503,4597,4598,4599,4600,4602,4603,4675,4721,4775,5049,5133]).order('id');
if (error) throw new Error(error.message);
const brand = new Map();
for (const p of data) {
  const m = p.name.match(/^【[^】]*】【([^】]+)】/) || p.name.match(/【([^】]+)】/);
  const b = m ? m[1] : '?';
  if (!brand.has(b)) brand.set(b, []);
  brand.get(b).push(p.id);
}
console.log('manufacturer tally over 48 listing-ended:');
for (const [b, ids] of [...brand.entries()].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${b}\t${ids.length}\t${ids.join(',')}`);
console.log('\n48 =', data.length);
