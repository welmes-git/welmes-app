import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {queryCatalogLocally} from '../src/lib/catalogQuery.ts';
test('optimized SQL preserves ordering, page boundaries, filters and price permissions',async()=>{
 const db=new PGlite();
 try {
 await db.exec(`create table products(id bigint primary key,name text,category text,brand text,search_text text,wholesale_price integer,reviews integer,discount integer,created_at timestamptz);
 create function catalog_can_see_prices() returns boolean language sql as $$select current_setting('app.prices',true)='yes'$$;
 create function catalog_search_tokens(value text) returns text[] language sql as $$select case when coalesce(btrim(value),'')='' then null else string_to_array(lower(btrim(value)),' ') end$$;
 create function catalog_card_json(p products,prices boolean) returns jsonb language sql as $$select jsonb_build_object('id',p.id,'name',p.name) || case when prices then jsonb_build_object('wholesale_price',p.wholesale_price) else '{}'::jsonb end$$;`);
 const products=[{id:1,reviews:5,discount:10,wholesalePrice:100,createdAt:'2026-09-01T00:00:00Z',brand:'A',category:'Skin',name:'Alpha',search:'alpha skin'}, {id:2,reviews:5,discount:0,wholesalePrice:200,createdAt:'2026-09-30T00:00:00Z',brand:'B',category:'Sun',name:'Beta',search:'beta sun'}, {id:3,reviews:0,discount:30,wholesalePrice:300,createdAt:'2026-09-30T00:00:00Z',brand:'B',category:'Skin',name:'Gamma',search:'gamma skin'}, {id:4,reviews:0,discount:0,wholesalePrice:50,createdAt:'2026-09-30T00:00:00Z',brand:'A',category:'Sun',name:'Delta',search:'delta sun'}];
 for(const p of products)await db.query('insert into products values($1,$2,$3,$4,$5,$6,$7,$8,$9)',[p.id,p.name,p.category,p.brand,p.search,p.wholesalePrice,p.reviews,p.discount,p.createdAt]);
 await db.exec(await fs.readFile('supabase/migrations/20261014_catalog_read_performance.sql','utf8'));
 for(const prices of [true,false]){
 await db.exec(`set app.prices='${prices?'yes':'no'}'`);
 for(const sort of ['popular','recent','newest','price-low','price-high','discount']){
  const ids=[];
  for(const offset of [0,2]){
   const result=(await db.query('select catalog_list(null,null,null,null,null,$1,2,$2) as page',[sort,offset])).rows[0].page;
   assert.equal(result.total,4);ids.push(...result.items.map(p=>p.id));assert.equal('wholesale_price' in result.items[0],prices);
  }
  assert.deepEqual(ids,queryCatalogLocally(products,{sort},{canSeePrices:prices}).items.map(p=>p.id));
 }
 const filtered=(await db.query("select catalog_list('gamma',null,array['B'],null,null,'recent',12,0) as page")).rows[0].page;assert.deepEqual(filtered.items.map(p=>p.id),[3]);
 const priced=(await db.query("select catalog_list(null,null,null,100,200,'price-low',12,0) as page")).rows[0].page;assert.equal(priced.total,prices?2:4);
 }
 assert.equal((await db.query("select catalog_list(null,null,null,null,null,'newest',12,99) as page")).rows[0].page.items.length,0);
 const safe=(await db.query('select catalog_list(null,null,null,null,null,$1,12,0) as page',["popular; drop table products;"])).rows[0].page;assert.equal(safe.total,4);
 } finally {await db.close();}
});
