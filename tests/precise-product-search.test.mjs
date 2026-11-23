import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {normalizeSearch,matchesSearch} from '../src/lib/productSearch.ts';
import {queryCatalogLocally} from '../src/lib/catalogQuery.ts';
test('multilingual precision agrees between SQL and browser with stable ranks and bound filters',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create role anon; create role authenticated; create table products(id bigint primary key,name text,name_en text,name_i18n jsonb,jan text,category text,subcategory text,brand text,search_text text,search_aliases text[],tags text[],description text,wholesale_price integer,reviews integer,discount integer,created_at timestamptz);
 create function catalog_can_see_prices() returns boolean language sql as $$select false$$;
 create function catalog_card_json(p products,prices boolean) returns jsonb language sql as $$select jsonb_build_object('id',p.id,'name',p.name)$$;`);
 const products=[
 {id:167,name:'ビオレ UV アクアリッチ 70g',nameEn:'Biore UV Aqua Rich 70g',nameI18n:{ko:'비오레 선크림 70g',zh:'碧柔防晒霜70g',vi:'Kem chống nắng Bioré 70g',th:'ครีมกันแดด บิโอเร 70g',id:'Tabir surya Biore 70g'},jan:'4901301413246',brand:'ビオレ',category:'Sun Care',description:'Waterproof sunscreen',tags:[],createdAt:'2026-09-01T00:00:00Z'},
 {id:168,name:'ボディクリーム',nameEn:'Body Cream',nameI18n:{ko:'바디 크림'},jan:'4901301413247',brand:'別ブランド',category:'Body Care',description:'Compare with Biore UV Aqua Rich 70g',tags:[],createdAt:'2026-10-01T00:00:00Z'},
 {id:169,name:'ビオレ UV セラム',nameEn:'Biore UV Serum',nameI18n:{ko:'비오레 선크림 세럼'},jan:'4901301413999',brand:'ビオレ',category:'Sun Care',description:'Serum',tags:[],createdAt:'2026-10-02T00:00:00Z'}
 ];
 for(const p of products)await db.query('insert into products(id,name,name_en,name_i18n,jan,brand,category,description,tags,created_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[p.id,p.name,p.nameEn,JSON.stringify(p.nameI18n),p.jan,p.brand,p.category,p.description,p.tags,p.createdAt]);
 await db.exec(await fs.readFile('supabase/migrations/20261015_precise_product_search.sql','utf8'));
 await db.exec(await fs.readFile('supabase/migrations/20261017_multilingual_search_taxonomy.sql','utf8'));
 await db.exec(await fs.readFile('supabase/migrations/20261104_catalog_taxonomy_normalization.sql','utf8'));
 await db.query('update products set search_aliases=search_aliases');
 for(const query of ['선케어','바디케어','サンケア','防晒','비오레 선크림','碧柔','ครีมกันแดด','chong nang','tabir surya','ＢＩＯＲＥ uv','ビオレ UV','Biore UV Aqua Rich 70 g','4901301413246','4901301413240','167','; drop table products;','']){
  const sql=(await db.query("select catalog_list($1,null,null,null,null,'relevance',12,0) as page",[query])).rows[0].page;
  const local=queryCatalogLocally(products,{search:query,sort:'relevance',limit:12},{canSeePrices:false});
  assert.deepEqual(sql.items.map(p=>p.id),local.items.map(p=>p.id),query);
  assert.equal(sql.total,local.total,query);
 }
 for(const text of ['Ｂｉｏｒé ＳＰＦ５０＋','ビオレ','비오레','ครีมกันแดด','70g','SPF50','Crème'])assert.equal((await db.query('select catalog_buyer_normalize($1) as value',[text])).rows[0].value,normalizeSearch(text),text);
 const filtered=(await db.query("select catalog_list('biore','Sun Care',array['ビオレ'],null,null,'relevance',1,1) as page")).rows[0].page;
 assert.equal(filtered.total,2);assert.equal(filtered.items.length,1);
 await db.query("update products set name_i18n=jsonb_set(name_i18n,'{ko}','\"새로운 번역\"'::jsonb) where id=167");
 assert.equal((await db.query("select catalog_list('새로운 번역',null,null,null,null,'relevance',12,0) as page")).rows[0].page.items[0].id,167);
 assert.equal(matchesSearch(products[0],'4901301413240'),false);
 }finally{await db.close();}
});
