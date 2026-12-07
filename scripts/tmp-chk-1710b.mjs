import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const cnt=async(s,e)=>{const {count}=await db.from('sd_product_changes').select('id',{count:'exact',head:true}).gte('created_at',s).lt('created_at',e);return count;};
const A='2026-11-26T07:10:13Z', B='2026-11-26T08:11:07Z';
console.log('winA(07:10:13)', await cnt(A,new Date().toISOString()));
console.log('winB(08:11:07)', await cnt(B,new Date().toISOString()));
console.log('outflow A~B', await cnt(A,B));
// 17:10 run rows
console.log('17:10 run (08:10-08:20Z)', await cnt('2026-11-27T08:10:00Z','2026-11-27T08:20:00Z'));
// band check 3137-3176 options vs price_up
const {data:prods}=await db.from('products_admin').select('id,name,set_options,status,stock,sd_last_checked_at').gte('id',3137).lte('id',3176).order('id');
const sumOpt=(prods||[]).reduce((a,p)=>a+((p.set_options||[]).length),0);
const {data:rows}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value').gte('created_at','2026-11-27T08:10:00Z').lt('created_at','2026-11-27T08:20:00Z');
const up=rows.filter(r=>r.change_type==='price_up');
console.log('band3137-3176 prods',prods.length,'sumOpts',sumOpt,'price_up',up.length,'diff',sumOpt-up.length);
const rat=up.map(r=>r.new_value.source/r.old_value.source).sort((a,b)=>a-b);
console.log('ratio min',rat[0].toFixed(6),'med',rat[Math.floor(rat.length/2)].toFixed(6),'max',rat[rat.length-1].toFixed(6),'10%+',rat.filter(x=>x>=1.10).length);
const ids10=[...new Set(up.filter(r=>r.new_value.source/r.old_value.source>=1.10).map(r=>r.product_id))];
console.log('17:10 10%+ ids',ids10.join(','));
// 3146 detail
const p3146=prods.find(p=>p.id===3146);
console.log('3146',JSON.stringify({n:p3146.name.slice(0,40),opts:(p3146.set_options||[]).length,st:p3146.status,stock:p3146.stock}));
up.filter(r=>r.product_id===3146).forEach(r=>console.log('  3146',r.old_value.option,r.old_value.source,'->',r.new_value.source,((r.new_value.source/r.old_value.source-1)*100).toFixed(2)+'%'));
// queue next
const {data:q}=await db.from('products_admin').select('id').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(46);
const qid=q.map(x=>x.id);
const gaps=[];for(let i=0;i<41;i++) if(qid[i]!==qid[0]+i) gaps.push(qid[0]+i);
console.log('next band',qid[0],'-',qid[0]+39,'41st',qid[40],'gaps',gaps.length,gaps.join(','));
// check next band option sum
const {data:nb}=await db.from('products_admin').select('id,set_options').gte('id',qid[0]).lte('id',qid[0]+39);
console.log('next band optsum',(nb||[]).reduce((a,p)=>a+((p.set_options||[]).length),0));
