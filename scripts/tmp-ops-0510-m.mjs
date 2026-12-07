import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const CUT = '2026-11-28T20:04:51.470Z';
const W = new Date(Date.parse(CUT) - 86400000).toISOString();
const rows = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('sd_product_changes')
    .select('id,product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', W).lt('created_at', CUT)
    .order('id', { ascending: true }).range(from, from + 999);
  if (error) throw new Error(error.message);
  rows.push(...(data || []));
  if (!data || data.length < 1000) break;
}
const up = rows.filter(r => r.change_type === 'price_up');
const so = rows.filter(r => r.change_type === 'sold_out');
console.log(`window total ${rows.length} = price_up ${up.length} + sold_out ${so.length}`);
const big = {};
for (const r of up) {
  const s = r.new_value?.source / r.old_value?.source, w = r.new_value?.wholesale / r.old_value?.wholesale;
  if ((s >= 1.10) || (w >= 1.10)) (big[r.product_id] ||= []).push([r.new_value?.option, +((s-1)*100).toFixed(2), +((w-1)*100).toFixed(2)]);
}
const ids = Object.keys(big).map(Number);
const { data: ps } = await db.from('products_admin').select('id,name,set_options,created_at,sd_last_checked_at').in('id', ids);
const m = new Map((ps||[]).map(p => [p.id, p]));
console.log(`10%+ products ${ids.length} rows ${Object.values(big).flat().length}`);
ids.sort((x,y)=>x-y).forEach(id => {
  const p = m.get(id);
  console.log(`  ${id} n=${big[id].length} src%=${big[id].map(v=>v[1]).join('/')} whole%=${big[id].map(v=>v[2]).join('/')} opt=${(p?.set_options||[]).length} created=${String(p?.created_at).slice(0,10)} ${String(p?.name).slice(0,34)}`);
});
// ratio distribution
const ws = up.map(r => r.new_value.wholesale / r.old_value.wholesale);
const band = ws.filter(v => v >= 1.053 && v <= 1.058).length;
console.log(`\nwhole ratio: min ${Math.min(...ws).toFixed(6)} med ${ws.slice().sort((x,y)=>x-y)[Math.floor(ws.length/2)].toFixed(6)} max ${Math.max(...ws).toFixed(6)} | 1.053~1.058 ${band}/${ws.length} = ${(band/ws.length*100).toFixed(2)}%`);
const src = up.map(r => r.new_value.source / r.old_value.source);
console.log(`source ratio: min ${Math.min(...src).toFixed(6)} max ${Math.max(...src).toFixed(6)} | below 1/0.95 ${src.filter(v => v < 1/0.95 - 1e-9).length}`);
let vb = 0;
for (const r of up) { if (Math.round(r.new_value.source*1.25) !== r.new_value.wholesale) vb++; if (Math.round(r.new_value.wholesale*1.5) !== r.new_value.original) vb++; }
console.log(`value violations ${vb} of ${up.length*2}`);
