import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const optN = so => Array.isArray(so) ? so.length : 0;
const CUT = '2026-11-28T20:30:00Z';
const W = new Date(Date.parse(CUT) - 86400000).toISOString();
const PREV_CUT = '2026-11-28T17:03:23.985Z';
const OUT_S = '2026-11-27T17:03:23.985Z';

async function rows(f, t) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('sd_product_changes')
      .select('id,product_id,change_type,old_value,new_value,created_at')
      .gte('created_at', f).lt('created_at', t).order('id', { ascending: true }).range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}
const win = await rows(W, CUT);
const up = win.filter(r => r.change_type === 'price_up');
const so = win.filter(r => r.change_type === 'sold_out');
console.log(`WINDOW ${W} ~ ${CUT}`);
console.log(`  total ${win.length} = price_up ${up.length} + sold_out ${so.length} (diff ${win.length - up.length - so.length})`);

const outR = await rows(OUT_S, W);
const inR = await rows(PREV_CUT, W);
const f = r => `${r.length} (up ${r.filter(x => x.change_type === 'price_up').length}/so ${r.filter(x => x.change_type === 'sold_out').length})`;
console.log(`  outflow ${OUT_S} ~ ${W}: ${f(outR)}`);
console.log(`  inflow ${PREV_CUT} ~ ${W}: ${f(inR)}`);
console.log(`  2112 - ${outR.length} + ${inR.length} = ${2112 - outR.length + inR.length}`);

const ids = [...new Set(so.map(r => r.product_id))].sort((x, y) => x - y);
const { data: ps } = await db.from('products_admin').select('id,name,status,stock,set_options').in('id', ids);
const m = new Map((ps || []).map(p => [p.id, p]));
const term = ids.filter(i => String(m.get(i)?.name || '').includes('【販売終了】'));
const real = ids.filter(i => !String(m.get(i)?.name || '').includes('【販売終了】'));
console.log(`  ⛔ ${ids.length} = 게재종료 ${term.length} + 실제소진 ${real.length} | mismatch ${ids.filter(i => m.get(i)?.status !== 'inactive' || m.get(i)?.stock !== 0).length}`);
console.log(`  게재종료: ${term.join(',')}`);

const ws = up.map(r => r.new_value.wholesale / r.old_value.wholesale);
const ss = up.map(r => r.new_value.source / r.old_value.source);
const band = ws.filter(v => v >= 1.053 && v <= 1.058).length;
const med = ws.slice().sort((x, y) => x - y)[Math.floor(ws.length / 2)];
console.log(`  ratio whole min ${Math.min(...ws).toFixed(6)} med ${med.toFixed(6)} max ${Math.max(...ws).toFixed(6)} | 1.053~1.058 ${band}/${ws.length}=${(band/ws.length*100).toFixed(2)}%`);
console.log(`  ratio src min ${Math.min(...ss).toFixed(6)} max ${Math.max(...ss).toFixed(6)} | below 1/0.95 ${ss.filter(v => v < 1/0.95 - 1e-9).length}`);
let vb = 0; for (const r of up) { if (Math.round(r.new_value.source*1.25) !== r.new_value.wholesale) vb++; if (Math.round(r.new_value.wholesale*1.5) !== r.new_value.original) vb++; }
console.log(`  value violations ${vb} of ${up.length*2}`);

const big = {}; for (const r of up) { const s = r.new_value.source/r.old_value.source, w = r.new_value.wholesale/r.old_value.wholesale; if (s>=1.10||w>=1.10) (big[r.product_id] ||= []).push(((w-1)*100).toFixed(2)); }
console.log(`  10%+ products ${Object.keys(big).length} rows ${Object.values(big).flat().length}`);
for (const [id, v] of Object.entries(big)) console.log(`    ${id} n=${v.length} ${v.join('/')}`);

// 4463-4468 verification vs log
const { data: v15 } = await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('product_id',4463).lte('product_id',4468).gte('created_at','2026-11-28T19:10:00Z').lt('created_at','2026-11-28T20:10:00Z');
console.log(`  4463-4468 rows in 04:10: ${v15?.length} (up ${v15?.filter(r=>r.change_type==='price_up').length}/so ${v15?.filter(r=>r.change_type==='sold_out').length})`);

const { count: checked } = await db.from('products_admin').select('id', { count: 'exact', head: true }).not('sd_last_checked_at', 'is', null).not('sd_product_id', 'is', null);
const { count: nullc } = await db.from('products_admin').select('id', { count: 'exact', head: true }).is('sd_last_checked_at', null).not('sd_product_id', 'is', null);
console.log(`\nCOVERAGE ${checked}/5935 = ${(checked/5935*100).toFixed(2)}% | null ${nullc} | ETA ${(nullc/40).toFixed(1)}h`);
const { count: inact } = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('status','inactive');
const { count: s0 } = await db.from('products_admin').select('id', { count: 'exact', head: true }).eq('stock',0);
console.log(`inactive ${inact} stock0 ${s0}`);
