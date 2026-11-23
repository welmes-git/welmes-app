import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {PGlite} from '@electric-sql/pglite';
const read=path=>fs.readFile(new URL('../'+path,import.meta.url),'utf8');
const sql=await read('supabase/migrations/20261119_market_rankings.sql');
const require=createRequire(import.meta.url);
const codes=[...new Set((await read('src/config/businessCountryCodes.ts')).match(/"[A-Z]{2}"/g).map(value=>JSON.parse(value)))];
const domain={};vm.runInNewContext(ts.transpileModule(await read('src/lib/marketRanking.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,{exports:domain,require:name=>name==='zod'?require('zod'):{BUSINESS_COUNTRIES:codes},Intl,URLSearchParams});
async function fixture(){
 const pg=new PGlite();
 await pg.exec(`create role anon;create role authenticated;create role service_role;
 create table members(id uuid primary key,is_admin boolean default false);
 create table products(id bigint primary key,status text default 'active',category text default 'Skincare',brand text default 'Fixture',search_text text default 'test product');
 create table orders(id text primary key,member_id uuid references members(id),paid_at timestamptz,ship_to_country text default 'KR',shipping_address jsonb default '{"countryCode":"KR"}',payment_status text default 'paid',status text default 'processing',paid_amount numeric default 100,paid_currency text default 'JPY',refunded_amount numeric default 0,payment_review_required boolean default false,dispute_status text);
 create table order_items(id bigserial primary key,order_id text,product_snapshot jsonb,quantity integer default 1);
 create table paypal_refunds(order_id text,status text);
 create function catalog_search_tokens(text) returns text[] language sql immutable as $$select case when trim($1)='' then null else string_to_array(lower(trim($1)),' ') end$$;
 insert into products(id) values(1),(2),(3);
 insert into members(id) select ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,20) i;
 `);await pg.exec(sql);
 const refresh=async until=>pg.query('select refresh_market_rankings($1)',[until??new Date(Date.now()-60000).toISOString()]);
 const page=async(country='KR',days=30,category='',page=1,search='',brand='')=>(await pg.query('select market_ranking_page($1,$2,$3,$4,$5,$6) data',[country,days,category,page,search,Array.isArray(brand)?brand:brand?[brand]:[]])).rows[0].data;
 const seed=async()=>pg.exec(`insert into orders(id,member_id,paid_at) select 'order-'||i,('00000000-0000-0000-0000-'||lpad((1+(i-1)%10)::text,12,'0'))::uuid,now()-interval '1 day' from generate_series(1,20) i;
 insert into order_items(order_id,product_snapshot) select id,'{"id":1}' from orders;
 insert into order_items(order_id,product_snapshot,quantity) select id,'{"id":2}',1000000 from orders where member_id::text like '%1' or member_id::text like '%2' or member_id::text like '%3' or member_id::text like '%4' or member_id::text like '%5';`);
 return {pg,refresh,page,seed};
}
test('real paid orders drive market/global rankings; duplicate buyers, variants and quantities do not inflate rank; ties share rank',async()=>{
 const {pg,refresh,page,seed}=await fixture();try{
  assert.equal((await page()).status,'unavailable');await seed();
  await pg.exec(`insert into order_items(order_id,product_snapshot) select id,'{"id":1}' from orders;
   insert into order_items(order_id,product_snapshot) select id,'{"id":3}' from orders;
   insert into order_items(order_id,product_snapshot) values('order-1','{"id":"999999999999999999999999999999999"}'),('order-1','{"id":"bad"}');`);
  await refresh();const kr=await page();assert.equal(kr.status,'ready');assert.deepEqual(kr.items,[{id:1,rank:1},{id:3,rank:1},{id:2,rank:3}]);
  assert.deepEqual((await page('GLOBAL')).items,kr.items);assert.equal((await page('TW')).status,'insufficient');
  assert.equal((await pg.query("select buyers from ranking_scores where country='KR' and days=30 and product_id=1")).rows[0].buyers,10);
  assert.equal(JSON.stringify(kr).includes('buyers'),false);assert.doesNotMatch(JSON.stringify(kr),/member_id|paid_amount|shipping_address|order-1/);
  assert.deepEqual(domain.parseRankingSnapshot(kr,{country:'KR',days:30,page:1}).items.map(x=>x.id),[1,3,2]);
 }finally{await pg.close();}
});
test('sample gates suppress sparse markets and products, separate 7/30-day windows, and filter real taxonomy/search/brand before pagination',async()=>{
 const {pg,refresh,page,seed}=await fixture();try{
  await seed();await pg.exec("update orders set paid_at=now()-interval '10 days'; update products set category='Sun Care',brand='SUN',search_text='sun cream' where id=2;");await refresh();
  assert.equal((await page('KR',7)).status,'insufficient');assert.deepEqual((await page('KR',30,'Sun Care')).items,[{id:2,rank:1}]);
  assert.deepEqual((await page('KR',30,'',1,'sun','SUN')).items,[{id:2,rank:1}]);assert.equal((await page('KR',30,'',1,'',['SUN','Fixture'])).total,2);assert.equal((await page('KR',30,'',1,'unknown')).total,0);
  assert.equal((await page('KR',30,'',2)).items.length,0);
  await pg.exec("delete from orders where id='order-20'");await refresh();assert.equal((await page()).status,'insufficient');
 }finally{await pg.close();}
});
test('unpaid/cancelled/admin/refunded/disputed/unknown-payment records do not qualify; country conflicts cannot leak into local rankings',async()=>{
 const {pg,refresh,page,seed}=await fixture();try{
  await seed();await pg.exec(`update orders set payment_status='unpaid' where id='order-1';`);await refresh();assert.equal((await page()).status,'insufficient');
  await pg.exec("update orders set payment_status='paid';update orders set shipping_address='{\"countryCode\":\"TW\"}'");await refresh();assert.equal((await page()).status,'insufficient');assert.equal((await page('GLOBAL')).status,'ready');
  const exclusions=["status='cancelled'","paid_at=null","paid_at=now()+interval '1 day'","paid_amount=0","paid_amount='NaN'","paid_currency='jpy'","refunded_amount=null","refunded_amount=1","payment_review_required=true","payment_review_required=null","dispute_status='open'"];
  for(const update of exclusions){await pg.exec('begin');await pg.exec('update orders set '+update);await refresh();assert.equal((await page('GLOBAL')).status,'insufficient',update);await pg.exec('rollback');}
  await pg.exec('begin;update members set is_admin=true');await refresh();assert.equal((await page('GLOBAL')).status,'insufficient');await pg.exec('rollback');
  await pg.exec("insert into paypal_refunds select id,'PENDING' from orders");await refresh();assert.equal((await page('GLOBAL')).status,'insufficient');
 }finally{await pg.close();}
});
test('public API is read-only, bounded and rejects invalid parameters; refresh/table access stays private; failed rebuild retains prior snapshot',async()=>{
 const {pg,refresh,page,seed}=await fixture();try{
  await seed();await refresh();const before=await page();
  for(const args of [['ZZ'],['kr'],[null],['KR',8],['KR',null],['KR',30,'',0],['KR',30,'',10001],['KR',30,'x'.repeat(101)],['KR',30,'',1,'x'.repeat(201)]]) await assert.rejects(()=>page(...args),/INVALID_RANKING_QUERY/);
  await assert.rejects(()=>refresh('2099-01-01'),/INVALID_RANKING_PERIOD/);assert.deepEqual((await page()).items,before.items);
  await pg.exec('set role anon');assert.equal((await page()).status,'ready');
  for(const table of ['orders','order_items','members','ranking_scores','ranking_generation','ranking_markets'])await assert.rejects(()=>pg.query('select * from '+table),/permission denied/);
  await assert.rejects(()=>refresh(),/permission denied/);await pg.exec('reset role;set role authenticated');await assert.rejects(()=>refresh(),/permission denied/);
  await pg.exec("reset role;update ranking_generation set generated_at=now()-interval '4 hours'");assert.equal((await page()).status,'stale');assert.equal((await page()).items.length,0);
  await refresh();await pg.exec("alter table ranking_scores add constraint fail_rebuild check(buyers>100) not valid");await assert.rejects(()=>refresh(),/fail_rebuild/);assert.deepEqual((await page()).items,before.items);
 }finally{await pg.close();}
});
test('6000-SKU fixture paginates in SQL, drops inactive products and reads snapshots without querying order history',async()=>{
 const {pg,refresh,page,seed}=await fixture();try{
  await seed();await pg.exec(`insert into products(id,category) select i,'Household' from generate_series(4,6000) i;
   insert into order_items(order_id,product_snapshot) select o.id,jsonb_build_object('id',p.id) from orders o cross join products p where p.id>3;
   analyze products;analyze orders;analyze order_items;`);
  const start=performance.now();await refresh();const aggregateMs=performance.now()-start;
  const startRead=performance.now();const first=await page();const readMs=performance.now()-startRead;
  assert.equal(first.total,5999);assert.equal(first.items.length,24);assert.equal((await page('KR',30,'',250)).items.length,23);
  assert.equal(new Set([...first.items,...(await page('KR',30,'',2)).items].map(x=>x.id)).size,48);
  await pg.exec("update products set status='inactive' where id=1");assert.equal((await page()).total,5998);
  await pg.exec('drop table orders cascade;drop table order_items');assert.equal((await page()).items.length,24);
  console.log(JSON.stringify({fixture:'6000 products / 119970 line items',aggregateMs:Math.round(aggregateMs),snapshotReadMs:Math.round(readMs)}));
 }finally{await pg.close();}
});
test('query and response contracts reject ambiguous URLs and malformed data; locale keys and configured market identifiers match',async()=>{
 const valid=new URLSearchParams('sort=popular&country=TW&days=7&category=Sun+Care&page=2');assert.equal(domain.readRankingQuery(valid).valid,true);
 for(const raw of ['country=ZZ','country=kr','days=365','page=-1','page=1.5','country=TW&country=KR','days=7&days=30'])assert.equal(domain.readRankingQuery(new URLSearchParams(raw)).valid,false,raw);
 assert.equal(domain.readRankingQuery(new URLSearchParams('brand=SUN&brand=Fixture')).valid,true);
 assert.ok(domain.RANKING_MARKETS.every(code=>codes.includes(code)));
 const marketSeed=sql.split('on conflict do nothing')[0];for(const code of domain.RANKING_MARKETS)assert.ok(marketSeed.includes("('"+code+"')"));
 const english=JSON.parse(await read('src/locales/en/translation.json')).ranking;
 for(const locale of ['ja','zh','zh-TW','ko','es','fr','de','vi','th','id','fil','ru']){
  const messages=JSON.parse(await read(`src/locales/${locale}/translation.json`)).ranking;
  assert.deepEqual(Object.keys(messages).sort(),Object.keys(english).sort());
  for(const key of Object.keys(english))assert.deepEqual(messages[key].match(/{{\w+}}/g),english[key].match(/{{\w+}}/g),locale+':'+key);
 }
 const {pg,refresh,page,seed}=await fixture();try{
  await seed();await refresh();const snapshot=await page();
  for(const mutation of [x=>x.country='TW',x=>x.items.push({...x.items[0]}),x=>x.items[0].rank=0,x=>x.items[0].buyers=999,x=>x.total=0,x=>x.status='insufficient',x=>x.generatedAt=null,x=>x.page=2]){
   const malformed=structuredClone(snapshot);mutation(malformed);assert.throws(()=>domain.parseRankingSnapshot(malformed,{country:'KR',days:30,page:1}),/INVALID_RANKING_RESPONSE/);
  }
 }finally{await pg.close();}
});
test('publication gates are independent: ten market buyers, twenty orders and five buyers per product; UTC windows are half-open',async()=>{
 const {pg,refresh,page,seed}=await fixture();try{
  await seed();const until='2020-10-26T00:00:00Z';
  await pg.exec(`update orders set paid_at='2020-10-20T00:00:00Z';
   insert into order_items(order_id,product_snapshot) select id,'{"id":3}' from orders where member_id::text like '%1' or member_id::text like '%2' or member_id::text like '%3' or member_id::text like '%4';`);
  await refresh(until); // historical snapshot is deliberately withheld as stale, even if generated now
  assert.equal((await page()).status,'stale');
  assert.equal((await pg.query("select count(*) n from ranking_scores where product_id=3")).rows[0].n,0);
  await pg.exec(`insert into order_items(order_id,product_snapshot) values('order-5','{"id":3}')`);await refresh(until);
  assert.equal((await pg.query("select buyers from ranking_scores where product_id=3 and country='KR' and days=7")).rows[0].buyers,5);
  await pg.exec('begin');await pg.exec(`update orders set member_id='00000000-0000-0000-0000-000000000009' where member_id='00000000-0000-0000-0000-000000000010'`);await refresh(until);assert.equal((await pg.query('select count(*) n from ranking_scores')).rows[0].n,0);await pg.exec('rollback');
  await pg.exec(`update orders set paid_at='2020-10-19T00:00:00Z'`);await refresh(until);
  assert.ok((await pg.query("select count(*) n from ranking_scores where days=7")).rows[0].n>0,'inclusive start');
  await pg.exec(`update orders set paid_at='2020-10-18T23:59:59.999999Z'`);await refresh(until);
  assert.equal((await pg.query('select count(*) n from ranking_scores where days=7')).rows[0].n,0,'just before start');
  assert.ok((await pg.query('select count(*) n from ranking_scores where days=30')).rows[0].n>0);
  await pg.exec(`update orders set paid_at='2020-10-26T00:00:00Z'`);await refresh(until);
  assert.equal((await pg.query('select count(*) n from ranking_scores')).rows[0].n,0,'exclusive end');
 }finally{await pg.close();}
});
