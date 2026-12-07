import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const { data: n } = await db.from('notifications').select('id,type,payload,created_at').gte('created_at','2026-11-28T19:10:00Z').lt('created_at','2026-11-28T20:10:00Z');
const types = {};
for (const x of n || []) (types[x.type] ||= 0), types[x.type]++;
console.log('types', JSON.stringify(types), 'total', n?.length);
const p4478 = (n || []).filter(x => x.payload?.productId === 4478);
console.log('4478 notifs', p4478.length, p4478.map(x => `${x.type}@${x.created_at.slice(11,23)}`).join(' '));
// ビーセレクション line
const { data: bs } = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at').ilike('name','%ビーセレクション%').order('id');
console.log(`\nビーセレクション ${bs?.length}`);
(bs||[]).forEach(p => console.log(`  ${p.id} ${p.status}/${p.stock} term=${String(p.name).includes('【販売終了】')} checked=${p.sd_last_checked_at?'Y':'N'} ${String(p.name).slice(0,44)}`));
