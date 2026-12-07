import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const { data } = await db.from('products_admin').select('id,name,sd_product_id,set_options,wholesale_price,stock,status').in('id',[4450,4455,4404,4449,4451]).order('id');
for(const r of data){
  console.log(r.id, r.sd_product_id, r.status, r.stock, r.wholesale_price, (r.name||'').slice(0,34));
  console.log('   opts:', JSON.stringify((r.set_options||[]).map(o=>[o.id,o.unitsPerSet,o.sourcePrice,o.wholesalePrice])));
}
process.exit(0);
