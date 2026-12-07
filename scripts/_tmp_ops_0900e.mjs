// READ-ONLY — 커버리지 정밀 재계산 + 09:10 대역 last_checked 확인
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed: ' + auth.error.message);

const c = async (fn) => { const { count, error } = await fn(db.from('products_admin').select('id', { count: 'exact', head: true })); if (error) throw new Error(JSON.stringify(error)); return count; };
const linked = await c(q => q.not('sd_product_id', 'is', null));
const linkedChecked = await c(q => q.not('sd_product_id', 'is', null).not('sd_last_checked_at', 'is', null));
const linkedNull = await c(q => q.not('sd_product_id', 'is', null).is('sd_last_checked_at', null));
const allChecked = await c(q => q.not('sd_last_checked_at', 'is', null));
const checkedSince = await c(q => q.gte('sd_last_checked_at', '2026-11-29T00:10:00Z'));
const checked0810 = await c(q => q.gte('sd_last_checked_at', '2026-11-28T23:10:00Z').lt('sd_last_checked_at', '2026-11-29T00:10:00Z'));
console.log('COVERAGE_PRECISE', JSON.stringify({ linked, linkedChecked, linkedNull, allChecked, coveragePct: +(linkedChecked / linked * 100).toFixed(2), checkedSince0910: checkedSince, checked0810 }));

// band 4663-4702: any still NULL?
const { data: band } = await db.from('products_admin').select('id,sd_last_checked_at,sd_product_id').gte('id', 4663).lte('id', 4702);
console.log('BAND_NULLS', JSON.stringify(band.filter(p => !p.sd_last_checked_at).map(p => p.id)));

// today's hour buckets over full day (proof of no data loss)
const { data: day } = await db.from('sd_product_changes').select('change_type,created_at')
  .gte('created_at', '2026-11-28T15:00:00Z').lt('created_at', '2026-11-29T00:30:00Z');
const b = {};
for (const r of day) {
  const k = new Date(new Date(r.created_at).getTime() + 9 * 3600_000).toISOString().slice(0, 13);
  b[k] = b[k] || { t: 0, p: 0, s: 0 }; b[k].t++; b[k][r.change_type === 'price_up' ? 'p' : 's']++;
}
const keys = Object.keys(b).sort();
console.log('DAY_HOURS', JSON.stringify(keys.map(k => [k.slice(11), b[k].t, b[k].p, b[k].s])));
console.log('HOUR_GAPS', JSON.stringify({ hours: keys.length, expectedFrom0to9: keys.filter(k => k.slice(11) <= '09').length }));

// 4675 history
const { data: h4675 } = await db.from('sd_product_changes').select('id,change_type,created_at').eq('product_id', 4675).order('id');
console.log('HIST_4675', JSON.stringify(h4675));
