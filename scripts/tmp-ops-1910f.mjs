import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
// band composition check
const band=[];for(let i=3217;i<=3257;i++) band.push(i);
const {data:b}=await db.from('products_admin').select('id,set_options,sd_last_checked_at,status').in('id',band).order('id');
console.log('band numbers 41, products found',b.length);
b.forEach(x=>{ if(![3217,3227,3248,3252].includes(x.id)) return; console.log('  ',x.id,'opts',(x.set_options||[]).length,'chk',x.sd_last_checked_at,x.status); });
console.log('band optSum',b.reduce((s,x)=>s+(x.set_options||[]).length,0));
// 3227 position in queue ordering
const {data:q}=await db.from('products_admin').select('id,sd_last_checked_at').not('sd_product_id','is',null).order('sd_last_checked_at',{ascending:true,nullsFirst:true}).order('id',{ascending:true}).limit(2000);
const pos=q.findIndex(x=>x.id===3227);
console.log('3227 queue position (1-based)',pos+1,'of',q.length,'chk',q[pos]?.sd_last_checked_at);
// observation ages: first obs per product vs created_at
const group={ '3223':'HI','3250':'HI','3253':'HI','3224':'LO','3225':'LO','3226':'LO','3228':'LO','3104':'HI','3105':'LO','2929':'HI','2930':'LO','2931':'LO','2932':'LO','2933':'LO','2934':'LO'};
const ids=Object.keys(group).map(Number);
const {data:pa}=await db.from('products_admin').select('id,name,created_at,sd_last_checked_at').in('id',ids);
const {data:ch}=await db.from('sd_product_changes').select('product_id,created_at').in('product_id',ids).order('created_at');
const first={},cnt={};
ch.forEach(x=>{if(!first[x.product_id])first[x.product_id]=x.created_at;cnt[x.product_id]=(cnt[x.product_id]||0)+1;});
const cAt={};pa.forEach(x=>cAt[x.id]=x.created_at);
console.log('\nid  grp  rows  firstObs                 ageAtFirstObs(d)  created');
ids.sort((a,b)=>a-b).forEach(id=>{
  const f=first[id]; const cr=cAt[id];
  const age=f&&cr?((new Date(f)-new Date(cr))/86400000).toFixed(1):'-';
  console.log(String(id).padStart(5),group[id].padEnd(4),String(cnt[id]||0).padStart(3),'  ',(f||'none').padEnd(24),String(age).padStart(8),'  ',cr);
});
