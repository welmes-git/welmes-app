import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

const n = p => Array.isArray(p.set_options) ? p.set_options.length : 0;

console.log('=== DAV: consumed vs live duplicate (JAN / sd id) ===');
const ids = [3593, 3594, 3609, 3610, 3611, 3614, 3615, 3616, 3617, 3618, 3619, 3620, 3621, 3622, 3623, 3624, 3625, 3626, 3627, 3628, 3592, 3595, 3596, 3597];
const dead = (await db.from('products_admin').select('id,name,status,stock,jan,sd_product_id,created_at').in('id', ids).order('id')).data || [];
for (const p of dead) console.log(p.id, p.status, 'stock', p.stock, 'jan', p.jan, 'sd', p.sd_product_id, 'created', String(p.created_at).slice(0, 10), String(p.name).replace(/^【[^】]*】/, '').slice(0, 42));

console.log('\n--- live 5890-5911 ---');
const live = (await db.from('products_admin').select('id,name,status,stock,jan,sd_product_id,created_at').gte('id', 5890).lte('id', 5911).order('id')).data || [];
for (const p of live) console.log(p.id, p.status, 'stock', p.stock, 'jan', p.jan, 'sd', p.sd_product_id, 'created', String(p.created_at).slice(0, 10), String(p.name).slice(0, 44));

const deadJan = new Set(dead.map(p => p.jan).filter(Boolean));
const liveJan = new Set(live.map(p => p.jan).filter(Boolean));
const both = [...deadJan].filter(j => liveJan.has(j));
console.log(`\nJAN overlap: dead ${deadJan.size} live ${liveJan.size} common ${both.length} ${JSON.stringify(both)}`);
const deadSd = new Set(dead.map(p => p.sd_product_id).filter(Boolean));
const liveSd = new Set(live.map(p => p.sd_product_id).filter(Boolean));
console.log(`SD-id overlap: ${[...deadSd].filter(s => liveSd.has(s)).length}`);

console.log('\n=== 24h outflow arithmetic ===');
const now = Date.now();
const cutNow = new Date(now - 86400000);
const cutPrev = new Date(Date.parse('2026-11-27T19:25:00Z') - 86400000);
let out = [], pg = 0;
while (true) {
  const q = await db.from('sd_product_changes').select('id,change_type,created_at')
    .gte('created_at', cutPrev.toISOString()).lt('created_at', cutNow.toISOString())
    .order('id').range(pg * 1000, pg * 1000 + 999);
  out.push(...(q.data || []));
  if ((q.data || []).length < 1000) break;
  pg++;
}
console.log(`outflow window [${cutPrev.toISOString()}, ${cutNow.toISOString()}) rows ${out.length} up ${out.filter(r => r.change_type === 'price_up').length} so ${out.filter(r => r.change_type === 'sold_out').length}`);

let inw = [], pg2 = 0;
while (true) {
  const q = await db.from('sd_product_changes').select('id,change_type,created_at')
    .gte('created_at', '2026-11-27T19:25:00Z').lte('created_at', cutNow.toISOString())
    .order('id').range(pg2 * 1000, pg2 * 1000 + 999);
  inw.push(...(q.data || []));
  if ((q.data || []).length < 1000) break;
  pg2++;
}
console.log(`inflow (19:25Z -> cutoff) rows ${inw.length} up ${inw.filter(r => r.change_type === 'price_up').length} so ${inw.filter(r => r.change_type === 'sold_out').length}`);
console.log(`calc: 2217 - ${out.length} + ${inw.length} = ${2217 - out.length + inw.length}`);

console.log('\n=== 3653 no_sets recheck target ===');
const p3653 = (await db.from('products_admin').select('id,name,status,stock,jan,sd_product_id,set_options,sd_last_checked_at').in('id', [3653, 3654, 3652]).order('id')).data || [];
for (const p of p3653) console.log(p.id, p.status, p.stock, 'opts', n(p), p.sd_product_id, String(p.name).slice(0, 44));

console.log('\n=== 3721/3722 vector ===');
const v = (await db.from('sd_product_changes').select('product_id,old_value,new_value,created_at').in('product_id', [3721, 3722]).eq('change_type', 'price_up').order('id')).data || [];
for (const r of v) console.log(r.product_id, r.old_value.option, r.old_value.source, '->', r.new_value.source, r.old_value.wholesale, '->', r.new_value.wholesale, ((r.new_value.source / r.old_value.source - 1) * 100).toFixed(3) + '%', r.created_at);

console.log('\n=== 3735 / 3743 ロート UV ===');
const uv = (await db.from('sd_product_changes').select('product_id,old_value,new_value,created_at').in('product_id', [3735, 3743, 3773]).order('id')).data || [];
for (const r of uv) console.log(r.product_id, r.change_type || 'price_up', r.old_value.option || '', r.old_value.source, '->', r.new_value.source, ((r.new_value.source / r.old_value.source - 1) * 100).toFixed(2) + '%', r.created_at);
