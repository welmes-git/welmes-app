import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error(a.error.message);
const { data } = await db.from('notifications').select('id,type,payload,created_at').gte('created_at','2026-11-28T19:10:00Z').lt('created_at','2026-11-28T20:10:00Z');
const byProd = {};
for (const n of data || []) { const p = n.payload?.productId ?? 'x'; (byProd[p] ||= 0); byProd[p]++; }
console.log('total notif 04:10', data?.length);
console.log('4478 notif count', byProd[4478] ?? 0);
console.log('products with notif', Object.keys(byProd).length);
const missing = [];
for (const [k, v] of Object.entries(byProd)) if (k !== 'x') missing.push(`${k}:${v}`);
console.log(missing.join(' '));
