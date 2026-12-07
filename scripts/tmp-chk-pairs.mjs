import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const ids = [1324, 5783, 2284, 5788, 2285, 1334, 5770, 1639, 5852, 1646, 5771, 3822, 2415, 2416];
const { data, error } = await db.from('products_admin').select('id,name,jan,sd_product_id,status,stock,sd_wholesale_price,wholesale_price,set_options,sd_last_checked_at').in('id', ids).order('id');
if (error) throw new Error(error.message);
for (const p of data) {
  const s1 = (p.set_options || []).find(o => o.id === 'S1') || (p.set_options || [])[0];
  console.log(`\n[${p.id}] sd=${p.sd_product_id} ${p.status}/${p.stock} jan=${p.jan} sd_wh=¥${p.sd_wholesale_price} wh=¥${p.wholesale_price} checked=${(p.sd_last_checked_at||'never').slice(0,16)}`);
  console.log(`   ${p.name}`);
  console.log(`   sets=${(p.set_options||[]).length} ${(p.set_options||[]).map(o=>`${o.id}:${o.unitsPerSet}pt/¥${o.wholesalePrice}/src¥${o.sourcePrice}`).join(' ')}`);
}
