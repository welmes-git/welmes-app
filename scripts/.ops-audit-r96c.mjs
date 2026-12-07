import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
async function all(since,until){
  const rows=[];let from=0;
  while(true){const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,created_at,old_value,new_value').gte('created_at',since).lt('created_at',until).order('id',{ascending:true}).range(from,from+999);
  if(error)throw new Error(error.message);rows.push(...data);if(data.length<1000)break;from+=1000;}
  return rows;
}
const nowRef='2026-11-28T07:20:00.000Z';
const w24=new Date(Date.parse(nowRef)-86400000).toISOString();
const win=await all(w24,nowRef);
const up=win.filter(r=>r.change_type==='price_up');
const ids=[...new Set(up.map(r=>r.product_id))];
const {data:prods}=await db.from('products_admin').select('id,name,set_options,created_at,sd_last_checked_at,status,stock').in('id',ids);
const pm=new Map(prods.map(p=>[p.id,p]));
// 10%+
const ten=new Map();
for(const r of up){const o=r.old_value.source,nv=r.new_value.source;if(!o||!nv)continue;const pct=(nv/o-1)*100;if(pct>=10){if(!ten.has(r.product_id))ten.set(r.product_id,[]);ten.get(r.product_id).push(+pct.toFixed(2));}}
const tenOut=[...ten.entries()].map(([id,v])=>({id,pcts:v,opts:(pm.get(id)?.set_options||[]).length,created:(pm.get(id)?.created_at||'').slice(0,10),name:(pm.get(id)?.name||'').slice(0,34)})).sort((a,b)=>Math.max(...b.pcts)-Math.max(...a.pcts));
// sold_out with names
const sold=win.filter(r=>r.change_type!=='price_up');
const soldIds=[...new Set(sold.map(r=>r.product_id))];
const {data:sp}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at').in('id',soldIds);
const sm=new Map(sp.map(p=>[p.id,p]));
const soldList=soldIds.map(id=>({id,st:sm.get(id)?.status,stock:sm.get(id)?.stock,hyouji:(sm.get(id)?.name||'').includes('【販売終了】'),at:sold.find(s=>s.product_id===id)?.created_at.slice(11,19),name:(sm.get(id)?.name||'').slice(0,40)}));
// 【販売終了】 active that got checked recently (auto-converted in window)
const {data:hy}=await db.from('products_admin').select('id,name,status,stock,sd_last_checked_at').like('name','%【販売終了】%');
const hyActive=hy.filter(p=>p.status==='active');
const hyInactive=hy.filter(p=>p.status==='inactive');
const convRecent=hyInactive.filter(p=>p.sd_last_checked_at && p.sd_last_checked_at>='2026-11-27T07:20:00Z').map(p=>({id:p.id,chk:p.sd_last_checked_at.slice(0,19),name:p.name.slice(0,34)}));
const hyActiveNeverChecked=hyActive.filter(p=>!p.sd_last_checked_at).length;
const hyActiveChecked=hyActive.filter(p=>p.sd_last_checked_at).length;
console.log(JSON.stringify({tenPct:{rows:[...ten.values()].reduce((x,y)=>x+y.length,0),products:ten.size,list:tenOut},soldOut:{rows:sold.length,products:soldIds.length,list:soldList},hyouji:{total:hy.length,active:hyActive.length,inactive:hyInactive.length,activeNeverChecked:hyActiveNeverChecked,activeChecked:hyActiveChecked,convertedInWindow:convRecent}},null,1));
process.exit(0);
