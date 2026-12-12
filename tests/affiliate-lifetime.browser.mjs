import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {lifetimeBrowserServer} from './helpers/lifetime-browser-server.mjs';
import {lifetimeIds as ids} from './helpers/lifetime-affiliate-database.mjs';

test('local browser + real SQL: product and invitation signup, page navigation, cross-device lifetime checkout, product conflict and partner dashboard',async()=>{
 const h=await lifetimeBrowserServer();const {f,base,api,run}=h;const {db,as,rpc}=f;
 const browser=await chromium.launch();const errors=[];
 const context=async uid=>{
  const c=await browser.newContext({permissions:['clipboard-read','clipboard-write'],viewport:{width:1440,height:1000}});
  c.on('page',page=>{page.on('pageerror',error=>errors.push(error.message));page.on('response',async response=>{if(response.url().startsWith(api)&&response.status()>=400)console.log('LOCAL_API_FAILURE',response.url(),await response.text());});});
  await c.route('**/*',route=>{const origin=new URL(route.request().url()).origin;return [base,api].includes(origin)?route.continue():route.abort();});
  if(uid){const session=await run(()=>h.session(uid));await c.addInitScript(session=>{try{localStorage.setItem('sb-127-auth-token',JSON.stringify(session));localStorage.setItem('welmes-lang','en');}catch{/* Opaque third-party document. */}},session);}
  return c;
 };
 try{
  await fs.mkdir('output/lifetime-affiliate-20261210/browser',{recursive:true});
  const partner=await context(ids.partnerA);const p=await partner.newPage();p.on('pageerror',e=>errors.push(e.message));
  await run(async()=>{await as(ids.admin);await rpc('admin_issue_affiliate_offer',[f.partners[0],'browser-v2','Updated local terms for a disposable browser partner only.']);});
  await p.goto(base+'/partners/dashboard');
  await p.getByText('Updated local terms for a disposable browser partner only.').waitFor();
  const accept=p.getByRole('button',{name:'Record electronic acceptance'});
  assert.equal(await accept.isDisabled(),true);
  await p.getByRole('checkbox').first().check();
  await accept.click();
  await p.getByRole('heading',{name:'Share & Earn'}).waitFor();
  await p.goto(base+'/partners/links');
  await p.getByRole('button',{name:'Copy WELMES invitation link'}).click();await p.getByText('WELMES invitation link copied.',{exact:true}).waitFor();
  const productsPage=await partner.newPage();
  await productsPage.goto(base+'/partners/products');
  await productsPage.getByRole('heading',{name:'Share & Earn'}).waitFor();
  assert.equal(await productsPage.getByRole('button',{name:'Record electronic acceptance'}).count(),0);
  await productsPage.close();
  const invitation=await p.evaluate(()=>navigator.clipboard.readText());assert.match(invitation,/\/r\//);
  await p.screenshot({path:'output/lifetime-affiliate-20261210/browser/share-desktop.png',fullPage:true});
  // Link production RPC is also exercised by the existing product-button suite.
  const customerContext=await context();const customer=await customerContext.newPage();
  await customer.goto(base+'/r/'+f.links[0].product.code);await customer.getByRole('button',{name:'Continue with referral'}).click();await customer.waitForURL(/\/products\/900002/);
  await customer.goto(base+'/products/900003');await customer.goto(base+'/');await customer.goto(base+'/register');
  await customer.locator('#signup-name').fill('Synthetic customer');await customer.locator('#signup-email').fill('lifetime-c@example.test');await customer.locator('#signup-password').fill('synthetic-password-123');await customer.locator('button[type=submit]').click();
  await customer.getByText('Confirm your email address',{exact:false}).first().waitFor();
  const uid=await h.confirm('lifetime-c@example.test');await run(()=>f.approveBuyer(uid));
  await run(async()=>{await db.exec('reset role');assert.equal((await db.query('select r.partner_id from affiliate_member_referrals r join members m on m.id=r.member_id where m.auth_id=$1',[uid])).rows[0].partner_id,f.partners[0]);});
  // New context deliberately has no affiliate cookie. Auth is a local fixture;
  // account confirmation and the persisted relationship are real SQL triggers.
  const device=await context(uid);const buyer=await device.newPage();buyer.on('pageerror',e=>errors.push(e.message));
  await buyer.goto(base+'/products/900003');
  await buyer.waitForFunction(async()=>{const {useStore}=await import('/src/store/useStore.ts');return useStore.getState().isAuthenticated;});
  await buyer.evaluate(async()=>{const {supabase}=await import('/src/lib/supabase.ts');const {error}=await supabase.rpc('add_cart_batch',{p_key:crypto.randomUUID(),p_items:[{product_id:900003,set_option_id:'S',quantity:1}]});if(error)throw error;});
  await buyer.goto(base+'/checkout');await buyer.getByRole('button',{name:'Proceed to Shipping'}).click();
  for(const [placeholder,value] of [['ACME Trading Co., Ltd.','Synthetic Trading'],['John Smith','Synthetic Buyer'],['+82-10-1234-5678','+821012345678'],['123 Teheran-ro, Gangnam-gu','1 Test Street'],['Seoul','Seoul'],['06236','12345']])await buyer.getByPlaceholder(placeholder,{exact:true}).fill(value);
  await buyer.locator('select').filter({has:buyer.locator('option[value="KR"]')}).last().selectOption('KR');
  await buyer.getByRole('button',{name:'Place Order',exact:true}).click();
  await buyer.waitForFunction(()=>/ORD-\d{8}-[A-Z0-9]+/.test(document.body.innerText));
  const order=(await buyer.locator('body').innerText()).match(/ORD-\d{8}-[A-Z0-9]+/)[0];
  await run(async()=>{await db.exec('reset role');const a=(await db.query('select commission_type,partner_id from affiliate_order_attributions where order_id=$1',[order])).rows[0];assert.equal(a.commission_type,'lifetime_referral');assert.equal(a.partner_id,f.partners[0]);await as(ids.admin);await rpc('record_wire_payment',[order,'SYNTHETIC-BROWSER-WIRE',20000,'JPY',new Date().toISOString(),0,0]);});
  await buyer.goto(base+'/r/'+f.links[1].product.code);await buyer.getByRole('button',{name:'Continue with referral'}).click();await buyer.waitForURL(/\/products\/900002/);
  const conflict=await buyer.evaluate(async shipping=>{
   const db=await import('/src/lib/db.ts');const products=await db.fetchProductsByIds([900002,900003]);
   const items=products.map(product=>({product,quantity:1,setOption:product.setOptions[0]}));
   const result=await db.placeOrder({items,shipping,paymentMethod:'bank_transfer',chargeCurrency:'JPY',idempotencyKey:crypto.randomUUID()});if(result.error)throw Error(result.error);return result.order.orderId;
  },{company:'Synthetic Trading',recipient:'Synthetic Buyer',phone:'+821012345678',addressLine1:'1 Test Street',city:'Seoul',zipCode:'12345',countryCode:'KR',country:'South Korea'});
  await run(async()=>{await db.exec('reset role');const rows=(await db.query('select a.partner_id,a.commission_type,l.product_id from affiliate_order_attributions a join affiliate_order_lines l on l.attribution_id=a.id where a.order_id=$1 order by l.product_id',[conflict])).rows;assert.deepEqual(rows.map(r=>[r.partner_id,r.commission_type]),[[f.partners[1],'product_affiliate'],[f.partners[0],'lifetime_referral']]);assert.equal((await db.query('select r.partner_id from affiliate_member_referrals r join members m on m.id=r.member_id where m.auth_id=$1',[uid])).rows[0].partner_id,f.partners[0]);});
  await device.clearCookies();
  const subsequent=await buyer.evaluate(async shipping=>{const db=await import('/src/lib/db.ts');const [product]=await db.fetchProductsByIds([900003]);const result=await db.placeOrder({items:[{product,quantity:1,setOption:product.setOptions[0]}],shipping,paymentMethod:'bank_transfer',chargeCurrency:'JPY',idempotencyKey:crypto.randomUUID()});if(result.error)throw Error(result.error);return result.order.orderId;},{company:'Synthetic Trading',recipient:'Synthetic Buyer',phone:'+821012345678',addressLine1:'1 Test Street',city:'Seoul',zipCode:'12345',countryCode:'KR',country:'South Korea'});
  await run(async()=>{await db.exec('reset role');assert.equal((await db.query('select partner_id from affiliate_order_attributions where order_id=$1',[subsequent])).rows[0].partner_id,f.partners[0]);});
  await p.goto(base+'/partners/referrals');await p.getByText('Lifetime referred members',{exact:true}).waitFor();await p.getByText('Lifetime referral earnings',{exact:true}).waitFor();
  await p.screenshot({path:'output/lifetime-affiliate-20261210/browser/referrals-desktop.png',fullPage:true});
  await p.setViewportSize({width:390,height:900});await p.screenshot({path:'output/lifetime-affiliate-20261210/browser/referrals-mobile.png',fullPage:true});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const invitedContext=await context();const invited=await invitedContext.newPage();await invited.goto(invitation);await invited.getByRole('button',{name:'Continue with referral'}).click();await invited.waitForURL(base+'/');
  await invited.goto(base+'/register');await invited.locator('#signup-name').fill('Synthetic invitee');await invited.locator('#signup-email').fill('lifetime-d@example.test');await invited.locator('#signup-password').fill('synthetic-password-123');await invited.locator('button[type=submit]').click();await invited.getByText('Confirm your email address',{exact:false}).first().waitFor();
  const did=await h.confirm('lifetime-d@example.test');await run(async()=>{await db.exec('reset role');assert.equal((await db.query('select r.acquisition_source from affiliate_member_referrals r join members m on m.id=r.member_id where m.auth_id=$1',[did])).rows[0].acquisition_source,'invitation');});
  assert.deepEqual(errors,[]);
  await fs.writeFile('output/lifetime-affiliate-20261210/browser/result.json',JSON.stringify({status:'PASS_LOCAL_SIMULATION',product_signup:true,invitation_signup:true,cross_device_checkout:true,product_priority:true,cookie_deleted_direct_purchase:true,lifetime_order:order,conflict_order:conflict,subsequent_order:subsequent,suppressed_mail:h.suppressedMail,auth_delivery:'local fixture; hosted Auth not exercised',settlement:'separate real-SQL integration test; no transfer'},null,2));
 }catch(error){for(const c of browser.contexts())for(const p of c.pages())console.log('BROWSER_FAILURE',p.url(),(await p.locator('body').innerText()).slice(0,1600));throw error;}finally{await browser.close();await h.close();}
});
