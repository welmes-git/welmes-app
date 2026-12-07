import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login fail');
const since=new Date(Date.now()-86400000).toISOString();
let rows=[],from=0;
while(true){
  const {data}=await db.from('sd_product_changes').select('product_id,change_type,old_value,new_value,created_at').gte('created_at',since).order('created_at').range(from,from+999);
  rows=rows.concat(data); if(data.length<1000) break; from+=1000;
}
const ids=[...new Set(rows.map(r=>r.product_id))];
let prods=[],f2=0;
while(true){
  const {data}=await db.from('products_admin').select('id,jan,name,status,stock,sd_product_id,sd_last_checked_at').in('id',ids).order('id').range(f2,f2+999);
  prods=prods.concat(data); if(data.length<1000) break; f2+=1000;
}
const byId=new Map(prods.map(p=>[p.id,p]));
const janMap=new Map();
prods.forEach(p=>{ if(p.jan){ if(!janMap.has(p.jan)) janMap.set(p.jan,[]); janMap.get(p.jan).push(p);} });
const dupGroups=[...janMap.entries()].filter(([j,v])=>v.length>1 && new Set(v.map(p=>p.sd_product_id)).size>1);
console.log('window products',prods.length,'dup JAN groups among them',dupGroups.length);
let extraRows=0;
const detail=[];
for(const [jan,v] of dupGroups){
  const cnt=v.map(p=>({id:p.id,rows:rows.filter(r=>r.product_id===p.id).length,jan:p.jan,sd:p.sd_product_id}));
  if(cnt.every(c=>c.rows>0)){
    extraRows += cnt.reduce((a,c)=>a+c.rows,0) - Math.max(...cnt.map(c=>c.rows));
    detail.push({jan,members:cnt.map(c=>`${c.id}/${c.sd}:${c.rows}행`).join(' + ')});
  }
}
console.log('all-members-updated groups',detail.length);
detail.forEach(d=>console.log('  ',d.jan,d.members));
console.log('double-counted rows (approx)',extraRows);
