import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {PGlite} from '@electric-sql/pglite';
const base='http://127.0.0.1:4223',origin='https://welmes-commercial-fixture.supabase.co';
const buyer='11111111-1111-4111-8111-111111111111',admin='33333333-3333-4333-8333-333333333333';
let server,browser,pg;
async function resetDatabase(){
 await pg?.close();pg=new PGlite();await pg.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table members(id uuid primary key,auth_id uuid,status text,is_admin boolean,company_name text,email text);
 insert into members values('${buyer}','${buyer}','approved',false,'Buyer Co','buyer@example.test'),('${admin}','${admin}','approved',true,'Staff','staff@example.test');
 create function is_admin() returns boolean language sql security definer as $$select exists(select 1 from members where auth_id=auth.uid() and is_admin)$$;
 create table products(id bigint primary key,name text,brand text,image text,images text[],jan text,category text,description text,name_en text,name_i18n jsonb,name_en_status text,description_i18n jsonb,description_i18n_status text,status text,set_options jsonb,stock integer);
 insert into products(id,name,brand,image,status,set_options,stock) values(1,'Workflow fixture product','Example','/hero/hero-poster.jpg','active','[]',100);
 create table orders(id text primary key,member_id uuid,member_name text,subtotal integer,vat integer,total integer,status text,date date,notes text,shipping_address jsonb,payment_method text,payment_status text,payment_provider text,charge_currency text,charge_amount numeric,fx_rate numeric,shipping_fee integer,incoterms text,ship_to_country text);
 create table order_items(id bigint generated always as identity,order_id text,product_snapshot jsonb,quantity integer,set_option jsonb);
 `);
 for(const name of ['20261107_commercial_rfq.sql','20261110_trade_documents.sql','20261118_product_review.sql'])await pg.exec(await fs.readFile(new URL(`../supabase/migrations/${name}`,import.meta.url),'utf8'));
}
before(async()=>{
 await resetDatabase();
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4223','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:'fixture-public-key',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes(base)){clearTimeout(timer);resolve();}});server.on('exit',code=>reject(Error(`Vite exited ${code}`)));});
 browser=await chromium.launch();await fs.mkdir('docs/audit/evidence',{recursive:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');await pg?.close();});
async function rpc(actor,query,args){return pg.transaction(async tx=>{await tx.query("select set_config('test.uid',$1,true)",[actor]);return (await tx.query(query,args)).rows[0]?.data;});}
async function setup(role,width=1440){
 const actor=role==='admin'?admin:buyer;const page=await browser.newPage({viewport:{width,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{localStorage.setItem('welmes-lang','en');});
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===base){if(url.pathname.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:'{}'});return route.continue();}
  if(url.origin!==origin)return route.abort();let data=[];
  try{
   if(url.pathname.endsWith('/rpc/commercial_rfq_api'))data=await rpc(actor,'select commercial_rfq_api($1::jsonb) data',[JSON.stringify(request.postDataJSON().p_body)]);
   else if(url.pathname.endsWith('/rpc/convert_commercial_rfq')){const b=request.postDataJSON();data=await rpc(actor,'select convert_commercial_rfq($1,$2::jsonb) data',[b.p_quotation_id,JSON.stringify(b.p_shipping)]);}
   else if(url.pathname.endsWith('/rpc/product_review_api'))data=await rpc(actor,'select product_review_api($1::jsonb) data',[JSON.stringify(request.postDataJSON().p_body)]);
   else if(url.pathname.endsWith('/rpc/commercial_trade_document_api'))data=await rpc(actor,'select commercial_trade_document_api($1::jsonb) data',[JSON.stringify(request.postDataJSON().p_body)]);
   else if(url.pathname.endsWith('/orders')){const orderId=url.searchParams.get('id')?.replace(/^eq\./,'');data=(await pg.query('select * from orders where id=$1',[orderId])).rows[0]??null;}
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
  }catch(e){return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:e.message,code:e.code??'fixture'})});}
 });
 await page.goto(base+'/buying-guide');await page.waitForFunction(async()=>!(await import('/src/store/useStore.ts')).useStore.getState().authLoading);
 await page.evaluate(async({actor,role})=>{const {useStore}=await import('/src/store/useStore.ts');useStore.setState({initAuth:async()=>{},isAuthenticated:true,isAdmin:role==='admin',currentUser:{id:actor,email:role==='admin'?'staff@example.test':'buyer@example.test',companyName:role==='admin'?'Staff':'Buyer Co',status:'approved',isAdmin:role==='admin'},cart:[{product:{id:1,name:'Workflow fixture product',brand:'Example',wholesalePrice:1000,stock:100,image:'/hero/hero-poster.jpg',status:'active'},quantity:2}],cartLoading:false,cartError:false});},{actor,role});
 return {page,errors};
}
async function navigate(page,path){await page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function fill(page,label,value){await page.getByLabel(label,{exact:true}).fill(String(value));}

for(const width of [1440,390])test(`local SQL-backed RFQ review, multilingual order and issued document journey at ${width}px`,async()=>{
 if(width===390)await resetDatabase();
 const buyerView=await setup('buyer',width),staffView=await setup('admin',width);const b=buyerView.page,a=staffView.page;
 try{
  await navigate(b,'/quotations');await b.getByRole('heading',{name:'Quotations',exact:true}).waitFor();await fill(b,'Destination country code (ISO, e.g. KR)','KR');await fill(b,'Requested delivery date and questions','Fixture request; delivery to Korea');await b.getByRole('button',{name:'Send quotation request',exact:true}).click();await b.getByText('Quotation request saved. Staff will review the commercial conditions.',{exact:true}).waitFor();
  await navigate(a,'/admin/quotations');await a.getByRole('button',{name:'Start review',exact:true}).click();await a.getByText('Prepare a new revision',{exact:true}).click();
  await fill(a,'Unit price (JPY)',1200);await fill(a,'Line supply evidence reference','fixture supplier confirmation');await fill(a,'Freight (JPY)',600);await fill(a,'Seller tax (JPY)',0);await a.getByLabel('Order settlement method',{exact:true}).selectOption('bank_transfer');await a.getByLabel('Incoterm',{exact:true}).selectOption('FCA');await fill(a,'Incoterms version','2020');
  for(const [label,value] of [['named place','Verified warehouse'],['exporter','Issuer Co'],['importer','Buyer Co'],['payment terms','Verified payment terms'],['lead time','Verified lead time'],['import duties responsibility','Fixture importer confirms duties'],['insurance terms','Fixture insurance review'],['Valid until','2099-01-01T10:00']])await fill(a,label,value);
  for(const field of await a.getByLabel('Confirmed after review',{exact:true}).all())await field.check();for(const field of await a.getByLabel('Evidence reference',{exact:true}).all())await field.fill('fixture review evidence');
  await a.getByRole('button',{name:'Save new draft revision',exact:true}).click();await a.getByRole('button',{name:'Issue reviewed quotation',exact:true}).waitFor();
  await b.getByRole('button',{name:'Refresh',exact:true}).click();assert.equal(await b.getByText('Revision 1 · draft',{exact:true}).count(),0);
  await a.getByRole('button',{name:'Issue reviewed quotation',exact:true}).click();await a.getByText('Revision 1 · issued',{exact:true}).waitFor();await b.getByRole('button',{name:'Refresh',exact:true}).click();await b.getByText('JPY 3,000',{exact:true}).waitFor();await b.getByLabel('I have reviewed this revision, its total, validity and commercial conditions.',{exact:true}).check();await b.getByRole('button',{name:'Accept quotation',exact:true}).click();await b.getByRole('button',{name:'Create pending order',exact:true}).waitFor();
  await b.evaluate(async()=>{const {default:i18n}=await import('/src/i18n.ts');await i18n.changeLanguage('ko');});
  for(const [label,value] of [['국가명','South Korea'],['수령인','Fixture buyer'],['연락처','+821000000000'],['주소','1 Fixture Street'],['도시','Seoul'],['우편번호','12345']])await fill(b,label,value);
  await b.getByRole('button',{name:'결제 대기 주문 생성',exact:true}).click();await b.getByText('결제 대기 주문 생성됨',{exact:false}).waitFor();const order=(await pg.query('select * from orders limit 1')).rows[0];assert.equal(order.payment_status,'unpaid');assert.equal(order.total,3000);assert.equal((await pg.query('select stock from products where id=1')).rows[0].stock,98);
  assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await b.screenshot({path:`docs/audit/evidence/commercial-rfq-${width}.png`,fullPage:true});
  await navigate(a,'/admin/trade-documents');await a.getByRole('heading',{name:'Trade documents',exact:true}).waitFor();await fill(a,'Order ID',order.id);await a.getByRole('button',{name:'Load accepted order',exact:true}).click();
  await fill(a,'Document number','TEST-PROFORMA-001');await fill(a,'issue date','2026-10-19');await fill(a,'shipment reference','FIXTURE-SHIPMENT');await fill(a,'shipment date','2026-10-20');
  const issuer=a.getByRole('group',{name:'issuer',exact:true});await issuer.getByLabel('address',{exact:true}).fill('Verified exporter address');await issuer.getByLabel('country code',{exact:true}).fill('JP');await issuer.getByLabel('registration number',{exact:true}).fill('TEST-REG');
  const consignee=a.getByRole('group',{name:'consignee',exact:true});await consignee.getByLabel('address',{exact:true}).fill('Verified buyer address');
  for(const [label,value] of [['hs code','330499'],['country of origin','JP'],['net weight kg','0.8'],['gross weight kg','1'],['cartons','1'],['classification evidence','fixture HS evidence'],['origin evidence','fixture origin evidence'],['weight evidence','fixture weight evidence'],['packaging evidence','fixture packaging evidence']])await fill(a,label,value);
  await a.getByLabel('Issuer, origin, classification, packaging and destination requirements reviewed',{exact:true}).check();await fill(a,'Review evidence reference','fixture verified document review');await a.getByRole('button',{name:'Save new document revision',exact:true}).click();await a.getByRole('button',{name:'Issue reviewed document',exact:true}).click();await a.getByRole('button',{name:'TEST-PROFORMA-001 · r1 · issued',exact:true}).waitFor();
  await navigate(b,'/trade-documents');await b.getByRole('button',{name:'TEST-PROFORMA-001 · r1 · issued',exact:true}).waitFor();assert.equal(await b.getByText('DRAFT · NOT ISSUED',{exact:true}).count(),0);assert.equal(await b.getByRole('button',{name:'Issue reviewed document',exact:true}).count(),0);
  await b.screenshot({path:'docs/audit/evidence/commercial-document-desktop.png',fullPage:true});await b.emulateMedia({media:'print'});await b.screenshot({path:'docs/audit/evidence/commercial-document-print.png',fullPage:true});assert.equal(await b.locator('.trade-document-controls').evaluate(el=>getComputedStyle(el).display),'none');await b.emulateMedia({media:'screen'});await b.setViewportSize({width:390,height:1000});assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await b.screenshot({path:'docs/audit/evidence/commercial-document-mobile.png',fullPage:true});for(const [locale,title] of [['ko','무역서류'],['ja','貿易書類'],['zh','贸易单证'],['zh-TW','貿易單證']]) { await b.evaluate(async locale=>{const {default:i18n}=await import('/src/i18n.ts');await i18n.changeLanguage(locale);},locale);await b.getByRole('heading',{name:title,exact:true}).waitFor();assert.equal(await b.locator('.trade-document-print').isVisible(),true); }assert.deepEqual(buyerView.errors,[]);assert.deepEqual(staffView.errors,[]);
 }finally{await b.close();await a.close();}
});
