import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from '/Users/kimmingyu/Developer/WELMES/app/scripts/lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const runs = [
  { label: '18:10', start: '2026-11-26T09:10:00Z', end: '2026-11-26T09:30:00Z' },
  { label: '19:10', start: '2026-11-26T10:10:00Z', end: '2026-11-26T10:30:00Z' },
  { label: '20:10', start: '2026-11-26T11:10:00Z', end: '2026-11-26T11:40:00Z' },
];
for (const r of runs) {
  const { data, error } = await db.from('sd_product_changes')
    .select('product_id,change_type,created_at,old_value,new_value')
    .gte('created_at', r.start).lt('created_at', r.end).order('created_at');
  if (error) { console.log(r.label, 'ERR', error.message); continue; }
  const c = {}; data.forEach(x => c[x.change_type] = (c[x.change_type] || 0) + 1);
  const ids = [...new Set(data.map(x => x.product_id))].sort((a,b)=>a-b);
  console.log(r.label, 'rows', data.length, JSON.stringify(c), 'products', ids.length, 'min', ids[0], 'max', ids[ids.length-1]);
  // half-up check on price_up
  let bad = [];
  data.filter(x=>x.change_type==='price_up').forEach(x=>{
    const oldV = Number(x.old_value), newV = Number(x.new_value);
    if (Number.isFinite(oldV) && Number.isFinite(newV)) {
      const exp = Math.floor(oldV * 1.25 + 0.5);
      if (exp !== newV) bad.push({id:x.product_id, oldV, newV, exp});
    }
  });
  console.log('  halfup checked', data.filter(x=>x.change_type==='price_up').length, 'bad', bad.length, bad.slice(0,5));
  console.log('  ids', ids.join(','));
}
