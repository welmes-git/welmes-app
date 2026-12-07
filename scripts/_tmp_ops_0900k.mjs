// READ-ONLY — sold_out 64 분해 확정
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const SINCE = '2026-11-28T00:09:23.059Z';
const rows = []; let cur = null;
for (let g = 0; g < 60; g++) {
  let q = db.from('sd_product_changes').select('id,product_id,change_type,created_at')
    .gte('created_at', SINCE).order('id', { ascending: true }).limit(1000);
  if (cur !== null) q = q.gt('id', cur);
  const { data, error } = await q; if (error) throw new Error(JSON.stringify(error));
  rows.push(...data); if (data.length < 1000) break; cur = data[data.length - 1].id;
}
const soIds = [...new Set(rows.filter(r => r.change_type === 'sold_out').map(r => r.product_id))].filter(x => Number.isInteger(x));
console.log('SOLDOUT_UNIQUE', soIds.length);
const info = {};
for (let i = 0; i < soIds.length; i += 100) {
  const { data, error } = await db.from('products_admin').select('id,name,status,stock').in('id', soIds.slice(i, i + 100));
  if (error) { console.log('ERR', JSON.stringify(error)); continue; }
  for (const p of (data || [])) info[p.id] = p;
}
const term = soIds.filter(i => (info[i]?.name || '').includes('【販売終了】'));
const real = soIds.filter(i => info[i] && !(info[i].name || '').includes('【販売終了】'));
const missing = soIds.filter(i => !info[i]);
const active = soIds.filter(i => info[i]?.status === 'active');
const stockNotZero = soIds.filter(i => info[i] && info[i].stock !== 0);
console.log(JSON.stringify({
  unique: soIds.length, terminated: term.length, real: real.length, missing: missing.length,
  stillActive: active.length, stillActiveIds: active, stockNotZero: stockNotZero.length, stockNotZeroIds: stockNotZero,
  terminatedIds: term.sort((a, b) => a - b),
}));
