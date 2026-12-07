import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const since = new Date(Date.now() - 86400000).toISOString();
let all = [], page = 0;
while (true) {
  const q = await db.from('sd_product_changes')
    .select('product_id,change_type,old_value,new_value,created_at')
    .gte('created_at', since).order('created_at').range(page * 1000, page * 1000 + 999);
  if (q.error) { console.log('ERR', q.error.message); break; }
  all.push(...q.data);
  if (q.data.length < 1000) break;
  page++;
  if (page > 5) break;
}
const c = {}; all.forEach(r => c[r.change_type] = (c[r.change_type] || 0) + 1);
console.log('since', since, 'rows', all.length, JSON.stringify(c), 'distinct products', new Set(all.map(r => r.product_id)).size);
const ups = all.filter(r => r.change_type === 'price_up');
let ratios = [], big = new Map();
ups.forEach(r => {
  const so = Number(r.old_value?.source), sn = Number(r.new_value?.source);
  if (so > 0 && Number.isFinite(sn)) {
    const rt = sn / so; ratios.push(rt);
    if (rt >= 1.10) big.set(r.product_id, (big.get(r.product_id) || 0) + 1);
  }
});
ratios.sort((a, b) => a - b);
const band = ratios.filter(r => r >= 1.05 && r <= 1.06).length;
console.log('ratios', ratios.length, 'uniform 1.05-1.06', band, (band / ratios.length * 100).toFixed(1) + '%', 'median', ratios[Math.floor(ratios.length / 2)]?.toFixed(6), 'min', ratios[0]?.toFixed(6), 'max', ratios.at(-1)?.toFixed(6));
console.log('10%+ rows', [...big.values()].reduce((a, b) => a + b, 0), 'products', big.size, 'ids', [...big.keys()].join(','));
// sold_out ids
const so = all.filter(r => r.change_type === 'sold_out');
console.log('soldout products', [...new Set(so.map(r => r.product_id))].sort((a, b) => a - b).join(','));
// hourly counts
const byHour = {};
all.forEach(r => { const h = r.created_at.slice(11, 13); byHour[h] = (byHour[h] || 0) + 1; });
console.log('byHourUTC', JSON.stringify(byHour));
process.exit(0);
