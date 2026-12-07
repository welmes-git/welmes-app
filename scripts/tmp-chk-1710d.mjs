import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
// duplicate check 3126 vs 3127
const {data:d}=await db.from('products_admin').select('id,name,sd_product_id,status,stock,set_options,created_at').in('id',[3126,3127,3128,3123,3129,3146,3162]).order('id');
d.forEach(p=>console.log(JSON.stringify({id:p.id,sd:p.sd_product_id,st:p.status,stock:p.stock,opts:(p.set_options||[]).length,created:p.created_at?.slice(0,10),name:p.name.slice(0,50)})));
// 3162 rows
const {data:r3162}=await db.from('sd_product_changes').select('old_value,new_value,created_at').eq('product_id',3162);
r3162.forEach(r=>console.log('3162',r.old_value.option,r.old_value.source,'->',r.new_value.source,((r.new_value.source/r.old_value.source-1)*100).toFixed(2)+'%'));
const {data:r3146}=await db.from('sd_product_changes').select('old_value,new_value').eq('product_id',3146);
r3146.forEach(r=>console.log('3146',r.old_value.option,r.old_value.source,'->',r.new_value.source,((r.new_value.source/r.old_value.source-1)*100).toFixed(2)+'%'));
// same-name duplicates count in db for カウブランド 青箱
const {data:dup}=await db.from('products_admin').select('id,name,sd_product_id,status').like('name','%カウブランド%青箱%').order('id');
console.log('--- 青箱 family',dup.length);
dup.forEach(p=>console.log(' ',p.id,p.sd_product_id,p.status,p.name.slice(0,46)));
// how many single-option products in 3163-3176
const {data:kao}=await db.from('products_admin').select('id,name,set_options').gte('id',3163).lte('id',3176).order('id');
