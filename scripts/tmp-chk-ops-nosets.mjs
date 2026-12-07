import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');

const ids = [391,424,425,447,607,632,860,862,983,984,1038,1272,1324,1334,1377,1383,1384,1387,1503,1509,1639,1643,1645,1646,1647,1696,2050,2159,2160,2195,2200,2201,2257,2284,2285,2302,2396];
const { data } = await db.from('products_admin')
  .select('id,name,status,stock,sd_last_checked_at,set_options').in('id', ids).order('id');
const withMark = [], withoutMark = [];
let optWith = 0, optWithout = 0;
for (const p of data) {
  const n = Array.isArray(p.set_options) ? p.set_options.length : 0;
  const has = String(p.name).includes('【販売終了】');
  const row = { id: p.id, opts: n, status: p.status, stock: p.stock, name: String(p.name).slice(0, 40) };
  if (has) { withMark.push(row); optWith += n; } else { withoutMark.push(row); optWithout += n; }
}
console.log('TOTAL', data.length, 'withMark', withMark.length, 'withoutMark', withoutMark.length);
console.log('opts withMark', optWith, 'withoutMark', optWithout, 'sum', optWith + optWithout);
console.log('WITH', withMark.map(r => r.id).join(','));
console.log('WITHOUT', JSON.stringify(withoutMark, null, 0));
console.log('active+stock50 among without:', withoutMark.filter(r => r.status === 'active' && r.stock === 50).length);
process.exit(0);
