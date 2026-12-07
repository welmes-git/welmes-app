import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './scripts/lib/sd-core.mjs';
process.chdir('/Users/kimmingyu/Developer/WELMES/app');
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (auth.error) throw new Error('login');

async function all(since){
  let out=[],from=0,total=0;
  while(true){const r=await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value',{count:'exact'}).gte('created_at',since).order('created_at',{ascending:false}).range(from,from+999);
   if(r.error) throw new Error(r.error.message); out.push(...r.data); total=r.count; if(out.length>=total)break; from+=1000;}
  return {total,out};
}
const since='2026-11-26T09:10:13Z';
const {total,out} = await all(since);
const t={}; for(const c of out) t[c.change_type]=(t[c.change_type]||0)+1;
console.log(JSON.stringify({since,total,types:t}));

// per-run rate distribution
const runs={};
for(const c of out){
  if(c.change_type!=='price_up')continue;
  const run=c.created_at.slice(0,16); // minute precision groups a run roughly
  const a=c.old_value?.source,b=c.new_value?.source;
  if(!a||!b)continue;
  const p=(b-a)/a*100;
  (runs[run] ||= []).push(p);
}
const recent = Object.keys(runs).sort().slice(-6);
for(const r of recent){
  const arr=runs[r].slice().sort((x,y)=>x-y);
  const q=f=>arr[Math.min(arr.length-1,Math.floor(f*arr.length))];
  console.log(r, 'n='+arr.length, 'min='+arr[0].toFixed(2), 'p50='+q(0.5).toFixed(2), 'p90='+q(0.9).toFixed(2), 'max='+arr[arr.length-1].toFixed(2), '>=9.5='+arr.filter(x=>x>=9.5).length);
}

// sold_out composition
const so=out.filter(c=>c.change_type==='sold_out');
const soIds=[...new Set(so.map(c=>c.product_id))];
const pr = await db.from('products_admin').select('id,name,status,stock').in('id', soIds);
const nameMap=new Map(pr.data.map(p=>[p.id,p]));
let ended=0, real=0; const endedIds=[], realIds=[];
for(const id of soIds){ const p=nameMap.get(id); if(p && p.name.includes('【販売終了】')){ended++;endedIds.push(id);} else {real++;realIds.push(id);} }
console.log(JSON.stringify({soldOutRows:so.length, soldOutProducts:soIds.length, ended, real, endedIds, realIds}));

// 2153 check
const p2153 = await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at').eq('id',2153);
console.log('2153', JSON.stringify(p2153.data));
const c2153 = await db.from('sd_product_changes').select('product_id,change_type,created_at,old_value,new_value').eq('product_id',2153).gte('created_at','2026-11-25T00:00:00Z');
console.log('2153 changes', JSON.stringify(c2153.data));

// 3146 3162 detail
for(const id of [3146,3162,3147,3163]){
  const p=await db.from('products_admin').select('id,name,status,stock,set_options,sd_last_checked_at,created_at').eq('id',id);
  console.log(id, JSON.stringify(p.data?.[0]));
}
