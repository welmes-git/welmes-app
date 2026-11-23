import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const product={id:9001,name:'ビオレ Test',name_en:'Biore Test',name_en_status:'auto_approved',brand:'ビオレ',category:'Skincare',image:'',tags:[],reviews:0,rating:0,stock:10,status:'active'};
test('search defaults to relevance and desktop suggestions use limited catalogue queries',async()=>{
 const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1440,height:1000}});const queries=[];
 try{
  await page.route('**/api/traffic**',r=>r.fulfill({status:204}));
  await page.route('**/*.supabase.co/**',r=>{const url=r.request().url();if(url.includes('/rpc/catalog_list')){queries.push(r.request().postDataJSON());return r.fulfill({contentType:'application/json',body:JSON.stringify({items:[product],total:1})});}return r.fulfill({contentType:'application/json',body:JSON.stringify(url.includes('/rpc/catalog_facets')?{brands:[['ビオレ',1]],total:1}:[])});});
  await page.goto('http://127.0.0.1:3000/ko/products?search=Biore');
  await page.locator('main').getByText('Biore Test',{exact:true}).waitFor();
  assert.ok(queries.some(q=>q.p_search==='Biore'&&q.p_sort==='relevance'));
  await page.getByRole('checkbox',{name:'Biore',exact:true}).check();
  await page.waitForFunction(()=>true);
  await page.waitForTimeout(400);
  assert.ok(queries.some(q=>q.p_search==='Biore'&&q.p_brands?.includes('ビオレ')));
  assert.ok(page.url().includes('search=Biore'));
  const input=page.locator('header input').first();await input.fill('Biore');
  const suggestions=page.getByRole('navigation',{name:'일치하는 상품'});await suggestions.getByText('Biore Test',{exact:true}).waitFor();
  assert.ok(queries.some(q=>q.p_search==='Biore'&&q.p_sort==='relevance'&&q.p_limit===5));
  await input.press('Escape');await suggestions.waitFor({state:'hidden'});
 }finally{await browser.close();}
});
