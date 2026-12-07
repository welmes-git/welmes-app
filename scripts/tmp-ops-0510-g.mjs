import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const optN = so => Array.isArray(so) ? so.length : 0;
const { data: ps } = await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at').in('id', [4416,4417,4469,4478,4450,4449,4451,4395,4503,4509,4487]);
(ps||[]).sort((x,y)=>x.id-y.id).forEach(p => console.log(`${p.id} ${p.status}/${p.stock} opt=${optN(p.set_options)} ${String(p.name).slice(0,44)}`));
// term products still active
const { data: term } = await db.from('products_admin').select('id,name,sd_last_checked_at').ilike('name','%【販売終了】%').eq('status','active').order('id');
console.log(`\n販売終了 active ${term?.length}`);
console.log('no_checked:', (term||[]).filter(p=>!p.sd_last_checked_at).length);
console.log('ids:', (term||[]).map(p=>p.id).join(','));
// supply report's claim check: overlap 4422
console.log('\nband check: 4383-4422 then 4423-4462 → overlap', 4422 >= 4423 ? 'yes' : 'no');
