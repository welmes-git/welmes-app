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

// 전체 테이블 최소/최대 시각 + 총 행수
const first = await db.from('sd_product_changes').select('created_at', { count: 'exact' })
  .order('created_at', { ascending: true }).limit(1);
const last = await db.from('sd_product_changes').select('created_at')
  .order('created_at', { ascending: false }).limit(1);
console.log('range', first.data?.[0]?.created_at, '->', last.data?.[0]?.created_at, 'rows', first.count);

const ids = [1045, 1046, 1050, 1069, 1053];
const { data, error } = await db.from('sd_product_changes')
  .select('product_id,change_type,created_at,old_value,new_value')
  .in('product_id', ids).order('created_at', { ascending: true }).limit(500);
if (error) throw new Error(error.message);

const byProduct = new Map();
for (const r of data) {
  if (!byProduct.has(r.product_id)) byProduct.set(r.product_id, []);
  byProduct.get(r.product_id).push(r);
}
for (const [pid, rows] of byProduct) {
  console.log(`\n### product ${pid} — ${rows.length} change rows`);
  for (const r of rows) {
    const o = r.old_value || {}, n = r.new_value || {};
    const pct = (o.source && n.source) ? ((n.source / o.source - 1) * 100).toFixed(2) + '%' : '';
    console.log(`  ${r.created_at} ${r.change_type} ${o.option || ''} src ${o.source}->${n.source} ${pct}`);
  }
}
process.exit(0);
