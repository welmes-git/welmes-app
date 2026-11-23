import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {localeRoute,localePath,preferredLanguage,LOCALES} from '../src/lib/localeRouting.ts';
import {productLocaleReady,buildProductSeo} from '../src/lib/productSeo.ts';
import {PGlite} from '@electric-sql/pglite';
test('language paths preserve identity, root English, and explicit language preference',()=>{
 assert.deepEqual(localeRoute('/ko/products/123/slug'),{locale:'ko',path:'/products/123/slug',explicit:true,basename:'/ko'});
 assert.equal(localePath('/ko/products/123/slug','ja'),'/ja/products/123/slug');assert.equal(localePath('/ko','en'),'/');assert.equal(localeRoute('/checkout').path,'/checkout');
 assert.equal(preferredLanguage(['ko-KR'],'JP'),'ko');assert.equal(preferredLanguage(['ar'],'JP'),'ja');assert.equal(preferredLanguage(['en-US'],'KR'),'en');
});
const p={id:123,name:'テスト商品',nameEn:'Test Product',nameEnStatus:'human_approved',seoSlug:'test-product-123',status:'active',description:'説明\n\n使用方法\n洗う',descriptionI18nStatus:'auto_approved',nameI18n:{ko:'테스트 상품',vi:'Sản phẩm thử'},descriptionI18n:{ko:{overview:'설명',usage:'세안'},vi:{overview:'Mô tả'}},brand:'TEST',category:'Skincare',images:[],reviews:0,rating:0};
test('only approved, complete translations are advertised; canonical and language agree',()=>{
 assert.equal(productLocaleReady(p,'ko'),true);assert.equal(productLocaleReady(p,'vi'),false);assert.equal(productLocaleReady({...p,descriptionI18nStatus:'review_required'},'ko'),false);
 const seo=buildProductSeo(p,'https://www.welmes.business','ko');assert.match(seo.canonical,/\/ko\/products\/123/);assert.match(seo.title,/테스트 상품/);assert.equal(seo.jsonLd[0].inLanguage,'ko');assert.ok(!seo.alternates.some(a=>a.language==='vi'));
});
test('database sitemap eligibility agrees with complete product translation checks',async()=>{
 const db=new PGlite();try{await db.exec(readFileSync(new URL('../supabase/migrations/20261009_localized_seo.sql',import.meta.url),'utf8').replace('begin;','').split('-- Append')[0]);
 const r=await db.query('select public.product_seo_languages($1,$2::jsonb,$3,$4::jsonb,$5) as langs',[p.name,JSON.stringify(p.nameI18n),p.description,JSON.stringify(p.descriptionI18n),p.descriptionI18nStatus]);
 assert.deepEqual(r.rows[0].langs,LOCALES.filter(l=>productLocaleReady(p,l)));
 }finally{await db.close();}
});

test('public locale metadata endpoint returns only a country and cannot be shared-cache personalized',async()=>{
 const {default:handler}=await import('../api/locale.ts');const headers={};let body;handler({headers:{'x-vercel-ip-country':'JP','x-real-ip':'sensitive'}},{setHeader:(k,v)=>headers[k]=v,json:data=>body=data});assert.deepEqual(body,{country:'JP'});assert.match(headers['Cache-Control'],/private, no-store/);
 handler({headers:{'x-vercel-ip-country':'bad-value'}},{setHeader(){},json:data=>body=data});assert.deepEqual(body,{country:null});
});

test('Vercel rewritten SSR routes preserve filters and repeated query parameters',async()=>{
 const {resolvePath}=await import('../api/ssr.ts');
 assert.equal(resolvePath('/api/ssr?path=/ko/products/1&ref=locale-check',null),'/ko/products/1?ref=locale-check');
 assert.equal(resolvePath('/api/ssr?path=/ko/brands/smily-method&page=2&category=skincare&tag=a&tag=b',null),'/ko/brands/smily-method?page=2&category=skincare&tag=a&tag=b');
 assert.equal(resolvePath('/api/ssr?path=/ko/brands&category=skin','/ko/brands?category=skin'),'/ko/brands?category=skin');
});
