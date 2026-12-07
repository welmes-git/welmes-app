import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {chromium} from 'playwright';import {loadLocalEnv} from '../scripts/lib/product-name-providers.mjs';
const env=loadLocalEnv(),base='http://127.0.0.1:4203';
const uid='00000000-0000-0000-0000-000000000001';
const user={id:uid,email:'buyer@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:new Date().toISOString()};
const member={id:'10000000-0000-0000-0000-000000000001',auth_id:uid,email:user.email,company_name:'Sample Trading',representative:'Buyer',phone:'+817023010090',address:'Tokyo, Japan',business_number:'1234567890123',business_country:'JP',status:'approved',is_admin:false,application_state:'submitted'};
const token=`${Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')}.${Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
const session={access_token:token,refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user};
const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
const product={id:1,name:'Sample face mask',name_i18n:{en:'Sample face mask'},nameI18n:{en:'Sample face mask'},brand:'Sample',image:'/hero/hero-poster.jpg',wholesalePrice:1000};
const orders=[{id:'WM-20261002-001',member_id:member.id,member_name:member.company_name,status:'shipped',date:'2026-10-02',total:2000,subtotal:2000,vat:0,payment_status:'paid',payment_method:'paypal',charge_currency:'USD',charge_amount:25,tracking_number:'DEMO123',tracking_carrier:'DHL',po_number:'PO-TOKYO',order_items:[{product_snapshot:product,quantity:2}]},{id:'WM-20261001-002',member_id:member.id,status:'pending',date:'2026-10-01',total:10000,subtotal:10000,vat:0,payment_status:'unpaid',payment_method:'bank_transfer',order_items:[]},{id:'PRIVATE-OTHER',member_id:'other',status:'pending',date:'2026-10-02',total:999999,order_items:[]}];
let server,browser;
before(async()=>{server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4203','--strictPort'],{stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Startup timeout')),15000);server.stdout.on('data',b=>{if(String(b).includes('127.0.0.1:4203')){clearTimeout(timer);resolve();}});});browser=await chromium.launch();});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});
async function setup(page,{failOrders=false,failSave=false,language='en'}={}){
 const result={patch:null,failOrders,failSave,orders,cart:[]};
 await page.addInitScript(({key,session,language})=>{localStorage.setItem(key,JSON.stringify(session));localStorage.setItem('welmes-lang',language);},{key,session,language});
 await page.route('**/*.supabase.co/**',async route=>{
  const url=route.request().url();let body=[];
  if(url.includes('/rest/v1/rpc/update_my_contact')) {
   result.patch=route.request().postDataJSON();
   if(result.failSave){result.failSave=false;return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:'Test failure'})});}
   body={...member,phone:result.patch.p_phone,address:result.patch.p_address};
  } else if(url.includes('/auth/v1/user'))body=user;
  else if(url.includes('/rest/v1/members')){
   if(route.request().method()==='PATCH'){
    result.patch=route.request().postDataJSON();
    if(result.failSave){result.failSave=false;return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:'Test failure'})});}body=[];
   }else body=member;
   }else if(url.includes('/rest/v1/rpc/member_order_page')){
   if(result.failOrders)return route.fulfill({status:400,json:{message:'Test failure'}});
   const {p_status,p_search}=route.request().postDataJSON();
   const owned=result.orders.filter(o=>o.member_id===member.id);
   const matches=owned.filter(o=>(p_status==='all'||p_status===o.status||(p_status==='unpaid'&&o.payment_status==='unpaid')||(p_status==='active'&&['pending','processing','shipped'].includes(o.status))) && JSON.stringify(o).toLowerCase().includes(p_search.toLowerCase()));
   body={items:matches,more:false,counts:{all:owned.length,unpaid:owned.filter(o=>o.payment_status==='unpaid').length,active:owned.filter(o=>['pending','processing','shipped'].includes(o.status)).length}};
  }else if(url.includes('/rest/v1/rpc/add_cart_batch')){
   const {p_items}=route.request().postDataJSON();
   result.cart=p_items.map(i=>({product_snapshot:{id:i.product_id,name:'Current face mask',brand:'Sample',wholesalePrice:1500,tags:[],stock:20},quantity:i.quantity,set_option:null}));
   return route.fulfill({json:result.cart});
  }else if(url.includes('/rest/v1/cart_items')){body=result.cart;
  }else if(url.includes('/rest/v1/orders')){
   if(result.failOrders)return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:'Test failure'})});body=orders;
  }else if(url.includes('catalog_facets'))body={total:0,brands:[],price_min:0,price_max:0};
  else if(url.includes('catalog_page'))body={total:0,items:[]};
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });return result;
}
test('overview, order filters, frozen currency, expansion and mobile layouts work',async()=>{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await setup(page);await page.goto(base+'/account',{waitUntil:'domcontentloaded'});await page.getByText('Recent orders',{exact:true}).waitFor();assert.equal(await page.getByRole('link',{name:'Quotations',exact:true}).getAttribute('href'),'/quotations');assert.equal(await page.getByRole('link',{name:'Trade documents',exact:true}).getAttribute('href'),'/trade-documents');await page.getByText('WM-20261002-001',{exact:true}).waitFor();
  assert.equal(await page.getByText('PRIVATE-OTHER',{exact:true}).count(),0);await page.screenshot({path:'/tmp/welmes-account-desktop.png',fullPage:true});
  await page.getByRole('button',{name:'My Orders',exact:true}).click();await page.waitForURL('**/account?tab=orders');
  await page.getByLabel('Order status',{exact:true}).selectOption('unpaid');assert.equal(await page.getByText('WM-20261002-001',{exact:true}).count(),0);
  await page.getByLabel('Order status',{exact:true}).selectOption('all');await page.getByPlaceholder('Search order, PO, product or tracking number').fill('PO-TOKYO');await page.getByText('WM-20261002-001',{exact:true}).click();
  await page.getByText('Sample face mask',{exact:true}).waitFor();assert.ok(await page.getByText('$25.00',{exact:true}).count());assert.equal(await page.locator('main button a').count(),0);
  await page.getByPlaceholder('Search order, PO, product or tracking number').fill('no-match');await page.getByText('No orders match these filters.',{exact:true}).waitFor();await page.getByRole('button',{name:'Clear filters',exact:true}).click();
  await page.setViewportSize({width:375,height:900});await page.screenshot({path:'/tmp/welmes-account-mobile.png',fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
test('profile validates international phone, preserves changes on failure and excludes review fields',async()=>{
 const page=await browser.newPage();
 try{
  const result=await setup(page,{failSave:true});await page.goto(base+'/account?tab=account',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Save Changes',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Save Changes',exact:true}).isDisabled(),true);
  assert.equal(await page.getByLabel('Company Name',{exact:true}).getAttribute('readonly'),'');await page.getByLabel('Business Address',{exact:true}).fill('Updated Tokyo');await page.getByLabel('Phone Number',{exact:true}).fill('123');await page.getByRole('button',{name:'Save Changes',exact:true}).click();assert.equal(result.patch,null);
  await page.getByLabel('Phone Number',{exact:true}).fill('070-2301-0090');await page.getByRole('button',{name:'Save Changes',exact:true}).click();await page.waitForTimeout(100);assert.equal(await page.getByLabel('Business Address',{exact:true}).inputValue(),'Updated Tokyo');
  await page.getByRole('button',{name:'Save Changes',exact:true}).click();await page.waitForTimeout(100);assert.equal(result.patch.p_phone,'+817023010090');assert.equal('business_number' in result.patch,false);assert.equal('status' in result.patch,false);
  await page.getByLabel('Business Address',{exact:true}).fill('Unsaved');await page.getByRole('button',{name:'Discard changes',exact:true}).click();assert.equal(await page.getByLabel('Business Address',{exact:true}).inputValue(),'Updated Tokyo');
 }finally{await page.close();}
});
test('order errors have a retry state rather than a false empty history; all languages render',async()=>{
 const page=await browser.newPage();
 try{
  const result=await setup(page,{failOrders:true});await page.goto(base+'/account?tab=orders',{waitUntil:'domcontentloaded'});await page.getByRole('alert').waitFor();assert.equal(await page.getByText('No orders yet',{exact:true}).count(),0);
  result.failOrders=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await page.getByText('WM-20261002-001',{exact:true}).waitFor();
  for(const language of ['en','ja','zh','ko','es','fr','de','vi','th','id','ru']) {
   await page.evaluate(async lang=>{const {default:i18n}=await import('/src/i18n.ts');await i18n.changeLanguage(lang);},language);
   assert.equal((await page.locator('main').innerText()).includes('accountHub.'),false,language);
  }
 }finally{await page.close();}
});

test('submitted accounts cannot edit contact, and correction requests open the application flow',async()=>{
 for(const application_state of ['submitted','changes_requested']) {
  const page=await browser.newPage();
  try {
   await setup(page);
   await page.route('**/rest/v1/members*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...member,status:'pending',application_state})}));
   await page.goto(base+'/account?tab=account',{waitUntil:'domcontentloaded'});
   await page.getByRole('heading',{name:'Account Info',exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Save Changes',exact:true}).count(),0);
   if(application_state==='submitted')await page.getByText('Your application is under review. Business information cannot be edited during review.',{exact:true}).waitFor();
   else assert.equal(await page.getByRole('link',{name:'Edit application',exact:true}).getAttribute('href'),'/register');
  }finally{await page.close();}
 }
});
test('wishlist changes are confirmed by the server, failures do not show false state, and another browser reloads them',async()=>{
 const items=new Set([1]);let fail=true;
 const contexts=[];
 try{
  async function newPage(){
   const context=await browser.newContext();contexts.push(context);const page=await context.newPage();await setup(page);
   await page.route('**/rest/v1/rpc/*my_wishlist*',async route=>{
    const url=route.request().url();
    if(url.includes('set_my_wishlist')){
     if(fail){fail=false;return route.fulfill({status:400,contentType:'application/json',body:'{"message":"Test failure"}'});}
     const {p_product_id,p_saved}=route.request().postDataJSON();if(p_saved)items.add(p_product_id);else items.delete(p_product_id);
     return route.fulfill({status:204,body:''});
    }
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([...items])});
   });
   await page.goto(base+'/account',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(async()=>{const {useStore}=await import('/src/store/useStore.ts');return useStore.getState().wishlistOwner!==null&&!useStore.getState().wishlistLoading;});return page;
  }
  const a=await newPage();
  const toggle=()=>a.evaluate(async()=>{const {useStore}=await import('/src/store/useStore.ts');return {ok:await useStore.getState().toggleWishlist(1),ids:useStore.getState().wishlist};});
  assert.deepEqual(await toggle(),{ok:false,ids:[1]});assert.deepEqual(await toggle(),{ok:true,ids:[]});
  const b=await newPage();assert.deepEqual(await b.evaluate(async()=>{const {useStore}=await import('/src/store/useStore.ts');return useStore.getState().wishlist;}),[]);
 }finally{for(const context of contexts)await context.close();}
});

test('ordering again revalidates current catalogue and server quote before adding current prices',async()=>{
 const page=await browser.newPage();let quotePayload;const mutations=[];
 try {
  await setup(page);
  await page.route('**/rest/v1/rpc/catalog_by_ids',route=>route.fulfill({json:[{id:1,name:'Current face mask',name_en:'Current face mask',brand:'Sample',status:'active',stock:20,wholesale_price:1500,set_options:[],image:'/hero/hero-poster.jpg'}]}));
  await page.route('**/rest/v1/rpc/quote_order',route=>{quotePayload=route.request().postDataJSON();return route.fulfill({json:{lines:[{product_id:1,set_option_id:null,quantity:2,unit_price:1500,units:2,line_total:3000}],subtotal:3000,total:3000,shipping_fee:0,tax:0,total_units:2}});});
  page.on('request',request=>{if(request.method()!=='GET'&&/place_order|capture|paypal/.test(request.url()))mutations.push(request.url());});
  await page.goto(base+'/account?tab=orders');await page.getByRole('button',{name:'Order again',exact:true}).click();await page.waitForURL('**/checkout');
  const cart=await page.evaluate(async()=>{const {useStore}=await import('/src/store/useStore.ts');return useStore.getState().cart;});
  assert.equal(cart.length,1);assert.equal(cart[0].quantity,2);assert.equal(cart[0].product.wholesalePrice,1500);assert.equal(cart[0].product.name,'Current face mask');
  assert.deepEqual(quotePayload.p_items,[{product_id:1,set_option_id:null,quantity:2}]);assert.deepEqual(mutations,[]);
 }finally{await page.close();}
});
test('a changed or unavailable reordered product leaves the existing cart intact',async()=>{
 const page=await browser.newPage();let quoteRequests=0,cartWrites=0;
 try {
  await setup(page);
  await page.route('**/rest/v1/rpc/catalog_by_ids',route=>route.fulfill({json:[{id:1,name:'Current face mask',brand:'Sample',status:'active',stock:1,wholesale_price:1500,set_options:[]}]}));
  await page.route('**/rest/v1/rpc/quote_order',route=>{quoteRequests++;return route.fulfill({status:400,json:{message:'should not quote unavailable stock'}});});
  page.on('request',request=>{if(request.method()!=='GET'&&request.url().includes('cart_items'))cartWrites++;});
  await page.goto(base+'/account?tab=orders');await page.getByRole('button',{name:'Order again',exact:true}).click();await page.getByRole('alert').filter({hasText:'Some items changed'}).waitFor();
  const cart=await page.evaluate(async()=>{const {useStore}=await import('/src/store/useStore.ts');return useStore.getState().cart;});
  assert.deepEqual(cart,[]);assert.equal(quoteRequests,0);assert.equal(cartWrites,0);assert.equal(new URL(page.url()).pathname,'/account');
 }finally{await page.close();}
});

test('buyers see recorded partial refunds and payment review instead of an unqualified paid label',async()=>{
 const page=await browser.newPage();
 try{
  const setupState=await setup(page);
  setupState.orders=[{...orders[0],order_items:orders[0].order_items.map(line=>({...line,supply_confirmation:{state:'partial',confirmed:1,requested:2}})),payment_review_required:true,refunded_amount:5,refund_currency:'USD',dispute_status:'open'}];
  await page.goto(base+'/account?tab=orders');await page.getByText('WM-20261002-001',{exact:true}).waitFor();
  await page.getByText('Payment review required',{exact:true}).waitFor();
  await page.getByText('Refunded amount (recorded): $5.00',{exact:true}).waitFor();
  await page.getByText('Payment dispute: open',{exact:true}).waitFor();
  await page.getByText('WM-20261002-001',{exact:true}).click();
  await page.getByText('Partially confirmed · 1/2',{exact:true}).waitFor();
 }finally{await page.close();}
});

test('a suspended buyer retains order history and support while registration and checkout show the restriction',async()=>{
 const page=await browser.newPage();
 try{
  await setup(page);
  await page.route('**/rest/v1/members*',route=>route.fulfill({json:{...member,status:'suspended',access_revision:1,suspended_previous_status:'approved'}}));
  await page.goto(base+'/account?tab=account');await page.getByText('Trading access suspended',{exact:true}).first().waitFor();
  assert.equal(await page.getByRole('button',{name:'Save Changes',exact:true}).count(),0);
  assert.equal(await page.getByRole('link',{name:'Edit application',exact:true}).count(),0);
  await page.goto(base+'/account?tab=orders');await page.getByText('WM-20261002-001',{exact:true}).waitFor();
  await page.goto(base+'/checkout');await page.waitForURL('**/pending');await page.getByRole('heading',{name:'Trading access suspended',exact:true}).waitFor();
  assert.ok(await page.getByRole('link',{name:'Support',exact:true}).count());
  await page.goto(base+'/register');await page.waitForURL('**/pending');assert.equal(await page.getByRole('button',{name:'Create Account',exact:true}).count(),0);
 }finally{await page.close();}
});

test('internal navigation keeps the restored member session and cart', async () => {
  const page = await browser.newPage();
  try {
    await setup(page);
    let profileReads = 0;
    let cartReads = 0;
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (path === '/rest/v1/members') profileReads++;
      if (path === '/rest/v1/cart_items') cartReads++;
    });
    await page.goto(base + '/account');
    await page.getByText('Recent orders', { exact: true }).waitFor();
    await page.waitForFunction(async () => {
      const state = (await import('/src/store/useStore.ts')).useStore.getState();
      return !state.authLoading && !state.cartLoading && state.wishlistOwner !== null;
    });
    const before = { profileReads, cartReads };
    assert.ok(before.profileReads > 0 && before.cartReads > 0);
    await page.getByRole('link', { name: 'Quotations', exact: true }).click();
    await page.waitForURL('**/quotations');
    await page.getByRole('heading', { name: 'Quotations', exact: true }).first().waitFor();
    // The fixture returns an invalid RFQ envelope. The page must remain recoverable.
    await page.getByRole('alert').filter({ hasText: 'Quotations could not be loaded' }).waitFor();
    assert.ok(profileReads > before.profileReads, 'navigation rechecks trading privileges');
    assert.equal(cartReads, before.cartReads);
  } finally { await page.close(); }
});

for(const width of [390,1440]) test('hybrid pack selection, full set totals and large inquiry at '+width+'px',async()=>{
 const page=await browser.newPage({viewport:{width,height:900}});
 try{
  await setup(page);
  const options=[{id:'S1',description:'1 unit/set',unitsPerSet:1,wholesalePrice:944,originalPrice:1416},{id:'S2',description:'27 units/set',unitsPerSet:27,wholesalePrice:24098,originalPrice:36147},{id:'S3',description:'54 units/set',unitsPerSet:54,wholesalePrice:46901,originalPrice:70000}];
  const row={id:900011,name:'Pack fixture',name_en:'Pack fixture',name_en_status:'human_approved',brand:'Fixture',category:'Skincare',tags:[],status:'active',stock:null,wholesale_price:944,original_price:1416,set_options:options,supply_choices:{'':{status:'order',limit:500}},image:'/hero/hero-poster.jpg'};
  await page.route('**/rest/v1/rpc/catalog_by_ids',route=>route.fulfill({json:[row]}));
  const batches=[];
  await page.route('**/rest/v1/rpc/add_cart_batch',route=>{
   const {p_items}=route.request().postDataJSON();batches.push(p_items);
   return route.fulfill({json:p_items.map(i=>({product_snapshot:{...row,catalog_schema:1},quantity:i.quantity,set_option:options.find(o=>o.id===i.set_option_id)}))});
  });
  await page.goto(base+'/products/900011');
  const qty=id=>page.getByRole('textbox',{name:id+' · Sets',exact:true});
  await qty('S1').fill('5');await qty('S2').fill('2');assert.ok(await qty('S3').isVisible());
  await page.getByText('Available to order',{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'Add to Cart',exact:true}).last().click();
  await page.waitForFunction(async()=>{const s=(await import('/src/store/useStore.ts')).useStore.getState();return s.cart.length===2&&!s.cartLoading;});
  assert.deepEqual(batches,[[{product_id:900011,set_option_id:'S1',quantity:5},{product_id:900011,set_option_id:'S2',quantity:2}]]);
  const total=await page.evaluate(async()=>(await import('/src/store/useStore.ts')).useStore.getState().cart.reduce((a,l)=>a+l.quantity*l.setOption.wholesalePrice,0));
  assert.equal(total,52916);
  await qty('S2').fill('40');
  await page.getByRole('button',{name:'Inquiry',exact:true}).last().click();
  const context=await page.evaluate(async()=>(await import('/src/lib/buyerSupport.ts')).useBuyerSupport.getState().context);
  assert.equal(context.items[0].optionId,'S2');assert.equal(context.items[0].totalUnits,1080);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }finally{await page.close();}
});

test('buyer requests revised terms for a partial order without altering its quantity',async()=>{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 try{
  const state=await setup(page),response={item:77,revision:2,state:'partial',confirmed:1,requested:2,choice:null};
  state.orders=[{...orders[0],status:'processing',order_items:[{product_snapshot:product,quantity:2,supply_confirmation:response}]}];
  const decisions=[];
  await page.route('**/rest/v1/rpc/member_procurement_decision',route=>{const body=route.request().postDataJSON();decisions.push(body);response.choice=body.decision;response.rfq='isolated-requote';return route.fulfill({json:null});});
  await page.goto(base+'/account?tab=orders');await page.getByText(orders[0].id,{exact:true}).click();
  await page.getByRole('button',{name:'Request revised quotation'}).click();
  await page.getByRole('link',{name:'Review quotation terms'}).waitFor();
  assert.deepEqual(decisions,[{item:77,expected:2,decision:'quote'}]);await page.getByText('×2',{exact:true}).waitFor();
 }finally{await page.close();}
});
