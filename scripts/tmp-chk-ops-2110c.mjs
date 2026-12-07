import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

const bands = [
  { label: '20:10', ids: [2292, 2331], start: '2026-11-26T11:10:00Z', end: '2026-11-26T11:40:00Z' },
  { label: '21:10', ids: [2332, 2371], start: '2026-11-26T12:10:00Z', end: '2026-11-26T12:40:00Z' },
];

for (const b of bands) {
  const { data: rows } = await db.from('sd_product_changes')
    .select('product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', b.start).lt('created_at', b.end).order('created_at');
  const ups = rows.filter(r => r.change_type === 'price_up');
  let checked = 0, badNew = [], badOld = [], ratios = [], big = [];
  ups.forEach(r => {
    const sn = Number(r.new_value?.source), wn = Number(r.new_value?.wholesale);
    const so = Number(r.old_value?.source), wo = Number(r.old_value?.wholesale);
    if (Number.isFinite(sn) && Number.isFinite(wn)) {
      checked++;
      if (Math.floor(sn * 1.25 + 0.5) !== wn) badNew.push({ id: r.product_id, opt: r.old_value?.option, sn, wn, exp: Math.floor(sn * 1.25 + 0.5) });
      if (Math.floor(so * 1.25 + 0.5) !== wo) badOld.push({ id: r.product_id, opt: r.old_value?.option, so, wo });
      if (so > 0 && Number.isFinite(sn)) {
        const ratio = sn / so;
        ratios.push(ratio);
        if (ratio >= 1.10) big.push({ id: r.product_id, opt: r.old_value?.option, so, sn, ratio: +ratio.toFixed(6) });
      }
    }
  });
  ratios.sort((a, b2) => a - b2);
  console.log(`== ${b.label} upRows ${ups.length} checked ${checked} badNew ${badNew.length} badOld ${badOld.length}`, JSON.stringify(badNew.slice(0, 5)));
  console.log(`   sourceRatio min ${ratios[0]?.toFixed(6)} med ${ratios[Math.floor(ratios.length / 2)]?.toFixed(6)} max ${ratios.at(-1)?.toFixed(6)}`);
  console.log(`   >=1.10 : ${big.length}`, JSON.stringify(big.slice(0, 10)));
  const dist = {};
  ratios.forEach(r => { const k = r.toFixed(4); dist[k] = (dist[k] || 0) + 1; });
  const top = Object.entries(dist).sort((a, b2) => b2[1] - a[1]).slice(0, 5);
  console.log('   top ratios', JSON.stringify(top));
}
process.exit(0);
