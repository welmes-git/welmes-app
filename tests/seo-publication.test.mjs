import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {seoSourceHash} from '../scripts/lib/seo-jsonb.mjs';
import {buildProductSeo,productLocales} from '../src/lib/productSeo.ts';
import {mergeSeoManifest,validateSeoManifest} from '../server/seo-manifest.mjs';
import {checkSectionGuards} from '../scripts/lib/product-description-i18n.mjs';
const fixture={id:1,name:'洗顔 100g',name_en:'洗顔 100g',name_i18n:{en:'Face Wash 100g',ko:'세안제 100g',zh:'洁面乳 100g'},description:'洗顔料 100g',description_i18n:{en:{overview:'Face wash in a 100g pack.'},ko:{overview:'100g 용량의 세안제입니다.'},zh:{overview:'100g装洁面乳。'}},brand:'Test',category:'Cleansing',jan:'4900000000001'};

test('source-bound publication does not approve official names; source edits invalidate it, prices do not, deletions become tombstones',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create role anon;create role authenticated;create table public.products(id bigint primary key,name text,name_en text,name_i18n jsonb,brand text,category text,subcategory text,image text,images jsonb,discount integer,tags jsonb,rating numeric,reviews integer,description text,description_i18n jsonb,stock integer,status text,created_at timestamptz default now(),updated_at timestamptz default now(),seo_slug text,seo_title text,seo_description text,search_aliases jsonb,name_en_status text,jan text,description_i18n_status text,name_i18n_status text,wholesale_price numeric);
 create function public.product_seo_languages(text,jsonb,text,jsonb,text) returns text[] language sql immutable as $$select array['en']::text[]$$;
 create function public.catalog_detail_json(p public.products,p_prices boolean) returns jsonb language sql stable as $$select jsonb_build_object('seo_languages',public.product_seo_languages(p.name,p.name_i18n,p.description,p.description_i18n,p.description_i18n_status),'id',p.id)||case when p_prices then jsonb_build_object('price',p.wholesale_price) else '{}'::jsonb end$$;`);
 await db.exec(await fs.readFile(new URL('../supabase/migrations/20261102_product_seo_publication.sql',import.meta.url),'utf8'));
 await db.exec(await fs.readFile(new URL('../supabase/migrations/20261103_public_product_source_cache.sql',import.meta.url),'utf8'));
 await db.query(`insert into public.products(id,name,name_en,name_i18n,brand,category,description,description_i18n,jan,status,name_en_status,name_i18n_status,description_i18n_status,seo_slug,wholesale_price) values($1,$2,$3,$4,$5,$6,$7,$8,$9,'active','pending','translated','auto_approved','product-1',500)`,[fixture.id,fixture.name,fixture.name_en,fixture.name_i18n,fixture.brand,fixture.category,fixture.description,fixture.description_i18n,fixture.jan]);
 const hash=(await db.query('select public.product_seo_source_hash(p) as hash from public.products p')).rows[0].hash;
 assert.equal(hash,seoSourceHash(fixture));
 assert.equal((await db.query('select seo_content_hash from products_public')).rows[0].seo_content_hash,hash);
 const review={version:2,sourceHash:hash,nameState:'translated',descriptionState:'auto_approved',locales:['en','ja','ko','zh','zh-TW']};
 await assert.rejects(db.query('update products set seo_locale_review=$1',[{...review,sourceHash:'changed'}]),/SEO_SOURCE_CHANGED/);
 await assert.rejects(db.query('update products set seo_locale_review=$1',[{...review,locales:['private']}]),/INVALID_SEO_LANGUAGE/);
 await db.query('update products set seo_locale_review=$1',[review]);
 let p=(await db.query('select * from products_public')).rows[0];
 assert.equal(p.name_en_status,'pending');assert.equal(p.seo_readiness_version,2);assert.deepEqual(p.seo_languages,review.locales);
 assert.equal((await db.query('select catalog_detail_json(p,false) as data from products p')).rows[0].data.price,undefined);
 const before=(await db.query('select changed_at from catalog_seo_public')).rows[0].changed_at;
 await db.query('update products set wholesale_price=600,stock=9');
 p=(await db.query('select * from products_public')).rows[0];assert.deepEqual(p.seo_languages,review.locales);
 assert.equal((await db.query('select changed_at from catalog_seo_public')).rows[0].changed_at.getTime(),before.getTime());
 await db.query("update products set description_i18n=jsonb_set(description_i18n,'{ko,overview}','\"다른 용량\"')");
 assert.deepEqual((await db.query('select seo_languages from products_public')).rows[0].seo_languages,[]);
 assert.deepEqual((await db.query('select seo_languages from catalog_seo_public')).rows[0].seo_languages,[]);
 await db.query('delete from products where id=1');assert.equal((await db.query('select status from catalog_seo_public')).rows[0].status,'deleted');
 }finally{await db.close();}
});
test('certified translations use the visible localized name; unreviewed locales and inactive products remain excluded',()=>{
 const p={id:1,name:fixture.name,nameEn:fixture.name_en,nameEnStatus:'pending',nameI18n:fixture.name_i18n,description:fixture.description,descriptionI18n:fixture.description_i18n,seoSlug:'product-1',seoReadinessVersion:2,seoLanguages:['en','ja','ko','zh','zh-TW'],status:'active',brand:'Test',category:'Cleansing',image:'/image.jpg',reviews:0,rating:0};
 const en=buildProductSeo(p,'https://www.welmes.business','en');assert.equal(en.indexable,true);assert.match(en.title,/Face Wash 100g/);assert.doesNotMatch(en.title,/洗顔/);assert.match(en.description,/100g pack/);
 const ko=buildProductSeo(p,'https://www.welmes.business','ko');assert.equal(ko.indexable,true);assert.match(ko.title,/세안제 100g 도매/);assert.match(ko.description,/세안제/);
 assert.equal(buildProductSeo(p,'https://www.welmes.business','fr').indexable,false);
 const nativeOnly=buildProductSeo({...p,seoLanguages:['ko']},'https://www.welmes.business','ko');
 assert.equal(nativeOnly.alternates.find(l=>l.language==='x-default').href,'https://www.welmes.business/ko/products/1/product-1');
 assert.deepEqual(productLocales({...p,status:'inactive'}),[]);
 assert.equal(buildProductSeo({...p,seoReadinessVersion:undefined},'https://www.welmes.business','ko').indexable,false);
});
test('compact sitemap metadata merges source edits and tombstones without accepting price fields',()=>{
 const now=new Date().toISOString();const row={id:1,status:'active',seo_slug:'product-1',seo_languages:['en','ko'],changed_at:now,seo_readiness_version:2};
 const manifest=validateSeoManifest({version:2,generatedAt:now,products:[row]});
 assert.equal(mergeSeoManifest(manifest,[]).length,1);
 assert.equal(mergeSeoManifest(manifest,[{...row,status:'inactive',seo_languages:[]}]).length,0);
 assert.equal(mergeSeoManifest(manifest,[{...row,status:'deleted',seo_slug:null,seo_languages:[]}]).length,0);
 assert.throws(()=>mergeSeoManifest(manifest,[{...row,wholesale_price:500}]),/Invalid public SEO/);
 assert.throws(()=>mergeSeoManifest(manifest,[{...row,seo_languages:['private']}]),/Invalid public SEO/);
});
test('short dispatch translations can expand naturally while numbers, units and excessive copy remain guarded',()=>{
 assert.deepEqual(checkSectionGuards('shipping','5営業日以内','Ipinapadala sa loob ng 5 araw ng negosyo.'),[]);
 assert.ok(checkSectionGuards('shipping','5営業日以内','Ships within 7 business days.').includes('number_mismatch'));
 assert.ok(checkSectionGuards('shipping','5営業日以内','5'+'a'.repeat(150)).includes('length_out_of_bounds'));
});
