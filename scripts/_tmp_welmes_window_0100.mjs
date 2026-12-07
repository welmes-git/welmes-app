import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabase, loadEnvFiles } from './lib/sd-core.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
loadEnvFiles();
const db = createSupabase(createClient);
const auth = await db.auth.signInWithPassword({
  email: process.env.WELMES_ADMIN_EMAIL,
  password: process.env.WELMES_ADMIN_PASSWORD,
});
if (auth.error) throw new Error('login failed');

const WINDOW_START = new Date('2026-11-27T16:18:48.474Z'); // previous report window start
const PREV_LAST = '2026-11-28T15:14:59.396Z';              // previous report last change timestamp
const rows = [];
let cursor = null;
for (let g = 0; g < 40; g++) {
  let q = db.from('sd_product_changes').select('id,product_id,change_type,created_at')
    .gte('created_at', WINDOW_START.toISOString()).order('id', { ascending: true }).limit(1000);
  if (cursor !== null) q = q.gt('id', cursor);
  const { data, error } = await q;
  if (error) throw new Error(JSON.stringify(error));
  rows.push(...data);
  if (data.length < 1000) break;
  cursor = data[data.length - 1].id;
}
const inFixedWindow = rows.filter(r => new Date(r.created_at) >= new Date(Date.now() - 86_400_000));
const currentRun = rows.filter(r => new Date(r.created_at) > PREV_LAST);
const counts = arr => ({ total: arr.length, price_up: arr.filter(x => x.change_type === 'price_up').length,
  sold_out: arr.filter(x => x.change_type === 'sold_out').length });
console.log(JSON.stringify({
  now: new Date().toISOString(),
  windowStart: WINDOW_START.toISOString(),
  prevBaseline: { total: 2119, price_up: 2050, sold_out: 69 },
  outflow: counts(rows.filter(r => new Date(r.created_at) < new Date(Date.now() - 86_400_000))),
  newRun: counts(currentRun),
  fixedWindowNow: counts(inFixedWindow),
  arithmetic: 2119 - counts(rows.filter(r => new Date(r.created_at) < new Date(Date.now() - 86_400_000))).total + counts(currentRun).total,
}, null, 2));

const pd = await (async () => {
  const out = []; let cursor = null;
  for (let g=0; g<10; g++) {
    let q = db.from('products_admin').select('id,set_options,sd_last_checked_at,sd_product_id')
      .is('sd_last_checked_at', null).not('sd_product_id','is',null).order('id',{ascending:true}).limit(1000);
    if (cursor !== null) q = q.gt('id', cursor);
    const {data,error} = await q; if (error) throw new Error(JSON.stringify(error));
    out.push(...data); if (data.length<1000) break; cursor = data[data.length-1].id;
  }
  return out;
})();
const ocount = x => Array.isArray(x?.set_options) ? x.set_options.length : (x?.set_options ? Object.keys(x.set_options).length : 0);
console.log(JSON.stringify({
  next40: [pd[0]?.id, pd[39]?.id], next41: pd[40]?.id,
  optionsSum40: pd.slice(0,40).reduce((a,x)=>a+ocount(x),0), options41: ocount(pd[40]),
}, null, 2));

const statuses = [];
cursor = null;
for (let g=0; g<10; g++) {
  let q = db.from('products_admin').select('id,status,stock,sd_last_checked_at,sd_product_id,name').order('id',{ascending:true}).limit(1000);
  if (cursor !== null) q = q.gt('id', cursor);
  const {data,error} = await q; if (error) throw new Error(JSON.stringify(error));
  statuses.push(...data); if (data.length<1000) break; cursor = data[data.length-1].id;
}
console.log(JSON.stringify({
  count: statuses.length,
  checked: statuses.filter(x=>x.sd_last_checked_at).length,
  nullChecked: statuses.filter(x=>!x.sd_last_checked_at).length,
  inactive: statuses.filter(x=>x.status==='inactive').length,
  stock0: statuses.filter(x=>x.stock===0).length,
  stock0active: statuses.filter(x=>x.stock===0 && x.status==='active').map(x=>x.id),
  endMarkerActive: statuses.filter(x=>(x.name||'').includes('【販売終了】') && x.status==='active').length,
}, null, 2));
