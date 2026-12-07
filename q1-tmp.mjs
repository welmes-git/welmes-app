import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './scripts/lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login');
const since = new Date(Date.now() - 86400000).toISOString();
let all = [], from = 0;
while (true) {
  const r = await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value', { count: 'exact' })
    .gte('created_at', since).order('created_at', { ascending: false }).range(from, from + 999);
  if (r.error) throw new Error(r.error.message);
  all.push(...r.data);
  if (all.length >= r.count) { var total = r.count; break; }
  from += 1000;
}
console.log(JSON.stringify({ since, total, fetched: all.length }));
const byType = {};
for (const c of all) byType[c.change_type] = (byType[c.change_type] || 0) + 1;
console.log(JSON.stringify(byType));
// window by hour buckets
const buckets = {};
for (const c of all) { const h = c.created_at.slice(0,13); buckets[h] = (buckets[h]||0)+1; }
console.log(JSON.stringify(buckets, null, 0));
import { writeFileSync } from 'node:fs';
writeFileSync('/tmp/changes.json', JSON.stringify(all));
