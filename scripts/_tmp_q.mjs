import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const ids=[3977,3980,3986,3987,3988,3989,3993,3994,3995,3996,4001,4009,4010,4014,4015,4002,3990,3991,3984,3985,3992,4007,4008,4013,4022,4028,4029,4031,4048,4052,4083,4107,4113,4114,4120,4138,4174,4148,4124,4151,4154];
const { data, error } = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at').in('id', ids);
if (error) throw new Error(error.message);
const byId = new Map(data.map(r=>[r.id,r]));
for (const id of ids) {
  const r = byId.get(id);
  if (!r) { console.log(id, 'NOT FOUND'); continue; }
  console.log(id, r.status, 'stock='+r.stock, 'chk='+r.sd_last_checked_at, (r.name||'').slice(0,45));
}
