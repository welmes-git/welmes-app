import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const CUT = '2026-11-28T20:04:51.470Z';
const W = new Date(Date.parse(CUT) - 86400000).toISOString();
const { data } = await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at')
  .eq('product_id', 4148).gte('created_at', W).lt('created_at', CUT);
console.log('4148 rows in window', JSON.stringify(data, null, 0));
const { data: all } = await db.from('sd_product_changes').select('product_id,old_value,new_value,created_at').eq('change_type','price_up').gte('created_at', W).lt('created_at', CUT);
const big = {};
for (const r of all) {
  const s = r.new_value?.source / r.old_value?.source, w = r.new_value?.wholesale / r.old_value?.wholesale;
  if ((s >= 1.10) || (w >= 1.10)) (big[r.product_id] ||= []).push([r.new_value?.option, (s*100-100).toFixed(2), (w*100-100).toFixed(2)]);
}
console.log('10%+ products', Object.keys(big).length, 'rows', Object.values(big).flat().length);
console.log(JSON.stringify(big));
