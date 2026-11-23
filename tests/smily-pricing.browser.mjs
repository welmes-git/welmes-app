import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import {loadLocalEnv} from '../scripts/lib/product-name-providers.mjs';
const drafts=JSON.parse(fs.readFileSync('src/data/smily-method/drafts.json'));
const rules=JSON.parse(fs.readFileSync('src/config/smilyPricing.json'));
const uid='00000000-0000-0000-0000-000000000001';
const user={id:uid,email:'buyer@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:new Date().toISOString()};
const member={id:uid,auth_id:uid,email:user.email,company_name:'Test buyer',status:'approved',is_admin:false,application_state:'submitted'};
const products=drafts.map((d,i)=>{const r=rules.find(r=>r.jan===d.jan);return {id:9001+i,jan:d.jan,name:d.name,name_en:d.names.en,name_i18n:d.names,brand:d.brand,category:'Skincare',image:d.images[0],images:d.images,tags:['SMILY METHOD'],description:d.contents,stock:0,status:'active',original_price:r.referencePriceJPY,wholesale_price:Math.ceil(r.referencePriceJPY*55/100),set_options:[{id:'SMILY_CASE',description:'Case',unitsPerSet:r.caseUnits,wholesalePrice:Math.ceil(r.referencePriceJPY*55/100)*r.caseUnits,originalPrice:r.referencePriceJPY*r.caseUnits}]};});
async function setup(browser,approved){const page=await browser.newPage({viewport:{width:1440,height:1000}});
 if(approved){const env=loadLocalEnv(),key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;const token=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;await page.addInitScript(({key,user,token})=>localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user})),{key,user,token});}
 await page.route('**/api/traffic**',r=>r.fulfill({status:204}));
 await page.route('**/*.supabase.co/**',r=>{const url=r.request().url();let body=[];const rows=approved?products:products.map(({original_price,wholesale_price,set_options,...p})=>p);
 if(url.includes('/auth/v1/user'))body=user;else if(url.includes('/rest/v1/members'))body=member;else if(url.includes('/rpc/smily_catalog'))body=rows;else if(url.includes('/rpc/catalog_by_ids'))body=rows.filter(p=>r.request().postDataJSON().p_ids.includes(p.id));else if(url.includes('/rpc/catalog_list'))body={items:rows,total:22};else if(url.includes('/rpc/catalog_facets'))body={brands:[],total:22};return r.fulfill({contentType:'application/json',body:JSON.stringify(body)});});return page;}
test('approved buyer sees tiered case price and unconfirmed stock prevents checkout',async()=>{const browser=await chromium.launch();const page=await setup(browser,true);try{
 await page.goto('http://127.0.0.1:3000/ko/brands/smily-method/products/4580554981940');
 await page.getByRole('heading',{name:'케이스 주문 가격',exact:true}).waitFor();
 await page.waitForURL('**/products/**');
 await page.getByText('선택한 케이스에 정가 대비 50% 가격 적용',{exact:true}).waitFor();
 assert.ok((await page.locator('main').textContent()).includes('744,000'));
 assert.equal(await page.getByRole('button',{name:'장바구니 담기',exact:true}).isDisabled(),true);
 assert.ok(await page.getByText('재고·공급 가능 수량 확인 후 주문할 수 있습니다. 주문 수량과 납기는 문의하기로 확인해 주세요.',{exact:true}).isVisible());
 assert.equal(await page.getByText('Test (6 pcs)',{exact:true}).count(),0);
 }finally{await browser.close();}});
test('guest sees approval gate and no case wholesale price',async()=>{const browser=await chromium.launch();const page=await setup(browser,false);try{
 await page.goto('http://127.0.0.1:3000/ko/brands/smily-method/products/4580554981940');
 await page.getByRole('heading',{name:'케이스 주문 가격',exact:true}).waitFor();
 assert.equal(await page.getByText('선택한 케이스에 정가 대비 50% 가격 적용',{exact:true}).count(),0);
 assert.ok(!(await page.locator('main').textContent()).includes('744,000'));
 }finally{await browser.close();}});
