import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login failed');
const since = '2026-11-27T15:00:00Z';
const out = [];
for (let g=0; g<20; g++) {
  let q = db.from('sd_product_changes').select('id,product_id,change_type,created_at')
    .gte('created_at', since).order('id', { ascending: true }).limit(1000);
  if (out.length) q = q.gt('id', out[out.length-1].id);
  const {data,error} = await q; if (error) throw new Error(JSON.stringify(error));
  out.push(...data); if (data.length<1000) break;
}
const base = new Date('2026-11-28T16:18:48.474Z'); // previous report --supply since
const counts = arr => ({total: arr.length, price_up: arr.filter(x=>x.change_type==='price_up').length, sold_out: arr.filter(x=>x.change_type==='sold_out').length});
console.log('all fetched', out.length, counts(out));
console.log('before baseline(old)', counts(out.filter(x=>new Date(x.created_at)<base)));
console.log('after baseline(new)', counts(out.filter(x=>new Date(x.created_at)>=base)));
console.log('outflow from old since(15:12:20.894Z)', counts(out.filter(x=>new Date(x.created_at)<new Date('2026-11-28T15:12:20.894Z'))));
