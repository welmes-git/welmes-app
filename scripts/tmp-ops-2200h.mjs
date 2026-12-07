import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
const q=async(f)=>(await f).count;
const A='2026-11-26T12:12:09.492Z'; // 21:20 supply since
const B='2026-11-26T13:26:58.252Z'; // 22:30 supply since
const winA=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',A));
const winB=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',B));
const evict=await q(db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',A).lt('created_at',B));
console.log('winA(12:12:09)=',winA,'winB(13:26:58)=',winB,'evicted=',evict,'added=',winB-(winA-evict));
console.log('check:',winA,'-',evict,'+',winB-(winA-evict),'=',winA-evict+(winB-(winA-evict)));
// launchctl coverage
const {count:cov}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null).not('sd_last_checked_at','is',null);
const {count:tot}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null);
console.log('coverage',cov,'/',tot,'=',(cov/tot*100).toFixed(2)+'%','NULL',tot-cov);
// per-run 24h window hourly
