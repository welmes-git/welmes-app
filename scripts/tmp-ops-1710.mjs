import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const since = new Date(Date.now() - 86400000).toISOString();
let all=[], from=0;
while(true){
  const {data,error}=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value').gte('created_at',since).order('created_at',{ascending:true}).order('id',{ascending:true}).range(from,from+999);
  if(error) throw error;
  all=all.concat(data);
  if(data.length<1000) break;
  from+=1000;
}
const c={}; all.forEach(r=>c[r.change_type]=(c[r.change_type]||0)+1);
const pu=all.filter(r=>r.change_type==='price_up');
let wBad=0,ratios=[];
pu.forEach(r=>{const nv=r.new_value,ov=r.old_value;if(Math.floor(nv.source*1.25+0.5)!==nv.wholesale)wBad++;ratios.push(nv.source/ov.source);});
ratios.sort((a,b)=>a-b);
console.log('WINDOW since',since,'rows',all.length,JSON.stringify(c));
console.log('half-up violations',wBad,'ratio min',ratios[0]?.toFixed(6),'med',ratios[Math.floor(ratios.length/2)]?.toFixed(6),'max',ratios[ratios.length-1]?.toFixed(6));
console.log('10%+',ratios.filter(x=>x>=1.10).length,'exactly 1/0.95',ratios.filter(x=>Math.abs(x-1/0.95)<1e-6).length);
console.log('first',all[0]?.created_at,'last',all[all.length-1]?.created_at);
const ids10=[...new Set(pu.filter(r=>r.new_value.source/r.old_value.source>=1.10).map(r=>r.product_id))];
console.log('10%+ product ids',ids10.join(','));
// coverage
const {count:cov}=await db.from('products_admin').select('sd_last_checked_at',{count:'exact',head:true}).not('sd_product_id','is',null).not('sd_last_checked_at','is',null);
const {count:sd}=await db.from('products_admin').select('id',{count:'exact',head:true}).not('sd_product_id','is',null);
console.log('coverage',cov,'/',sd,(cov/sd*100).toFixed(2)+'%');
// 販売終了
const {count:hy}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%');
const {count:hya}=await db.from('products_admin').select('id',{count:'exact',head:true}).like('name','%【販売終了】%').eq('status','active');
console.log('hyouji-syuryou',hy,'active',hya);
// watch items
const watch=[3018,3073,3085,3086,3129,3123,3126,3127,3128,3104,3085,2905,2907,2908,3854,5384,5388];
const {data:w}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at,set_options').in('id',[...new Set(watch)]).order('id');
w.forEach(p=>console.log('W',p.id,p.status,'stock',p.stock,'opts',(p.set_options||[]).length,'chk',p.sd_last_checked_at,(p.name||'').slice(0,30)));
// queue
const {data:q}=await db.from('products_admin').select('id').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(46);
const qid=q.map(x=>x.id);
console.log('queue head',qid[0],'-',qid[45],'41st',qid[40]);
const gaps=[];for(let i=0;i<41;i++) if(qid[i]!==qid[0]+i) gaps.push(qid[0]+i);
console.log('band',qid[0],'-',qid[0]+39,'gaps',gaps.length,gaps.join(','));
