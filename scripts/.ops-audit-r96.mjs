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

const nowRef = '2026-11-28T07:20:00.000Z';
const prevRef = '2026-11-27T19:25:00.000Z';
const w24 = new Date(Date.parse(nowRef) - 86400000).toISOString();
const prevStart = new Date(Date.parse(prevRef) - 86400000).toISOString();

const win = await all(w24, nowRef);
const out = await all(prevStart, w24);
const inn = await all(prevRef, nowRef);
const byType = {}; for (const r of win) byType[r.change_type] = (byType[r.change_type]||0)+1;
const outBy = {}; for (const r of out) outBy[r.change_type] = (outBy[r.change_type]||0)+1;
const innBy = {}; for (const r of inn) innBy[r.change_type] = (innBy[r.change_type]||0)+1;

// value verification + multipliers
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
const multTop=[...mult.entries()].sort((x,y)=>y[1]-x[1]).slice(0,10).map(([k,v])=>({m:+k.toFixed(3),rows:v}));
const share1053=[...mult.entries()].filter(([k])=>k>=1.052&&k<=1.058).reduce((s,[,v])=>s+v,0);

// sold_out decomposition
const soldRows = win.filter(r=>r.change_type!=='price_up');
const soldIds=[...new Set(soldRows.map(r=>r.product_id))];
const { data: soldProd } = await db.from('products_admin').select('id,name,status,stock').in('id', soldIds);
const sMap=new Map((soldProd||[]).map(r=>[r.id,r]));
const jyushu=[], jissai=[];
for(const id of soldIds){ const nm=sMap.get(id)?.name||''; (nm.includes('【販売終了】')?jyushu:jissai).push({id,status:sMap.get(id)?.status,stock:sMap.get(id)?.stock,name:nm.slice(0,40)}); }

// 10% products
const tenIds=[...tenPct.keys()];
let tenInfo=[];
if(tenIds.length){
  const { data } = await db.from('products_admin').select('id,name,set_options,created_at').in('id',tenIds);
  tenInfo=data.map(r=>({id:r.id,opts:(r.set_options||[]).length,created:(r.created_at||'').slice(0,10),name:(r.name||'').slice(0,30)}));
}

// mfr medians
const upRows = win.filter(r=>r.change_type==='price_up');
const upIds=[...new Set(upRows.map(r=>r.product_id))];
const { data: upProd } = await db.from('products_admin').select('id,name').in('id', upIds);
const nmMap=new Map((upProd||[]).map(r=>[r.id,r.name]));
const byM=new Map();
for(const r of upRows){ const nm=nmMap.get(r.product_id)||''; const mk=(nm.match(/^【([^】]+)】/)||[])[1]||'(표기없음)'; const m=r.new_value.source/r.old_value.source; if(!byM.has(mk))byM.set(mk,[]); byM.get(mk).push(m); }
const mfr=[...byM.entries()].map(([k,v])=>{const s=[...v].sort((a,b)=>a-b);return {mfr:k,n:v.length,med:+s[Math.floor(s.length/2)].toFixed(4),max:+s[s.length-1].toFixed(4)};}).sort((a,b)=>b.med-a.med);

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

// band option sums for recent bands
const bands = [
  {utc:'2026-11-28T05:10', lo:3901, hi:3940},
  {utc:'2026-11-28T06:10', lo:3941, hi:3980},
  {utc:'2026-11-28T07:10', lo:3981, hi:4020},
];
const bandInfo=[];
for(const b of bands){
  const { data } = await db.from('products_admin').select('id,set_options,status,stock').gte('id',b.lo).lte('id',b.hi);
  const sum=(data||[]).reduce((s,r)=>s+((r.set_options||[]).length),0);
  bandInfo.push({...b,count:(data||[]).length,optSum:sum});
}

console.log(JSON.stringify({
  nowRef, w24,
  total: win.length, byType,
  baseline: 2217, prevRef,
  outflow:{total:out.length,byType:outBy},
  inflow:{total:inn.length,byType:innBy},
  check: 2217-out.length+inn.length,
  mult:{n,min:+minM.toFixed(6),max:+maxM.toFixed(6),avgPct:+(sumPct/n).toFixed(3),share_1052_1058:+(share1053/n*100).toFixed(2),distinct:mult.size,top:multTop},
  values:{badWholesale:badW,badOriginal:badO},
  soldOut:{rows:soldRows.length,products:soldIds.length,jyushu:jyushu.length,jissai:jissai.length,jyushuList:jyushu,jissaiList:jissai},
  tenPct:{rows:[...tenPct.values()].reduce((x,y)=>x+y,0),products:tenIds.length,info:tenInfo},
  mfr:{count:mfr.length,top:mfr.slice(0,8),over106:mfr.filter(x=>x.med>1.06).length},
  coverage:{cov,nulls,inactive,stock0,activeStock0,hyouji,hyoujiActive},
  bandInfo
},null,1));
process.exit(0);
