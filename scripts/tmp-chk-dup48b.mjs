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
const all = await allRows('products_admin', 'id,name,jan,status,sd_product_id,stock,sd_last_checked_at');

const jan = new Map();
for (const p of all) if (p.jan) { if (!jan.has(p.jan)) jan.set(p.jan, []); jan.get(p.jan).push(p); }
const groups = [...jan.entries()].filter(([, v]) => new Set(v.map(p => p.sd_product_id).filter(Boolean)).size > 1);
console.log('same-JAN different-SD groups:', groups.length);
for (const [j, v] of groups) {
  console.log(`\nJAN ${j}  — ${v[0].name}`);
  for (const p of v) console.log(`   id=${p.id} sd=${p.sd_product_id} ${p.status}/${p.stock} checked=${p.sd_last_checked_at || 'never'}`);
}

// SD 17384xxx·17576xxx 대역 = 신규 등록 계열. 이 대역 전체를 본다.
const newBand = all.filter(p => /^17\d{6}$/.test(p.sd_product_id || ''));
console.log('\n\n=== SD 17xxxxxx band products:', newBand.length);
for (const p of newBand) console.log(`   id=${p.id} sd=${p.sd_product_id} ${p.status}/${p.stock} jan=${p.jan} ${p.name.slice(0, 60)}`);

// 519xxxx / 54xxxxx 대역(구 등록) 중 48건 대상의 형제
const TARGETS = [1272,1324,1334,1377,1383,1384,1387,1639,2195,2201,2257,2284,2285,2302,2472,2688,3129,3322,3363,3453,3480,3617,3653,3693,3694,3699,3700,3822,3823,3824,3854,4154,4455,4500,4501,4502,4503,4597,4598,4599,4600,4602,4603,4675,4721,4775,5049,5133];
const tset = new Set(TARGETS);
const bySd = new Map(all.filter(p => p.sd_product_id).map(p => [p.sd_product_id, p]));
console.log('\n=== 48 targets — SD number prefix & price');
for (const id of TARGETS) {
  const p = all.find(x => x.id === id);
  if (!p) { console.log(id, 'MISSING'); continue; }
  console.log(`${id}\tsd=${p.sd_product_id}\t${p.status}/${p.stock}\tjan=${p.jan}\t${p.name.slice(0, 50)}`);
}
