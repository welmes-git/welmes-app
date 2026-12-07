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
const all = await allRows('products_admin', 'id,name,jan,status,sd_product_id,stock,sd_last_checked_at,sd_wholesale_price,created_at');
const isNew = p => /^17\d{6}$/.test(p.sd_product_id || '');
const band = all.filter(isNew);
const old = all.filter(p => !isNew(p));
const norm = s => (s || '').replace(/【[^】]*】/g, '').replace(/[\s\u3000]/g, '').replace(/[（）()]/g, '').toLowerCase();
const oldByName = new Map();
for (const p of old) { const n = norm(p.name); if (!n) continue; if (!oldByName.has(n)) oldByName.set(n, []); oldByName.get(n).push(p); }

const dupes = [];
for (const p of band) {
  const sibs = oldByName.get(norm(p.name)) || [];
  if (sibs.length) dupes.push({ p, sibs });
}
console.log('new band total', band.length, '| with an older same-name product:', dupes.length);
console.log('\n--- price comparison (wholesale, 税抜) ---');
let cheaper = 0, pricier = 0, same = 0;
for (const { p, sibs } of dupes) {
  const o = sibs[0];
  const cmp = p.sd_wholesale_price > o.sd_wholesale_price ? 'NEW↑' : p.sd_wholesale_price < o.sd_wholesale_price ? 'NEW↓' : '=';
  if (cmp === 'NEW↑') pricier++; else if (cmp === 'NEW↓') cheaper++; else same++;
  console.log(`${cmp}\tnew id=${p.id} sd=${p.sd_product_id} ¥${p.sd_wholesale_price} (${p.stock}) | old id=${o.id} sd=${o.sd_product_id} ¥${o.sd_wholesale_price} ${o.status}/${o.stock} checked=${(o.sd_last_checked_at||'never').slice(0,16)} | ${p.name.slice(0,44)}`);
}
console.log(`\nnew cheaper ${cheaper} / pricier ${pricier} / equal ${same}`);
console.log('\n--- created_at of band ---');
const days = new Map();
for (const p of band) { const d = (p.created_at || '').slice(0, 10); days.set(d, (days.get(d) || 0) + 1); }
console.log([...days.entries()].sort());
console.log('\n--- band status/stock distribution ---');
const st = new Map();
for (const p of band) { const k = `${p.status}/${p.stock}`; st.set(k, (st.get(k) || 0) + 1); }
console.log([...st.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10));
