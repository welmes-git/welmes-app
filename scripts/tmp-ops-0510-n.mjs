import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const optN = so => Array.isArray(so) ? so.length : 0;
const { data: p } = await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at,created_at').gte('id',4496).lte('id',4550).order('id');
(p||[]).forEach(x => console.log(`${x.id} ${x.status}/${x.stock} opt=${optN(x.set_options)} term=${String(x.name).includes('【販売終了】')} checked=${x.sd_last_checked_at?'Y':'N'} ${String(x.name).slice(0,40)}`));
// 3617 out of window?
const { data: s3617 } = await db.from('sd_product_changes').select('product_id,change_type,created_at').eq('product_id',3617).order('created_at');
console.log('\n3617 rows', JSON.stringify(s3617));
// K10 type1 count: term products inactive with stock 0 and checked
const { data: t } = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at').ilike('name','%【販売終了】%');
const t1 = (t||[]).filter(x => x.status === 'inactive' && x.stock === 0 && x.sd_last_checked_at);
console.log(`\n【販売終了】 total ${t?.length} | inactive&stock0&checked ${t1.length}`);
console.log('  ' + t1.map(x=>x.id).sort((a,b)=>a-b).join(','));
