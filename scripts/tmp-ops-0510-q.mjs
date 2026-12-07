import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const optN = so => Array.isArray(so) ? so.length : 0;
const { data } = await db.from('products_admin').select('id,set_options,name,sd_last_checked_at')
  .is('sd_last_checked_at', null).not('sd_product_id','is',null).order('id').limit(82);
const b1 = data.slice(0, 40), b2 = data.slice(40, 80);
const sum = arr => arr.reduce((s, p) => s + optN(p.set_options), 0);
const oc = arr => { const o = {}; arr.forEach(p => (o[optN(p.set_options)] = (o[optN(p.set_options)] || 0) + 1)); return JSON.stringify(o); };
console.log(`06:10 band ${b1[0].id}..${b1.at(-1).id} n=${b1.length} optSum=${sum(b1)} 41st=${data[40].id} opts=${oc(b1)}`);
console.log(`07:10 band ${b2[0].id}..${b2.at(-1).id} n=${b2.length} optSum=${sum(b2)} opts=${oc(b2)}`);
console.log(' 07:10 band contains 販売終了 미관측:', b2.filter(p => String(p.name).includes('【販売終了】')).map(p => p.id).join(','));
console.log(' 06:10 band 販売終了:', b1.filter(p => String(p.name).includes('【販売終了】')).map(p => p.id).join(',') || 'none');
// 56 sold_out co-occurrence at 20:25 cutoff
const CUT = '2026-11-28T20:25:00Z', W = '2026-11-27T20:25:00Z';
const { data: so } = await db.from('sd_product_changes').select('product_id').gte('created_at', W).lt('created_at', CUT).eq('change_type','sold_out');
const ids = [...new Set((so||[]).map(r=>r.product_id))];
const { data: up } = await db.from('sd_product_changes').select('product_id').gte('created_at', W).lt('created_at', CUT).eq('change_type','price_up');
const upset = new Set((up||[]).map(r=>r.product_id));
const noCo = ids.filter(i => !upset.has(i));
console.log(`\n⛔ ${ids.length} | with price_up in window ${ids.length - noCo.length} | without: ${noCo.join(',') || 'none'}`);
