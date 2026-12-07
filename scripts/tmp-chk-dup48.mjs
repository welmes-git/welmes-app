import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

const IDS = [1272,1324,1334,1377,1383,1384,1387,1639,2195,2201,2257,2284,2285,2302,2472,2688,3129,3322,3363,3453,3480,3617,3653,3693,3694,3699,3700,3822,3823,3824,3854,4154,4455,4500,4501,4502,4503,4597,4598,4599,4600,4602,4603,4675,4721,4775,5049,5133];

async function allRows(table, select, filters = q => q) {
  let out = [], from = 0;
  while (true) {
    let q = db.from(table).select(select).order('id').range(from, from + 999);
    q = filters(q);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    out = out.concat(data);
    if (data.length < 1000) break;
    from += 1000;
  }
  return out;
}

const all = await allRows('products_admin', 'id,name,jan,status,sd_product_id,stock,sd_last_checked_at,sd_wholesale_price');
console.log('products_admin total', all.length);

const byId = new Map(all.map(p => [p.id, p]));
const targets = IDS.map(id => byId.get(id)).filter(Boolean);
console.log('targets found', targets.length, 'missing', IDS.filter(id => !byId.has(id)));

// 정규화: 【...】 접두 제거, 공백·전각 제거
const norm = s => (s || '')
  .replace(/【[^】]*】/g, '')
  .replace(/[\s\u3000]/g, '')
  .replace(/[（）()]/g, '')
  .toLowerCase();

const janIndex = new Map();
const nameIndex = new Map();
for (const p of all) {
  if (p.jan) {
    if (!janIndex.has(p.jan)) janIndex.set(p.jan, []);
    janIndex.get(p.jan).push(p);
  }
  const n = norm(p.name);
  if (n) {
    if (!nameIndex.has(n)) nameIndex.set(n, []);
    nameIndex.get(n).push(p);
  }
}

const rows = [];
for (const t of targets) {
  const janSib = (janIndex.get(t.jan) || []).filter(p => p.id !== t.id);
  const nameSib = (nameIndex.get(norm(t.name)) || []).filter(p => p.id !== t.id);
  const diffSd = [...janSib, ...nameSib].filter(p => p.sd_product_id && p.sd_product_id !== t.sd_product_id);
  const uniq = new Map();
  for (const p of [...janSib, ...nameSib]) uniq.set(p.id, p);
  rows.push({
    id: t.id,
    sd: t.sd_product_id,
    jan: t.jan,
    status: t.status,
    stock: t.stock,
    name: t.name,
    janSib: janSib.map(p => `${p.id}/${p.sd_product_id}/${p.status}/${p.stock}`),
    nameSib: nameSib.map(p => `${p.id}/${p.sd_product_id}/${p.status}/${p.stock}`),
    diffSdCount: new Set(diffSd.map(p => p.sd_product_id)).size,
    siblings: [...uniq.values()].map(p => ({ id: p.id, sd: p.sd_product_id, status: p.status, stock: p.stock, jan: p.jan, name: p.name, checked: p.sd_last_checked_at })),
  });
}

console.log(JSON.stringify(rows.map(r => ({ id: r.id, sd: r.sd, jan: r.jan, st: r.status, janSib: r.janSib, nameSib: r.nameSib })), null, 1));

const withSib = rows.filter(r => r.siblings.length);
console.log('\n=== targets with any sibling', withSib.length, '/', rows.length);
const withDiffSd = rows.filter(r => r.diffSdCount > 0);
console.log('=== targets with sibling on DIFFERENT sd_product_id', withDiffSd.length);
for (const r of withDiffSd) {
  console.log(`\n[${r.id}] ${r.name}`);
  console.log(`   self sd=${r.sd} jan=${r.jan} status=${r.status} stock=${r.stock}`);
  for (const s of r.siblings) console.log(`   sib  id=${s.id} sd=${s.sd} jan=${s.jan} status=${s.status} stock=${s.stock} checked=${s.checked || 'never'}`);
}

// 전역: 같은 JAN인데 sd_product_id가 다른 그룹
const dupJan = [...janIndex.entries()].filter(([, v]) => new Set(v.map(p => p.sd_product_id).filter(Boolean)).size > 1);
console.log('\n=== global same-JAN different-SD groups', dupJan.length);
const dupName = [...nameIndex.entries()].filter(([, v]) => new Set(v.map(p => p.sd_product_id).filter(Boolean)).size > 1);
console.log('=== global same-normalized-name different-SD groups', dupName.length);
