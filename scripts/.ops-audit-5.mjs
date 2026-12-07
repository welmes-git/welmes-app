import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(new URL('../', import.meta.url).pathname);
loadEnvFiles();
const db = createSupabase(createClient);
const a = await db.auth.signInWithPassword({ email: process.env.WELMES_ADMIN_EMAIL, password: process.env.WELMES_ADMIN_PASSWORD });
if (a.error) throw new Error('login fail');
const mode = process.argv[2];
if (mode === 'dav') {
  const { data } = await db.from('products_admin').select('id,name,status,stock,created_at,sd_last_checked_at').ilike('name','%ダヴ%ボディウォッシュ%').order('id');
  const groups = {};
  for (const r of data) {
    const k = (r.name.match(/ダヴ[　\s]*(メン＋ケア|ボディウォッシュ|クリーミー|ボタニカル)[^【]*?([ぁ-んァ-ヶー＆]+)/)||[])[0] || 'other';
    const key = r.status;
    groups[key] = (groups[key]||0)+1;
  }
  console.log(JSON.stringify({ total: data.length, groups, rows: data.map(r=>({id:r.id,st:r.status,stock:r.stock,c:(r.created_at||'').slice(0,10),chk:(r.sd_last_checked_at||'NULL').slice(0,16),n:r.name.slice(0,40)})) }, null, 1));
}
if (mode === 'vals') {
  const since='2026-11-26T22:20:00.000Z', until='2026-11-27T22:20:00.000Z';
  const rows=[]; let from=0;
  while(true){const {data,error}=await db.from('sd_product_changes').select('id,product_id,change_type,old_value,new_value').gte('created_at',since).lt('created_at',until).eq('change_type','price_up').order('id',{ascending:true}).range(from,from+999);
    if(error)throw new Error(error.message); rows.push(...data); if(data.length<1000)break; from+=1000;}
  let badW=0,badO=0,badOldW=0,minW=9,maxW=0;
  const per = new Map();
  for (const r of rows) {
    const s=r.new_value?.source,w=r.new_value?.wholesale,o=r.new_value?.original;
    if (Math.round(s*1.25)!==w) badW++;
    if (Math.round(w*1.5)!==o) badO++;
    const m=+(s/r.old_value?.source).toFixed(6);
    if(m<minW)minW=m; if(m>maxW)maxW=m;
  }
  console.log(JSON.stringify({rows:rows.length,badW,badO,minW,maxW}));
}
if (mode === 'mfr') {
  const since='2026-11-26T22:20:00.000Z', until='2026-11-27T22:20:00.000Z';
  const rows=[]; let from=0;
  while(true){const {data,error}=await db.from('sd_product_changes').select('id,product_id,old_value,new_value').gte('created_at',since).lt('created_at',until).eq('change_type','price_up').order('id',{ascending:true}).range(from,from+999);
    if(error)throw new Error(error.message); rows.push(...data); if(data.length<1000)break; from+=1000;}
  const ids=[...new Set(rows.map(r=>r.product_id))];
  const {data:prods}=await db.from('products_admin').select('id,name').in('id',ids);
  const m=new Map(prods.map(p=>[p.id,p.name]));
  const byM=new Map();
  for(const r of rows){
    const nm=m.get(r.product_id)||'';
    const mk=(nm.match(/^【([^】]+)】/)||[])[1]||'(표기없음)';
    const mult=r.new_value.source/r.old_value.source;
    if(!byM.has(mk))byM.set(mk,[]);
    byM.get(mk).push(mult);
  }
  const out=[...byM.entries()].map(([k,v])=>{const s=[...v].sort((a,b)=>a-b);return {mfr:k,n:v.length,med:+s[Math.floor(s.length/2)].toFixed(4),max:+s[s.length-1].toFixed(4)};}).sort((a,b)=>b.med-a.med);
  console.log(JSON.stringify({mfrCount:out.length, top:out.slice(0,8), bottom:out.slice(-4)}));
}
process.exit(0);
