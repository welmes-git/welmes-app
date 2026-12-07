import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const q=async(f)=>(await f).count;
const cnt=async(iso)=>q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',iso));
console.log('since 07:10:13Z (1600 report)',await cnt('2026-11-26T07:10:13Z'));
console.log('since 12:12:09Z',await cnt('2026-11-26T12:12:09Z'));
console.log('since 13:25:00Z (snapshot 22:25)',await cnt('2026-11-26T13:25:00Z'));
console.log('since 13:26:58Z',await cnt('2026-11-26T13:26:58Z'));
console.log('since 13:32:36Z',await cnt('2026-11-26T13:32:36Z'));
// hourly density near leading edge
const h=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at','2026-11-26T07:10:13Z').lt('created_at','2026-11-26T12:12:09Z'));
console.log('rows [07:10:13,12:12:09) =',h,'-> 2418 -',h,'=',2418-h);
