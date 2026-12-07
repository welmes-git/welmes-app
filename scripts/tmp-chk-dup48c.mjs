import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

async function allRows(table, select) {
  let out = [], from = 0;
  while (true) {
    const { data, error } = await db.from(table).select(select).order('id').range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out = out.concat(data);
    if (data.length < 1000) break;
    from += 1000;
  }
  return out;
}
const all = await allRows('products_admin', 'id,name,jan,status,sd_product_id,stock,sd_last_checked_at,sd_wholesale_price');
const TARGETS = [1272,1324,1334,1377,1383,1384,1387,1639,2195,2201,2257,2284,2285,2302,2472,2688,3129,3322,3363,3453,3480,3617,3653,3693,3694,3699,3700,3822,3823,3824,3854,4154,4455,4500,4501,4502,4503,4597,4598,4599,4600,4602,4603,4675,4721,4775,5049,5133];
const tset = new Set(TARGETS);
const byId = new Map(all.map(p => [p.id, p]));
const norm = s => (s || '').replace(/【[^】]*】/g, '').replace(/[\s\u3000]/g, '').replace(/[（）()]/g, '').toLowerCase();
const janIdx = new Map(), nameIdx = new Map();
for (const p of all) {
  if (p.jan) { if (!janIdx.has(p.jan)) janIdx.set(p.jan, []); janIdx.get(p.jan).push(p); }
  const n = norm(p.name);
  if (n) { if (!nameIdx.has(n)) nameIdx.set(n, []); nameIdx.get(n).push(p); }
}

let liveSameJan = [], liveSameName = [], noAlt = [];
for (const id of TARGETS) {
  const t = byId.get(id);
  if (!t) continue;
  const sibs = [...new Map([...(janIdx.get(t.jan) || []), ...(nameIdx.get(norm(t.name)) || [])].filter(p => p.id !== t.id).map(p => [p.id, p])).values()];
  const live = sibs.filter(p => p.status === 'active' && !tset.has(p.id) && p.sd_product_id !== t.sd_product_id);
  const sameJanLive = live.filter(p => p.jan === t.jan);
  const sameNameLive = live.filter(p => norm(p.name) === norm(t.name));
  if (sameJanLive.length) liveSameJan.push({ t, sameJanLive });
  else if (sameNameLive.length) liveSameName.push({ t, sameNameLive });
  else noAlt.push({ t, sibs });
}
console.log('=== 48 targets — LIVE alternative with SAME JAN (exact duplicate):', liveSameJan.length);
for (const { t, sameJanLive } of liveSameJan) {
  console.log(` [${t.id}] ${t.name.slice(0, 55)}  self sd=${t.sd_product_id} ${t.status}/${t.stock} w=¥${t.sd_wholesale_price}`);
  for (const p of sameJanLive) console.log(`     LIVE id=${p.id} sd=${p.sd_product_id} ${p.status}/${p.stock} w=¥${p.sd_wholesale_price} checked=${p.sd_last_checked_at || 'never'}`);
}
console.log('\n=== LIVE alternative with SAME NAME, DIFFERENT JAN:', liveSameName.length);
for (const { t, sameNameLive } of liveSameName) {
  console.log(` [${t.id}] ${t.name.slice(0, 55)}  self jan=${t.jan} sd=${t.sd_product_id} w=¥${t.sd_wholesale_price}`);
  for (const p of sameNameLive) console.log(`     LIVE id=${p.id} sd=${p.sd_product_id} jan=${p.jan} w=¥${p.sd_wholesale_price} checked=${p.sd_last_checked_at || 'never'}`);
}
console.log('\n=== no live alternative:', noAlt.length);
for (const { t, sibs } of noAlt) console.log(` [${t.id}] ${t.name.slice(0, 50)} sd=${t.sd_product_id} sibs=${sibs.map(s => `${s.id}:${s.status}`).join(',') || 'none'}`);

// 17xxxxxx band stats
const band = all.filter(p => /^17\d{6}$/.test(p.sd_product_id || ''));
const never = band.filter(p => !p.sd_last_checked_at);
console.log('\n\n=== SD 17xxxxxx band:', band.length, 'products; never checked:', never.length, '; active:', band.filter(p => p.status === 'active').length);
const bandIds = band.map(p => p.id);
console.log('id range:', Math.min(...bandIds), '-', Math.max(...bandIds));
const bandJanSet = new Set(band.map(p => p.jan));
const oldSameJan = all.filter(p => !/^17\d{6}$/.test(p.sd_product_id || '') && p.jan && bandJanSet.has(p.jan));
console.log('old-band products sharing a JAN with the new band:', oldSameJan.length);
for (const p of oldSameJan) console.log(`   old id=${p.id} sd=${p.sd_product_id} ${p.status}/${p.stock} w=¥${p.sd_wholesale_price} | new: ${band.filter(b => b.jan === p.jan).map(b => `${b.id}:${b.status}:¥${b.sd_wholesale_price}`).join(' ')} | ${p.name.slice(0, 45)}`);
