import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const base='http://127.0.0.1:4220',fixtureOrigin='https://welmes-audit-fixture.supabase.co';
const uid='00000000-0000-0000-0000-000000000001',mid='10000000-0000-0000-0000-000000000001';
const member={id:mid,auth_id:uid,email:'buyer@example.test',company_name:'Fixture Trading',representative:'Fixture Buyer',phone:'+817000000000',address:'Fixture address',business_number:'FIXTURE',business_country:'SG',status:'approved',is_admin:false,application_state:'submitted'};
const user={id:uid,email:member.email,aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:'2026-10-01T00:00:00Z'};
const token=`${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.fixture`;
const session={access_token:token,refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user};
const product={id:1,name:'Fixture',nameEn:'Fixture',brand:'Fixture',wholesalePrice:100,stock:10,status:'active',image:'/hero/hero-poster.jpg',setOptions:[]};
let server,browser;
before(async()=>{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4220','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:fixtureOrigin,VITE_SUPABASE_ANON_KEY:'fixture-key',VITE_PAYPAL_CLIENT_ID:'',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Startup timeout')),20000);server.stdout.on('data',data=>{if(String(data).includes(base)){clearTimeout(timer);resolve();}});server.on('exit',code=>{clearTimeout(timer);reject(Error(`Startup ${code}`));});});browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});
for(const width of [390,1440])test(`pending PayPal recovers after reload without cart loss or duplicate order at ${width}px`,async()=>{
 const page=await browser.newPage({viewport:{width,height:900}});let captures=0,cartDeletes=0,orderCreates=0;
 const money={orderId:'AUDIT-PENDING',subtotal:100,vat:0,total:100,chargeCurrency:'JPY',chargeAmount:100,alreadyPaid:true};
 try{
  await page.addInitScript(({session,mid})=>{localStorage.setItem('sb-welmes-audit-fixture-auth-token',JSON.stringify(session));localStorage.setItem('welmes-lang','en');sessionStorage.setItem(`welmes:paypal-pending:${mid}`,JSON.stringify({orderId:'AUDIT-PENDING',paypalOrderId:'PP-FIXTURE'}));},{session,mid});
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());let body=[];
   if(url.origin===base){
    if(url.pathname==='/api/paypal'){
     if(url.searchParams.get('action')==='recover')return route.fulfill({json:{found:true,orderId:'AUDIT-PENDING',paypalOrderId:'PP-FIXTURE',providerStatus:'APPROVED',paymentStatus:'unpaid',reviewRequired:false}});
     assert.equal(url.searchParams.get('action'),'capture');assert.deepEqual(req.postDataJSON(),{paypalOrderId:'PP-FIXTURE',orderId:'AUDIT-PENDING'});captures++;
     return route.fulfill({status:captures===1?202:200,json:captures===1?{code:'PAYMENT_PENDING',orderId:'AUDIT-PENDING'}:money});
    }
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{}});return route.continue();
   }
   if(url.origin!==fixtureOrigin)return route.abort();
   if(url.pathname.includes('/auth/v1/user'))body=user;
   else if(url.pathname.includes('/members'))body=member;
   else if(url.pathname.includes('cart_items')){if(req.method()==='DELETE'){cartDeletes++;body=[];}else body=[{member_id:mid,product_id:1,quantity:1,product_snapshot:product,set_option:null}];}
   else if(url.pathname.includes('/orders'))body=url.searchParams.has('id')?{id:'AUDIT-PENDING',member_id:mid,member_name:member.company_name,status:'pending',payment_status:'paid',subtotal:100,vat:0,total:100,order_items:[]}:[];
   else if(url.pathname.includes('catalog_facets'))body={total:0,brands:[]};
   else if(url.pathname.includes('catalog_page'))body={total:0,items:[]};
   else if(url.pathname.includes('quote_order'))body={lines:[{product_id:1,quantity:1,unit_price:100,units:1,line_total:100}],subtotal:100,tax:0,total:100,shipping_fee:0,total_units:1};
   if(url.pathname.includes('place_order'))orderCreates++;
   return route.fulfill({status:200,json:body});
  });
  await page.goto(base+'/checkout');await page.getByRole('heading',{name:'Payment confirmation in progress'}).waitFor();
  await page.getByRole('button',{name:'Check payment status',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('button')&&!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Check payment status')?.disabled);
  assert.equal(await page.evaluate(async()=>{const {useStore}=await import('/src/store/useStore.ts');return useStore.getState().cart.length;}),1);
  assert.equal(cartDeletes,0);assert.equal(orderCreates,0);assert.equal(captures,1);
  await page.getByRole('button',{name:'Check payment status',exact:true}).click();
  await page.getByText('AUDIT-PENDING',{exact:true}).first().waitFor();
  await page.waitForFunction(async()=>{const {useStore}=await import('/src/store/useStore.ts');return useStore.getState().cart.length===0;});
  assert.equal(captures,2);assert.equal(orderCreates,0);assert.equal(cartDeletes,1);
  assert.equal(await page.evaluate(mid=>sessionStorage.getItem(`welmes:paypal-pending:${mid}`),mid),null);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }finally{await page.close();}
});

for(const changedCart of [false,true])test(`a lost create response recovers from only its saved request key and preserves newer cart=${changedCart}`,async()=>{
 const page=await browser.newPage({viewport:{width:390,height:900}});let lookups=0,captures=0,deletes=0,creates=0;
 const signature=JSON.stringify([[changedCart?99:1,null,1]]);
 try{
  await page.addInitScript(({session,mid,signature})=>{localStorage.setItem('sb-welmes-audit-fixture-auth-token',JSON.stringify(session));localStorage.setItem('welmes-lang','en');localStorage.setItem(`welmes:paypal-attempt:${mid}`,JSON.stringify({idempotencyKey:'lost-create-key',cartSignature:signature}));},{session,mid,signature});
  await page.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());let body=[];
   if(url.origin===base){
    if(url.pathname==='/api/paypal'){
     const action=url.searchParams.get('action');if(action==='recover'){lookups++;assert.deepEqual(request.postDataJSON(),{idempotencyKey:'lost-create-key'});return route.fulfill({json:{found:true,orderId:'RECOVERED-ORDER',paypalOrderId:'RECOVERED-PP',paymentStatus:'unpaid',providerStatus:'COMPLETED',reviewRequired:false}});}
     if(action==='capture'){captures++;assert.deepEqual(request.postDataJSON(),{paypalOrderId:'RECOVERED-PP',orderId:'RECOVERED-ORDER',verifyOnly:true});return route.fulfill({json:{orderId:'RECOVERED-ORDER',subtotal:100,vat:0,total:100,chargeAmount:100,chargeCurrency:'JPY',alreadyPaid:true}});}
     creates++;return route.fulfill({status:500,json:{message:'must not create another order'}});
    }
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{}});return route.continue();
   }
   if(url.origin!==fixtureOrigin)return route.abort();
   if(url.pathname.includes('/auth/v1/user'))body=user;
   else if(url.pathname.includes('/members'))body=member;
   else if(url.pathname.includes('cart_items')){if(request.method()==='DELETE'){deletes++;body=[];}else body=[{member_id:mid,product_id:1,quantity:1,product_snapshot:product,set_option:null}];}
   else if(url.pathname.includes('/orders'))body=url.searchParams.has('id')?{id:'RECOVERED-ORDER',member_id:mid,member_name:member.company_name,status:'pending',payment_status:'paid',subtotal:100,vat:0,total:100,order_items:[]}:[];
   else if(url.pathname.includes('quote_order'))body={lines:[{product_id:1,quantity:1,unit_price:100,units:1,line_total:100}],subtotal:100,tax:0,total:100,shipping_fee:0,total_units:1};
   else if(url.pathname.includes('catalog_facets'))body={total:0,brands:[]};else if(url.pathname.includes('catalog_page'))body={total:0,items:[]};
   return route.fulfill({json:body});
  });
  await page.goto(base+'/checkout');await page.getByRole('heading',{name:'Payment confirmation in progress'}).waitFor();
  await page.waitForFunction(async()=>{const {useStore}=await import('/src/store/useStore.ts');return useStore.getState().cart.length===1&&!useStore.getState().cartLoading;});
  await page.getByRole('button',{name:'Check payment status',exact:true}).click();await page.getByText('RECOVERED-ORDER',{exact:true}).first().waitFor();
  await page.waitForFunction(mid=>localStorage.getItem(`welmes:paypal-attempt:${mid}`)===null,mid);
  const cart=await page.evaluate(async()=>{const {useStore}=await import('/src/store/useStore.ts');return useStore.getState().cart;});
  assert.equal(cart.length,changedCart?1:0);assert.equal(lookups,1);assert.equal(captures,1);assert.equal(creates,0);
  if(!changedCart)await page.waitForTimeout(100);assert.equal(deletes,changedCart?0:1);
 }finally{await page.close();}
});

test('review and shipping summaries agree about separately quoted and confirmed freight', async () => {
  for (const fee of [0, 37]) {
    const page = await browser.newPage();
    try {
      await page.addInitScript(session => {
        localStorage.setItem('sb-welmes-audit-fixture-auth-token', JSON.stringify(session));
        localStorage.setItem('welmes-lang', 'en');
      }, session);
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === base) return url.pathname.startsWith('/api/') ? route.fulfill({ json: {} }) : route.continue();
        if (url.origin !== fixtureOrigin) return route.abort();
        const path = url.pathname;
        let json = [];
        if (path.endsWith('/user')) json = user;
        if (path.endsWith('/members')) json = member;
        if (path.endsWith('/cart_items')) json = [{ member_id: mid, product_id: 1, quantity: 1, product_snapshot: product, set_option: null }];
        if (path.endsWith('/quote_order')) json = { lines: [{ product_id: 1, quantity: 1, unit_price: 100, units: 1, line_total: 100 }], subtotal: 100, tax: 0, shipping_fee: fee, total: 100 + fee, total_units: 1 };
        return route.fulfill({ json });
      });
      await page.goto(base + '/checkout');
      const freight = page.getByText(fee ? /^(?:¥|￥)37$/ : 'Quoted separately', { exact: true });
      await freight.waitFor();
      await page.getByRole('button', { name: 'Proceed to Shipping', exact: true }).click();
      await freight.waitFor();
      await page.getByText(/Import duties, VAT and customs clearance fees/).waitFor();
      assert.equal(await page.getByText(/total covers goods and international freight/i).count(), 0);
      await page.getByText(fee ? /^(?:¥|￥)137$/ : /^(?:¥|￥)100$/).first().waitFor();
    } finally { await page.close(); }
  }
});

for (const width of [390,1440]) test(`unsourced cart defers transfer until confirmation at ${width}px`,async()=>{
  const page=await browser.newPage({viewport:{width,height:900}});
  const methods=[],notifications=[];
  try {
    await page.addInitScript(session=>{
      localStorage.setItem('sb-welmes-audit-fixture-auth-token',JSON.stringify(session));localStorage.setItem('welmes-lang','en');
    },session);
    await page.route('**/*',route=>{
      const url=new URL(route.request().url()),path=url.pathname;
      if(url.origin===base){
        if(!path.startsWith('/api/'))return route.continue();
        if(/paypal|email/.test(path))notifications.push(path);
        if(path==='/api/affiliate-order') {
          methods.push(route.request().postDataJSON().paymentMethod);
          return route.fulfill({json:{order:{order_id:'LOCAL-HOLD',sourcing_payment_state:'held',payment_due_at:null,subtotal:100,vat:0,total:100,charge_currency:'JPY',charge_amount:100}}});
        }
        return route.fulfill({json:{}});
      }
      if(url.origin!==fixtureOrigin)return route.abort();
      let json=[];
      if(path.endsWith('/user'))json=user;
      if(path.endsWith('/members'))json=member;
      if(path.endsWith('/cart_items') && route.request().method()==='GET')json=[{member_id:mid,product_id:1,quantity:1,product_snapshot:{...product,stock:50},set_option:null}];
      if(path.endsWith('/member_cart_supply'))json={1:{'':{status:'order',limit:100}}};
      if(path.endsWith('/quote_order'))json={confirm_before_payment:true,conditional_supply:true,ship_to:route.request().postDataJSON().p_shipping.countryCode||null,
        lines:[{product_id:1,quantity:1,unit_price:100,units:1,line_total:100}],subtotal:100,tax:0,total:100,total_units:1};
      if(path.endsWith('/place_order')){
        methods.push(route.request().postDataJSON().p_payment_method);
        json={order_id:'LOCAL-HOLD',sourcing_payment_state:'held',payment_due_at:null,subtotal:100,vat:0,total:100,charge_currency:'JPY',charge_amount:100};
      }
      return route.fulfill({json});
    });
    await page.goto(base+'/checkout');
    await page.getByRole('button',{name:'Proceed to Shipping'}).click();
    const notice=page.getByRole('note').filter({hasText:'before payment'});await notice.waitFor();
    assert.equal(await page.getByRole('button',{name:/bank transfer|paypal/i}).count(),0);
    await page.getByPlaceholder('ACME Trading Co., Ltd.').fill('Fixture Company');
    await page.getByPlaceholder('John Smith').fill('Fixture Buyer');
    await page.getByPlaceholder('+82-10-1234-5678').fill('+81123456789');
    await page.getByPlaceholder('123 Teheran-ro, Gangnam-gu').fill('Fixture address');
    await page.getByPlaceholder('Seoul').fill('Seoul');
    await page.getByPlaceholder('06236').fill('06236');
    await page.locator('select').filter({has:page.locator('option[value="KR"]')}).last().selectOption('KR');
    await notice.waitFor();
    await page.getByRole('button',{name:'Place Order',exact:true}).click();
    await page.getByText('LOCAL-HOLD',{exact:true}).waitFor();
    await page.getByText(/wait for transfer instructions in your order history/i).waitFor();
    assert.equal(await page.getByText('Wise bank transfer instructions',{exact:true}).count(),0);
    assert.deepEqual(methods,['supply_request']);assert.deepEqual(notifications,[]);
  } finally {await page.close();}
});
