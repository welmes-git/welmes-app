// READ-ONLY — 08:00 보고의 10%↑ 집계 재검증 (그 시점 창 기준)
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

async function big10(since, label) {
  const rows = []; let cur = null;
  for (let g = 0; g < 60; g++) {
    let q = db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value')
      .gte('created_at', since).order('id', { ascending: true }).limit(1000);
    if (cur !== null) q = q.gt('id', cur);
    const { data, error } = await q; if (error) throw new Error(JSON.stringify(error));
    rows.push(...data); if (data.length < 1000) break; cur = data[data.length - 1].id;
  }
  const pu = rows.filter(r => r.change_type === 'price_up');
  const big = pu.filter(r => (+r.new_value.source / +r.old_value.source - 1) * 100 >= 10);
  const pids = [...new Set(big.map(r => r.product_id))];
  console.log(label, JSON.stringify({
    since, windowTotal: rows.length, price_up: pu.length,
    bigRows: big.length, bigProducts: pids.length, pids: pids.sort((a, b) => a - b),
  }));
}
await big10('2026-11-27T23:07:28.612Z', 'AS_OF_0807'); // 08:00 보고가 쓴 --supply since
await big10('2026-11-28T00:22:41.975Z', 'AS_OF_0900'); // 이번 창
