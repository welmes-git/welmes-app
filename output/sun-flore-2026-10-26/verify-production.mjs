import fs from 'node:fs/promises';import assert from 'node:assert/strict';import crypto from 'node:crypto';
const origin='https://www.welmes.business';const path='/products/5997/sun-flore-natural-treatment-shampoo-280ml';
const report={checkedAt:new Date().toISOString(),deploymentId:'dpl_5ATG8f2cPb8F98sd1iAcNYVyDEHJ',pages:[],images:[]};
await Promise.all(['en','ja','ko','zh-TW'].map(async locale=>{
 const url=`${origin}/${locale}${path}`;const r=await fetch(url);const html=await r.text();
 assert.equal(r.status,200,url);assert.ok(html.includes('4595434919012'));assert.ok(html.includes('shampoo-280ml-6.webp'));
 assert.ok(html.includes('name="robots" content="index,follow"'));assert.ok(html.includes(`rel="canonical" href="${r.url}"`));
 assert.doesNotMatch(html,/"offers"|"aggregateRating"|wholesalePrice|setOptions/);
 report.pages.push({url:r.url,status:r.status,canonical:true,indexable:true,privateFields:false});
}));
const brand=await fetch(origin+'/ko/brands/sun-flore');const brandHtml=await brand.text();
assert.equal(brand.status,200);assert.match(brandHtml,/도매 견적 문의/);assert.ok(brandHtml.includes(path));
assert.doesNotMatch(brandHtml,/COMING SOON/);report.pages.push({url:origin+'/ko/brands/sun-flore',status:200,quoteOnly:true,registeredProductLinked:true});
const api=await fetch(origin+'/api/catalog?kind=page&brand=SUN%20FLORE&limit=24');const data=await api.json();
assert.equal(api.status,200);assert.equal(data.total,1);assert.equal(data.items[0].id,5997);assert.ok(data.items[0].tags.includes('quote-only'));report.publicApi={status:api.status,total:data.total,productId:data.items[0].id};
await Promise.all([1,2,3,4,5,6].map(async n=>{const url=origin+`/brands/sun-flore/shampoo-280ml-${n}.webp`;const r=await fetch(url);const bytes=Buffer.from(await r.arrayBuffer());const local=await fs.readFile(`public/brands/sun-flore/shampoo-280ml-${n}.webp`);assert.equal(r.status,200);assert.ok(bytes.equals(local));report.images.push({number:n,status:r.status,bytes:bytes.length,checksum:crypto.createHash('sha256').update(bytes).digest('hex')});}));
await fs.writeFile('output/sun-flore-2026-10-26/production-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
