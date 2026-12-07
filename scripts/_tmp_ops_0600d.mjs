import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({
  email: process.env.WELMES_ADMIN_EMAIL,
  password: process.env.WELMES_ADMIN_PASSWORD,
});
if (auth.error) throw new Error('login failed');
const ids = [4450, 4455, 4404, 4405, 4406, 4407, 4408, 4557, 4545, 4546, 4549, 4500, 4501, 4502, 4503, 4395, 4416, 4417, 4469, 4360];
const { data, error } = await db.from('products_admin')
  .select('id,name,set_options,status,stock,sd_last_checked_at,sd_product_id').in('id', ids);
if (error) throw new Error(JSON.stringify(error));
for (const p of data.sort((a, b) => a.id - b.id)) {
  const opts = p.set_options || [];
  const sold = opts.filter(o => o.stock === 0 || o.soldOut === true || o.sold_out === true).length;
  console.log(p.id, 'opts=' + opts.length, 'status=' + p.status, 'stock=' + p.stock,
    'checked=' + (p.sd_last_checked_at ? p.sd_last_checked_at.slice(0, 19) : 'NULL'),
    'optsSold=' + sold, '|', p.name.slice(0, 42));
}
