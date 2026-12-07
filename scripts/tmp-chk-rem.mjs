import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
let all=[],from=0;
while(true){const {data}=await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at').like('name','%【販売終了】%').order('id').range(from,from+499);all=all.concat(data);if(data.length<500)break;from+=500;}
const opt=p=>Array.isArray(p.set_options)?p.set_options.length:0;
const since='2026-11-25T04:00:00Z';
const checked=all.filter(p=>p.sd_last_checked_at&&p.sd_last_checked_at>since);
const still=checked.filter(p=>p.status==='active');
console.log('checked since 11-25 13:00:',checked.length,'converted inactive:',checked.length-still.length,'still active:',still.length);
still.forEach(p=>console.log('  STILL',p.id,'s'+p.stock,'opts'+opt(p),'chk'+p.sd_last_checked_at.slice(11,19),p.name.slice(0,40)));
// of still active: any change rows in 24h?
const ids=still.map(p=>p.id);
const {data:rows}=await db.from('sd_product_changes').select('product_id,change_type,new_value').in('product_id',ids).gte('created_at',since);
const byP={};rows.forEach(r=>(byP[r.product_id]||=[]).push(r.change_type));
still.forEach(p=>console.log('  rows',p.id,JSON.stringify(byP[p.id]||[])));
