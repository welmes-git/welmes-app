import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs';
const drafts=JSON.parse(fs.readFileSync('src/data/smily-method/drafts.json'));
const products=drafts.map((d,i)=>({id:9001+i,jan:d.jan,name:d.name,name_en:d.names.en,name_i18n:d.names,brand:d.brand,category:'Skincare',image:d.images[0],images:d.images,tags:['SMILY METHOD'],stock:0,status:'active'}));
test('supplier search finds registered products without a duplicate showcase',async()=>{
 const browser=await chromium.launch();const page=await browser.newPage();
 try{
 await page.route('**/api/traffic**',r=>r.fulfill({status:204}));
 await page.route('**/*.supabase.co/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(r.request().url().includes('/rpc/catalog_list')?{items:products,total:22}:r.request().url().includes('/rpc/catalog_facets')?{brands:[],total:0}:[])}));
 await page.goto('http://127.0.0.1:3000/ko/products?search=smily%20method');
 await page.locator('main a[href*="/products/9001"]').first().waitFor();
 assert.equal(await page.getByRole('region',{name:'SMILY METHOD',exact:true}).count(),0);
 assert.equal(await page.getByText('검색 결과가 없어요.',{exact:true}).count(),0);
 assert.ok(await page.locator('main a[href*="/products/"]').count()>=22);
 }finally{await browser.close();}
});
