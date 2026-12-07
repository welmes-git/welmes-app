// READ-ONLY — 확정 검증: 커버리지 기준선·09시 정확 집계·K10/K11 노출
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const c = async (fn) => { const { count, error } = await fn(db.from('products_admin').select('id', { count: 'exact', head: true })); if (error) throw new Error(JSON.stringify(error)); return count; };

// (a) coverage baseline: linked + checked before 07:10 run
const before0710 = await c(q => q.not('sd_product_id', 'is', null).not('sd_last_checked_at', 'is', null).lt('sd_last_checked_at', '2026-11-28T22:10:00Z'));
const before0810 = await c(q => q.not('sd_product_id', 'is', null).not('sd_last_checked_at', 'is', null).lt('sd_last_checked_at', '2026-11-28T23:10:00Z'));
const before0910 = await c(q => q.not('sd_product_id', 'is', null).not('sd_last_checked_at', 'is', null).lt('sd_last_checked_at', '2026-11-29T00:10:00Z'));
console.log('COV_STEPS', JSON.stringify({ before0710, after0710: before0810, after0810: before0910, now: await c(q => q.not('sd_product_id', 'is', null).not('sd_last_checked_at', 'is', null)) }));

// (b) exact counts per JST hour today, id-ordered full pagination
const rows = []; let cur = null;
for (let g = 0; g < 40; g++) {
  let q = db.from('sd_product_changes').select('id,change_type,created_at')
    .gte('created_at', '2026-11-28T15:00:00Z').order('id', { ascending: true }).limit(1000);
  if (cur !== null) q = q.gt('id', cur);
  const { data, error } = await q; if (error) throw new Error(JSON.stringify(error));
  rows.push(...data); if (data.length < 1000) break; cur = data[data.length - 1].id;
}
const b = {};
for (const r of rows) {
  const k = new Date(new Date(r.created_at).getTime() + 9 * 3600_000).toISOString().slice(11, 13);
  b[k] = b[k] || { t: 0, p: 0, s: 0 }; b[k].t++; b[k][r.change_type === 'price_up' ? 'p' : 's']++;
}
console.log('DAY_HOURS_EXACT', JSON.stringify({ total: rows.length, byHour: b }));

// (c) K10: 販売終了 + active, split by last_checked null/not null
const termActive = await c(q => q.ilike('name', '%【販売終了】%').eq('status', 'active'));
const termActiveNull = await c(q => q.ilike('name', '%【販売終了】%').eq('status', 'active').is('sd_last_checked_at', null));
const termAll = await c(q => q.ilike('name', '%【販売終了】%'));
console.log('K11', JSON.stringify({ termAll, termActive, termActiveNeverChecked: termActiveNull, termActiveChecked: termActive - termActiveNull }));

// (d) 4675 record
const { data: p4675 } = await db.from('products_admin').select('id,name,status,stock,sd_product_id,sd_last_checked_at,set_options').eq('id', 4675);
console.log('P4675', JSON.stringify(p4675?.map(p => ({ id: p.id, name: p.name, status: p.status, stock: p.stock, sd: p.sd_product_id, checked: p.sd_last_checked_at, opts: (p.set_options || []).length }))));

// (e) 4697 / 4665 options
const { data: so2 } = await db.from('products_admin').select('id,name,status,stock,set_options').in('id', [4665, 4697]);
console.log('SO2', JSON.stringify(so2?.map(p => ({ id: p.id, status: p.status, stock: p.stock, opts: (p.set_options || []).length, name: p.name }))));
