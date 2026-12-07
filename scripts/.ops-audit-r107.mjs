import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');

async function all(since, until) {
  const rows = []; let from = 0;
  while (true) {
    const { data, error } = await db.from('sd_product_changes')
      .select('id,product_id,change_type,created_at,old_value,new_value')
      .gte('created_at', since).lt('created_at', until)
      .order('id', { ascending: true }).range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) break;
    from += 1000;
  }
  return rows;
}

const nowRef = '2026-11-28T18:05:00.724Z';   // --supply since + 24h
const prevRef = '2026-11-28T17:03:23.985Z';  // 01:00 report reference
const w24 = new Date(Date.parse(nowRef) - 86400000).toISOString();
const prevStart = new Date(Date.parse(prevRef) - 86400000).toISOString();

const win = await all(w24, nowRef);
const out = await all(prevStart, w24);
const inn = await all(prevRef, nowRef);
const byType = {}; for (const r of win) byType[r.change_type] = (byType[r.change_type]||0)+1;
const outBy = {}; for (const r of out) outBy[r.change_type] = (outBy[r.change_type]||0)+1;
const innBy = {}; for (const r of inn) innBy[r.change_type] = (innBy[r.change_type]||0)+1;
const innSecs = [...new Set(inn.map(r=>r.created_at.slice(0,19)))].sort();

let badW=0, badO=0, n=0, minM=9, maxM=0, sumPct=0;
const mult = new Map(); const tenPct = new Map();
for (const r of win) {
  if (r.change_type !== 'price_up') continue;
  const o=r.old_value?.source, nv=r.new_value?.source;
  if(!o||!nv) continue;
  n++;
  const m=nv/o; sumPct+=(m-1)*100;
  const k=Math.floor(m*1000)/1000; mult.set(k,(mult.get(k)||0)+1);
  if(m<minM)minM=m; if(m>maxM)maxM=m;
  if((m-1)*100>=10) tenPct.set(r.product_id,(tenPct.get(r.product_id)||0)+1);
  if(Math.round(nv*1.25)!==r.new_value?.wholesale) badW++;
  if(Math.round((r.new_value?.wholesale||0)*1.5)!==r.new_value?.original) badO++;
}
const multTop=[...mult.entries()].sort((x,y)=>y[1]-x[1]).slice(0,8).map(([k,v])=>({m:+k.toFixed(3),rows:v}));

const soldRows = win.filter(r=>r.change_type!=='price_up');
const soldIds=[...new Set(soldRows.map(r=>r.product_id))];
const { data: soldProd } = await db.from('products_admin').select('id,name,status,stock').in('id', soldIds);
const sMap=new Map((soldProd||[]).map(r=>[r.id,r]));
const jyushu=[], jissai=[];
for(const id of soldIds){ const nm=sMap.get(id)?.name||''; (nm.includes('【販売終了】')?jyushu:jissai).push({id,status:sMap.get(id)?.status,stock:sMap.get(id)?.stock,name:nm.slice(0,36)}); }

const tenIds=[...tenPct.keys()];
let tenInfo=[];
if(tenIds.length){
  const { data } = await db.from('products_admin').select('id,name,set_options,created_at').in('id',tenIds);
  tenInfo=(data||[]).map(r=>({id:r.id,opts:(r.set_options||[]).length,created:(r.created_at||'').slice(0,10),name:(r.name||'').slice(0,34)}));
}

// 02:10 band 4383-4422 detail
const { data: band } = await db.from('products_admin').select('id,name,set_options,status,stock,sd_product_id,sd_last_checked_at').gte('id',4383).lte('id',4422).order('id');
const bandRows=(band||[]).map(r=>({id:r.id,opts:(r.set_options||[]).length,status:r.status,stock:r.stock,checked:r.sd_last_checked_at?r.sd_last_checked_at.slice(5,19):null,name:(r.name||'').slice(0,26)}));
const optSumAll = bandRows.reduce((s,r)=>s+r.opts,0);

// 4395 / 4416 / 4417 / 4404-4408 status
const { data: sp } = await db.from('products_admin').select('id,name,status,stock,set_options,sd_product_id,sd_last_checked_at').in('id',[4395,4416,4417,4404,4405,4406,4407,4408]).order('id');
const spRows=(sp||[]).map(r=>({id:r.id,status:r.status,stock:r.stock,opts:(r.set_options||[]).length,checked:r.sd_last_checked_at?r.sd_last_checked_at.slice(5,19):null,name:(r.name||'').slice(0,30)}));

// next queue: NULL checked & sd_product_id not null, id asc 45
async function queue(limit){
  const outRows=[]; let from=0;
  while(outRows.length<limit){
    const { data, error } = await db.from('products_admin')
      .select('id,name,set_options,sd_product_id,sd_last_checked_at')
      .is('sd_last_checked_at', null).not('sd_product_id','is',null)
      .order('id',{ascending:true}).range(from, from+999);
    if(error) throw new Error(error.message);
    outRows.push(...data);
    if(data.length<1000) break;
    from+=1000;
  }
  return outRows.slice(0,limit);
}
const q45 = await queue(45);
const qSum = q45.reduce((s,r)=>s+((r.set_options||[]).length),0);
const qPreview = q45.map(r=>({id:r.id,opts:(r.set_options||[]).length}));

// global product state
async function count(filterFn){
  let total=0, from=0;
  while(true){
    const {data,error}=await db.from('products_admin').select('id,status,stock,sd_last_checked_at,name,sd_product_id').range(from,from+999);
    if(error)throw new Error(error.message);
    total+=data.filter(filterFn).length;
    if(data.length<1000)break; from+=1000;
  }
  return total;
}
const cov = await count(r=>r.sd_last_checked_at!==null);
const nulls = await count(r=>r.sd_last_checked_at===null);
const inactive = await count(r=>r.status==='inactive');
const stock0 = await count(r=>r.stock===0);
const activeStock0 = await count(r=>r.status==='active'&&r.stock===0);
const hyouji = await count(r=>(r.name||'').includes('【販売終了】'));
const hyoujiActive = await count(r=>(r.name||'').includes('【販売終了】')&&r.status==='active');
const registered = await count(r=>r.sd_product_id!==null);

console.log(JSON.stringify({
  nowRef, w24,
  total: win.length, byType,
  prevRef, prevStart,
  outflow:{total:out.length,byType:outBy},
  inflow:{total:inn.length,byType:innBy,distinctSeconds:innSecs.length,first:innSecs[0],last:innSecs[innSecs.length-1]},
  check: 2112-out.length+inn.length,
  mult:{n,min:+minM.toFixed(6),max:+maxM.toFixed(6),avgPct:+(sumPct/n).toFixed(3),distinct:mult.size,top:multTop},
  values:{badWholesale:badW,badOriginal:badO},
  soldOut:{rows:soldRows.length,products:soldIds.length,jyushu:jyushu.length,jissai:jissai.length,jyushuList:jyushu,jissaiNew:jissai.filter(x=>x.id>=4383)},
  tenPct:{rows:[...tenPct.values()].reduce((x,y)=>x+y,0),products:tenIds.length,info:tenInfo},
  band:{count:bandRows.length,optSum:optSumAll,noSets:bandRows.filter(r=>[4404,4405,4406,4407,4408].includes(r.id)),nullChecked:bandRows.filter(r=>r.checked===null).map(r=>r.id)},
  special:spRows,
  queue:{first45:qPreview,optSum45:qSum,first:q45[0]?.id,fortieth:q45[39]?.id,fortyFirst:q45[40]?.id,optSum40:q45.slice(0,40).reduce((s,r)=>s+((r.set_options||[]).length),0)},
  coverage:{cov,nulls,inactive,stock0,activeStock0,hyouji,hyoujiActive,registered}
},null,1));
process.exit(0);
