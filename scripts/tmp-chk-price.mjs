import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
async function allRows(t, s) {
  let out = [], from = 0;
  while (true) {
    const { data, error } = await db.from(t).select(s).order('id').range(from, from + 999);
    if (error) throw new Error(`${t}: ${error.message}`);
    out = out.concat(data); if (data.length < 1000) break; from += 1000;
  }
  return out;
}
const all = await allRows('products_admin', 'id,name,jan,status,sd_product_id,stock,sd_last_checked_at,sd_wholesale_price,wholesale_price,set_options');
console.log('total rows', all.length, '| with sd id', all.filter(p => p.sd_product_id).length);

const jan = new Map();
for (const p of all) if (p.jan) { if (!jan.has(p.jan)) jan.set(p.jan, []); jan.get(p.jan).push(p); }
const groups = [...jan.entries()].filter(([, v]) => new Set(v.map(p => p.sd_product_id).filter(Boolean)).size > 1);

console.log('\n=== 17 duplicate-JAN groups: S1 (1-unit) price comparison');
let worst = [];
for (const [j, v] of groups) {
  const s1 = v.map(p => {
    const o = (p.set_options || []).find(x => x.id === 'S1') || (p.set_options || [])[0] || {};
    return { id: p.id, sd: p.sd_product_id, unit: o.unitsPerSet, src: o.sourcePrice, wp: o.wholesalePrice };
  });
  const prices = s1.map(x => x.wp).filter(Boolean);
  const ratio = prices.length > 1 ? Math.max(...prices) / Math.min(...prices) : 1;
  console.log(`${j} ratio=${ratio.toFixed(2)}x  ${v[0].name.slice(0, 40)}`);
  console.log('   ' + s1.map(x => `${x.id}(sd${x.sd}) ${x.unit}pt src¥${x.src} sell¥${x.wp}`).join(' | '));
  if (ratio > 1.01) worst.push({ jan: j, ratio, name: v[0].name, s1 });
}
console.log('\ngroups with S1 price divergence >1%:', worst.length);
console.log('max ratio:', Math.max(...worst.map(w => w.ratio)).toFixed(2));

// queue position of never-checked
const never = all.filter(p => p.sd_product_id && !p.sd_last_checked_at);
console.log('\nnever-checked (with sd id):', never.length);
console.log('their id range:', Math.min(...never.map(p => p.id)), '-', Math.max(...never.map(p => p.id)));
const byStatus = new Map();
for (const p of never) byStatus.set(p.status, (byStatus.get(p.status) || 0) + 1);
console.log('status:', [...byStatus.entries()]);
console.log('created_at:', [...new Set(never.map(p => (p.created_at || '').slice(0, 10)))]);
// what the monitor would pick first (same ordering)
const ordered = all.filter(p => p.sd_product_id).sort((a, b) => {
  const an = a.sd_last_checked_at, bn = b.sd_last_checked_at;
  if (!an && bn) return -1; if (an && !bn) return 1;
  if (an !== bn) return an < bn ? -1 : 1;
  return a.id - b.id;
});
console.log('\nmonitor would pick first 40 ids:', ordered.slice(0, 40).map(p => p.id).join(','));
console.log('never-checked in first 40:', ordered.slice(0, 40).filter(p => !p.sd_last_checked_at).length);
