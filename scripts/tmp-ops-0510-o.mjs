import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const { data: t } = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,sd_product_id').ilike('name','%【販売終了】%').eq('status','active').order('id');
const nc = (t||[]).filter(x => !x.sd_last_checked_at);
const ck = (t||[]).filter(x => x.sd_last_checked_at);
console.log(`販売終了 active ${t?.length} | 관측됨 ${ck.length} | 미관측 ${nc.length}`);
console.log('미관측 ids:', nc.map(x=>x.id).join(','));
console.log('관측됨 ids:', ck.map(x=>x.id).join(','));
console.log('\n관측됐는데 active인 것 (자동전환 미도달):');
ck.forEach(x => console.log(`  ${x.id} stock=${x.stock} sd=${x.sd_product_id} checked=${String(x.sd_last_checked_at).slice(0,16)} ${String(x.name).slice(0,40)}`));
// 4478 notifications duplicate check across all types
const { data: n } = await db.from('notifications').select('id,type,payload,created_at').gte('created_at','2026-11-28T19:10:00Z').lt('created_at','2026-11-28T20:10:00Z');
const cnt = {};
for (const x of n||[]) { const k = x.payload?.productId + '|' + x.type; cnt[k] = (cnt[k]||0)+1; }
const dups = Object.entries(cnt).filter(([,v]) => v > 1 && !String(Object.keys(cnt)).includes(''));
console.log('\nnotification distinct (product,type) pairs:', Object.keys(cnt).length, 'rows', n?.length);
// expected: price_up rows per product
const { data: ch } = await db.from('sd_product_changes').select('product_id,change_type').gte('created_at','2026-11-28T19:10:00Z').lt('created_at','2026-11-28T20:10:00Z');
const exp = {};
for (const r of ch||[]) { const k = r.product_id + '|' + (r.change_type === 'price_up' ? 'product_price_change' : 'product_sold_out'); exp[k] = (exp[k]||0)+1; }
let mism = [];
for (const k of new Set([...Object.keys(exp), ...Object.keys(cnt)])) if ((exp[k]||0) !== (cnt[k]||0)) mism.push(`${k}: db=${exp[k]||0} notif=${cnt[k]||0}`);
console.log('mismatches:', mism.length ? mism.join(' | ') : 'none — 1:1 exact');
