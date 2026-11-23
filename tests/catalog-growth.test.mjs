import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {PGlite} from '@electric-sql/pglite';
import {growthNameValid,growthSeed} from '../src/lib/catalogGrowth.ts';
test('growth proposals use stored translations, preserve stable slugs and reject untranslated names',()=>{
 assert.equal(growthNameValid('日本語'),false);assert.equal(growthNameValid('X'.repeat(121)),false);assert.equal(growthNameValid('Facial Wash 100ml'),true);
 const seed=growthSeed({candidate:'Facial Wash 100ml',product:{id:1,seoSlug:'keep-1',descriptionI18n:{en:{overview:'<p>A source-based description with product details.</p>'}}}});assert.equal(seed.slug,'keep-1');assert.equal(seed.description,'A source-based description with product details.');
});
test('growth launch is admin-only, atomic, price-preserving, audited and rejects stale approvals',async()=>{
 const db=new PGlite();const uid='00000000-0000-0000-0000-000000000001';try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;create function public.is_admin() returns boolean language sql as $$select coalesce(current_setting('test.admin',true),'false')='true'$$;
 create function public.contains_japanese(text) returns boolean language sql immutable as $$select $1 ~ '[ぁ-んァ-ン一-龯]'$$;
 create table members(id uuid primary key,auth_id uuid,is_admin boolean);insert into members values('${uid}','${uid}',true);
 create table products(id bigint primary key,name text,name_en text,name_en_status text,name_i18n jsonb,brand text,image text,description_i18n jsonb,description_i18n_status text,stock int,wholesale_price int,set_options jsonb,status text,seo_slug text,seo_title text,seo_description text,search_aliases text[],name_en_generated_at timestamptz,updated_at timestamptz);
 create table orders(id text primary key,payment_status text,total int,status text,date date);create table order_items(order_id text,product_snapshot jsonb,quantity int);create table product_name_enrichment_runs(id uuid,product_id bigint,created_at timestamptz);
 create function catalog_detail_json(p products,priced boolean) returns jsonb language sql as $$select to_jsonb(p)$$;
 create function approve_product_name_review(bigint,uuid,text,text,text,text,text[],text,uuid,timestamptz) returns products language sql as $$update products set name_en=$3,seo_slug=coalesce(seo_slug,$4),seo_title=$5,seo_description=$6,name_en_status='human_approved' where id=$1 returning *$$;
 insert into products(id,name,name_en,name_en_status,name_i18n,brand,image,description_i18n,description_i18n_status,stock,wholesale_price,set_options,status,updated_at) values(1,'洗顔100ml','洗顔100ml','pending','{"en":"Facial Wash 100ml","ko":"세안제 100ml"}','TEST','/photo.jpg','{"en":{"overview":"An English description with sufficient product details."}}','auto_approved',10,1000,'[{"id":"S1","unitsPerSet":1,"wholesalePrice":1000}]','active',now());
 `);
 await db.exec(readFileSync(new URL('../supabase/migrations/20261010_catalog_growth.sql',import.meta.url),'utf8'));
 await assert.rejects(db.query("select admin_growth_queue()"),/ADMIN_REQUIRED/);
 await db.exec("set test.admin='true'");let r=await db.query('select admin_growth_queue() as queue');assert.equal(r.rows[0].queue.summary.ready,1);const fingerprint=r.rows[0].queue.items[0].fingerprint;
 const args=[1,fingerprint,'Reviewed Wash 100ml','reviewed-wash-100ml-1','Reviewed Wash | WELMES','Source-based product description for wholesale business buyers.',true,true];
 await assert.rejects(db.query('select admin_launch_product($1,$2,$3,$4,$5,$6,$7,$8)',[...args.slice(0,6),false,true]),/REVIEW_CONFIRMATION_REQUIRED/);
 r=await db.query('select admin_launch_product($1,$2,$3,$4,$5,$6,$7,$8) as p',args);assert.equal(r.rows[0].p.name_en_status,'human_approved');assert.equal(r.rows[0].p.name_i18n.en,'Reviewed Wash 100ml');assert.equal(r.rows[0].p.name_i18n.ko,'세안제 100ml');assert.equal(r.rows[0].p.wholesale_price,1000);assert.equal(r.rows[0].p.stock,10);
 await assert.rejects(db.query('select admin_launch_product($1,$2,$3,$4,$5,$6,$7,$8)',args),/PRODUCT_CHANGED_RELOAD/);
 assert.equal((await db.query('select count(*)::int as count from product_launch_reviews')).rows[0].count,1);
 await db.exec("update products set stock=0 where id=1");r=await db.query('select growth_product_blockers(p) as blockers from products p');assert.ok(r.rows[0].blockers.includes('stock'));
 }finally{await db.close();}
});
