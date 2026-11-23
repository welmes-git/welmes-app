import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { descriptionTargets, languageRows, translationOverview } from '../scripts/lib/translation-read.mjs';

const omitted = ['description','description_i18n','images','search_text','buyer_name_text','buyer_brand_text','buyer_search_text','buyer_exact_names','buyer_original_brand_text'];
const fixture = [
 {id:1,name:'Alpha',brand:'A',status:'active',description:'source',name_i18n:{fil:'pangalan',en:'Alpha'},description_i18n:{fil:{overview:'salin',extras:[]},en:{overview:'text'}},name_en_status:'pending'},
 {id:2,name:'Beta',brand:'B',status:'active',description:'source 2',name_i18n:{fil:'\u00A0',en:'Beta'},description_i18n:{fil:{overview:'\t',extras:[{value:'text'}]}},name_en_status:'review_required',name_i18n_manual_locked:true},
 {id:3,name:'Gamma',brand:'A',status:'inactive',description:'\uFEFF',name_i18n:null,description_i18n:null,name_en_status:null,description_i18n_status:'human_locked'},
 {id:4,name:'Delta',brand:'B',status:'active',description:'\t\n',name_i18n:{fil:''},description_i18n:{fil:{}},name_en_status:'pending'},
 {id:5,name:'Epsilon',brand:'C',status:'active',description:'source 5',name_i18n:{fil:'name'},description_i18n:{fil:{overview:'',size:42}},name_en_status:'pending',description_i18n_manual_locked:true},
];

async function database() {
 const db = new PGlite();
 await db.exec(`create role anon;create role authenticated;
 create function is_admin() returns boolean language sql as $$select coalesce(current_setting('app.admin',true),'')='yes'$$;
 create function catalog_search_tokens(value text) returns text[] language sql as $$select case when coalesce(btrim(value),'')='' then null else string_to_array(lower(btrim(value)),' ') end$$;
 create table products(id bigint primary key,name text,brand text,status text,description text,name_i18n jsonb,description_i18n jsonb,name_en_status text,name_i18n_manual_locked boolean,description_i18n_status text,description_i18n_manual_locked boolean,search_text text,created_at timestamptz,image text,images text[],wholesale_price int);
 create table suppliers(id text,is_internal boolean);create table product_supply(product_id bigint,supplier_id text);
 insert into suppliers values('internal',true),('external',false);insert into product_supply values(1,'internal'),(2,'external');
 set app.admin='yes';`);
 for (const p of fixture) await db.query(`insert into products values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'2026-10-01','image',array['one','two'],100)`,[p.id,p.name,p.brand,p.status,p.description,p.name_i18n,p.description_i18n,p.name_en_status,p.name_i18n_manual_locked??false,p.description_i18n_status??'pending',p.description_i18n_manual_locked??false,p.name.toLowerCase()]);
 await db.exec("alter table products add column name_i18n_status text");
 const source = await readFile('supabase/migrations/20261005_catalog_pagination.sql','utf8');
 await db.exec(source.slice(source.indexOf('create or replace function public.admin_product_page('),source.indexOf('-- ── 8. Privileges')));
 await db.exec(await readFile('supabase/migrations/20261031_egress_read_optimization.sql','utf8'));
 return db;
}

test('summary preserves original filters, totals, order and ids; strips only detail payload', async () => {
 const db=await database();
 try {
  for (const args of [[null,null,null,null,false,2,0,false],[null,null,null,null,false,2,2,false],['beta',null,null,null,false,50,0,false],['3',null,null,null,false,50,0,false],[null,'pending',null,null,false,50,0,false],[null,null,[1,3,5],null,false,50,0,false],[null,null,null,'B',false,50,0,false],[null,null,null,null,true,50,0,false],[null,null,null,null,false,2,0,true],[null,null,null,null,false,50,90,false]]) {
   const call = name => db.query(`select ${name}($1,$2,$3,$4,$5,$6,$7,$8) result`,args);
   const full=(await call('admin_product_page')).rows[0].result;
   const slim=(await call('admin_product_summary_page')).rows[0].result;
   const expected=structuredClone(full);
   for(const row of expected.items??[])for(const field of omitted)delete row[field];
   assert.deepEqual(slim,expected);
  }
  const data=(await db.query('select admin_product_summary_page() result')).rows[0].result;
  assert.equal('description' in data.items[0],false);
  assert.equal((await db.query('select description from products where id=1')).rows[0].description,'source');
 } finally {await db.close();}
});

test('translation aggregates preserve existing JS coverage semantics and bounded overview sample', async () => {
 const db=await database();
 try {
  const stats=(await db.query("select admin_translation_stats(array['fil','en']) result")).rows[0].result;
  assert.equal(stats.total,fixture.length);assert.equal(stats.active,4);assert.equal(stats.emptyDescription,2);
  assert.equal(stats.lockedName,1);assert.equal(stats.lockedDescription,2);
  for(const lang of ['fil','en']) {
   assert.equal(stats.names[lang],fixture.filter(p=>p.name_i18n?.[lang]?.trim()).length);
   assert.equal(stats.descriptions[lang],fixture.filter(p=>p.description_i18n?.[lang]&&Object.values(p.description_i18n[lang]).some(v=>typeof v==='string'&&v.trim()||Array.isArray(v)&&v.length)).length);
  }
  const result=(await db.query("select admin_translation_overview('fil',1) result")).rows[0].result;
  const active=fixture.filter(p=>p.status==='active'&&p.description.trim());
  const missing=active.filter(p=>!String(p.description_i18n?.fil?.overview||'').trim());
  assert.equal(result.totalActiveWithDescription,active.length);assert.equal(result.missingOverview,missing.length);
  assert.deepEqual(result.samples,missing.slice(0,1).map(({id,name,description})=>({id,name,description})));
  assert.deepEqual((await db.query("select admin_translation_overview('fil',0) result")).rows[0].result.samples,[]);
  await assert.rejects(db.query("select admin_translation_overview('fil);select',1)"),/invalid language/);
 } finally {await db.close();}
});

test('all new RPCs reject non-admin identities and are unavailable to anon', async () => {
 const db=await database();
 try {
  for(const signature of ['admin_product_summary_page(text,text,bigint[],text,boolean,integer,integer,boolean)','admin_translation_stats(text[])','admin_translation_overview(text,integer)']) {
   assert.equal((await db.query("select has_function_privilege('anon',$1,'execute') ok",[signature])).rows[0].ok,false);
   assert.equal((await db.query("select has_function_privilege('authenticated',$1,'execute') ok",[signature])).rows[0].ok,true);
  }
  await db.exec("set app.admin='no'");
  for(const name of ['admin_product_summary_page','admin_translation_stats','admin_translation_overview']) await assert.rejects(db.query(`select ${name}()`),/admin only/);
 } finally {await db.close();}
});

function mockRows(rows) {
 const calls=[];
 return { calls, from(table) {
  const call={table,after:0,size:1000};calls.push(call);
  const q={select(cols){call.cols=cols;return q;},or(filter){(call.filters??=[]).push(filter);return q;},gt(field,id){call.after=id;return q;},order(){return q;},limit(size){call.size=size;return q;},in(field,ids){call.ids=ids;return q;},then(resolve){return Promise.resolve({data:rows.filter(r=>r.id>call.after&&(!call.ids||call.ids.includes(r.id))).slice(0,call.size),error:null}).then(resolve);}};
  return q;
 }};
}

test('target reader applies ids/locks/status server-side and stops without scanning rest', async () => {
 const sb=mockRows(Array.from({length:100},(_,i)=>({id:i+1})));
 const found=[];
 for await(const row of descriptionTargets(sb,{ids:[99,3,3],pageSize:1})){found.push(row.id);break;}
 assert.deepEqual(found,[3]);assert.equal(sb.calls.length,1);
 assert.deepEqual(sb.calls[0].ids,[3,99]);assert.match(sb.calls[0].filters.join(' '),/pending,failed/);
 assert.match(sb.calls[0].filters.join(' '),/manual_locked/);assert.doesNotMatch(sb.calls[0].cols,/(^|,)description_i18n(,|$)/);
 const empty=mockRows([]);for await(const row of descriptionTargets(empty,{ids:[]}))assert.fail(String(row));assert.equal(empty.calls.length,0);
 const invalid=descriptionTargets(sb,{ids:[NaN]});await assert.rejects(invalid.next(),/invalid product ids/);
});

test('language detail reader requests a single language and preserves validator input shape', async () => {
 const sb=mockRows([{id:1,name:'A',local_name:'P',local_description:{overview:'T'},description:'source'}]);
 const rows=await languageRows(sb,'fil');assert.deepEqual(rows[0].description_i18n,{fil:{overview:'T'}});
 assert.deepEqual(rows[0].name_i18n,{fil:'P'});assert.match(sb.calls[0].cols,/description_i18n->fil/);
 assert.doesNotMatch(sb.calls[0].cols,/(^|,)description_i18n(,|$)/);
 await assert.rejects(languageRows(sb,'fil,description_i18n'),/invalid language/);
});

test('overview fails clearly instead of silently downloading all products', async () => {
 await assert.rejects(translationOverview({rpc:async()=>({error:{message:'unavailable'}})}),/unavailable/);
});

test('target keyset pagination and id chunks preserve unique ascending order', async () => {
 const sb=mockRows(Array.from({length:230},(_,i)=>({id:i+1})));
 const ids=Array.from({length:230},(_,i)=>230-i);
 const found=[];
 for await(const row of descriptionTargets(sb,{ids,pageSize:45}))found.push(row.id);
 assert.deepEqual(found,Array.from({length:230},(_,i)=>i+1));
 assert.ok(sb.calls.every(c=>c.ids.length<=200));
 assert.ok(sb.calls.length<10);
});

test('detailed language validation includes rows beyond PostgREST 1000-row cap', async () => {
 const sb=mockRows(Array.from({length:1005},(_,i)=>({id:i+1,local_name:'F',local_description:{size:'1g'}})));
 const rows=await languageRows(sb);
 assert.equal(rows.length,1005);assert.equal(rows.at(-1).id,1005);assert.equal(sb.calls.length,2);
 assert.equal(sb.calls[1].after,1000);
});
