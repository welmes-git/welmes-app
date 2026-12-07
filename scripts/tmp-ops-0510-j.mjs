import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const CUT = '2026-11-28T20:04:51.470Z';
const W = new Date(Date.parse(CUT) - 86400000).toISOString();
const { data } = await db.from('sd_product_changes').select('product_id,old_value,new_value,created_at').gte('created_at', W).lt('created_at', CUT).eq('change_type','price_up');
const rows = (data||[]).map(r => ({ id: r.product_id, opt: r.new_value?.option, so: r.old_value?.source, sn: r.new_value?.source, wo: r.old_value?.wholesale, wn: r.new_value?.wholesale }));
const byP = {};
for (const r of rows) { const s = r.sn / r.so, w = r.wn / r.wo; if (s >= 1.10 || w >= 1.10) (byP[r.id] ||= []).push({ ...r, s, w }); }
console.log('10%+ products', Object.keys(byP).length, 'rows', Object.values(byP).flat().length);
for (const [id, rs] of Object.entries(byP)) console.log(`  ${id} n=${rs.length} src%=${rs.map(r=>((r.s-1)*100).toFixed(2)).join('/')} whole%=${rs.map(r=>((r.w-1)*100).toFixed(2)).join('/')}`);
const { data: vp } = await db.from('products_admin').select('id,name,sd_product_id,set_options,created_at,sd_last_checked_at').in('id', Object.keys(byP).map(Number));
console.log('\ndetails:');
(vp||[]).sort((x,y)=>x.id-y.id).forEach(p => console.log(`  ${p.id} opt=${(p.set_options||[]).length} created=${String(p.created_at).slice(0,10)} checked=${String(p.sd_last_checked_at).slice(0,16)} ${String(p.name).slice(0,40)}`));
// 4404-4408 detail
const { data: vape } = await db.from('products_admin').select('id,name,sd_product_id,set_options,created_at,sd_last_checked_at,status,stock').gte('id',4404).lte('id',4408);
console.log('\n4404-4408:');
(vape||[]).forEach(p => console.log(`  ${p.id} sd=${p.sd_product_id} opt=${(p.set_options||[]).length} ${p.status}/${p.stock} created=${String(p.created_at).slice(0,10)} checked=${String(p.sd_last_checked_at).slice(0,19)} ${String(p.name).slice(0,52)}`));
const { data: h } = await db.from('sd_product_changes').select('product_id').in('product_id',[4404,4405,4406,4407,4408]);
console.log('  history rows total:', h?.length);
