import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const ids = [2651,2762,2763,2700,2744,2756,2691,2703,2732,2492,2495,2496,2557,2690,2695,2750];
const { data, error } = await db.from('products_admin').select('id,name,status,stock,sd_product_id,jan,set_options,sd_wholesale_price,sd_last_checked_at').in('id', ids).order('id');
if (error) throw new Error(error.message);
for (const p of data) console.log(`${p.id}\tsd=${p.sd_product_id}\t${p.status}/${p.stock}\tjan=${p.jan}\tsets=${(p.set_options||[]).map(o=>o.id).join(',')}\t${p.name}`);
// 極潤 line
const { data: j } = await db.from('products_admin').select('id,name,status,stock,sd_product_id').ilike('name', '%極潤%').order('id');
console.log('\n極潤 line:', j.length);
for (const p of j) console.log(`  ${p.id}\tsd=${p.sd_product_id}\t${p.status}/${p.stock}\t${p.name}`);
const { data: h } = await db.from('products_admin').select('id,name,status,stock,sd_product_id').ilike('name', '%h&s%').order('id');
console.log('\nh&s line:', h.length);
for (const p of h) console.log(`  ${p.id}\tsd=${p.sd_product_id}\t${p.status}/${p.stock}\t${p.name}`);
