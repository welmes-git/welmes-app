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
const all = await allRows('products_admin', 'id,name,jan,status,sd_product_id,sd_dealer_name,sd_dealer_id,set_options,stock,sd_wholesale_price,wholesale_price,created_at');
const isNew = p => /^17\d{6}$/.test(p.sd_product_id || '');
const d = new Map();
for (const p of all) { const k = `${isNew(p) ? 'NEW' : 'OLD'}\t${p.sd_dealer_name || 'null'}\t${p.sd_dealer_id || 'null'}`; d.set(k, (d.get(k) || 0) + 1); }
console.log([...d.entries()].sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${v}\t${k}`).join('\n'));
const band = all.filter(isNew);
console.log('\nband set_options sample:');
for (const p of band.slice(0, 5)) console.log(p.id, JSON.stringify(p.set_options)?.slice(0, 200));
console.log('\nband wholesale vs wholesale_price equality:', band.filter(p => p.wholesale_price === p.sd_wholesale_price).length, '/', band.length);
console.log('old equality:', all.filter(p => !isNew(p) && p.wholesale_price === p.sd_wholesale_price).length, '/', all.filter(p=>!isNew(p)).length);
