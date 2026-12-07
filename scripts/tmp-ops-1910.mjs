import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
// 19:10 run: changes since 2026-11-27T09:30Z window
const from_iso='2026-11-27T09:05:00Z';
const {data:r1910}=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value').gte('created_at',from_iso).order('created_at');
const c={}; r1910.forEach(r=>c[r.change_type]=(c[r.change_type]||0)+1);
console.log('19:10 window',from_iso,'rows',r1910.length,JSON.stringify(c));
const pu=r1910.filter(r=>r.change_type==='price_up');
let bad=0,ratios=[];
pu.forEach(r=>{if(Math.floor(r.new_value.source*1.25+0.5)!==r.new_value.wholesale)bad++;ratios.push(r.new_value.source/r.old_value.source);});
ratios.sort((a,b)=>a-b);
console.log('halfup violations',bad,'min',ratios[0]?.toFixed(6),'med',ratios[Math.floor(ratios.length/2)]?.toFixed(6),'max',ratios[ratios.length-1]?.toFixed(6));
console.log('10%+',ratios.filter(x=>x>=1.10).length,'exact1/0.95',ratios.filter(x=>Math.abs(x-1/0.95)<1e-6).length);
const ids=[...new Set(r1910.map(r=>r.product_id))];
console.log('products',ids.length);
// watch
const watch=[3217,3223,3227,3248,3252,3256,3257];
const {data:w}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options,created_at').in('id',watch).order('id');
w.forEach(p=>console.log('W',p.id,p.status,'stock',p.stock,'opts',(p.set_options||[]).length,'chk',p.sd_last_checked_at,(p.name||'').slice(0,34)));
// queue for next band
const {data:q}=await db.from('products_admin').select('id,sd_last_checked_at').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(46);
const qid=q.map(x=>x.id);
const gaps=[];for(let i=0;i<41;i++) if(qid[i]!==qid[0]+i) gaps.push(qid[0]+i);
console.log('queue head',qid[0],'-',qid[39],'41st',qid[40],'gaps',gaps.length,gaps.join(','));
// coverage
const {count:cov}=await db.from('products_admin').select('sd_last_checked_at',{count:'exact',head:true}).not('sd_product_id','is',null).not('sd_last_checked_at','is',null);
const {count:sd}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null);
const {count:sdall}=await db.from('products_admin').select('id',{count:'exact',head:true});
console.log('coverage',cov,'/',sd,(cov/sd*100).toFixed(2)+'%','sdall',sdall);
const {count:hy}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%');
const {count:hya}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%').eq('status','active');
console.log('hyouji',hy,'active',hya);
