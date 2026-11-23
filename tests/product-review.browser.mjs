import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {productReviewFixture,reviewActors,reviewTerms} from './fixtures/product-review-db.mjs';
const base='http://127.0.0.1:4234',origin='https://welmes-review-fixture.supabase.co';
let server,browser,fixture,queue=Promise.resolve(),failed=false;
before(async()=>{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4234','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:'fixture-public-key',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes(base)){clearTimeout(timer);resolve();}});server.on('exit',code=>reject(Error(`Vite exited ${code}`)));});
 browser=await chromium.launch();await fs.mkdir('docs/audit/evidence',{recursive:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');await fixture?.db.close();});
async function navigate(page,path){await page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function setup(role,width){
 const actor=reviewActors[role],page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('welmes-lang','en'));
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());if(url.origin===base){if(url.pathname.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:'{}'});return route.continue();}if(url.origin!==origin)return route.abort();
  try{let data=[];
   const body=request.postDataJSON();
   if(url.pathname.endsWith('/rpc/product_review_api')||url.pathname.endsWith('/rpc/commercial_rfq_api')){if(failed)throw Error('Synthetic query failure');const pending=queue.then(()=>url.pathname.endsWith('/rpc/product_review_api')?fixture.call(role,body.p_body):fixture.rfq(role,body.p_body));queue=pending.catch(()=>{});data=await pending;}
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
  }catch(e){return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:e.message,code:e.code??'fixture'})});}
 });
 await page.goto(base+'/buying-guide');await page.waitForFunction(async()=>!(await import('/src/store/useStore.ts')).useStore.getState().authLoading);
 await page.evaluate(async({actor,role})=>{const {useStore}=await import('/src/store/useStore.ts');useStore.setState({initAuth:async()=>{},isAuthenticated:true,isAdmin:role==='admin',currentUser:{id:actor,email:'fixture@example.test',companyName:'Synthetic review',status:'approved',isAdmin:role==='admin'},cartLoading:false});},{actor,role});
 return {page,errors};
}
async function fill(page,label,value){await page.getByLabel(label,{exact:true}).fill(String(value));}
for(const width of [1440,390])test(`SQL-backed product facts and quotation destination evidence at ${width}px`,async()=>{
 await fixture?.db.close();fixture=await productReviewFixture();queue=Promise.resolve();failed=false;
 const request=await fixture.rfq('buyer',{action:'request',key:crypto.randomUUID(),destination:'KR',items:[{product_id:1,quantity:2}]});
 const quote=await fixture.rfq('admin',{action:'draft',rfq_id:request.rfq_id,expected_revision:0,prices:[{product_id:1,unit_price:100,supply_reference:'Synthetic supply'}],terms:reviewTerms,expires_at:new Date(Date.now()+3600000).toISOString()});
 const staff=await setup('admin',width),buyer=await setup('buyer',width),a=staff.page,b=buyer.page;
 try{
  await navigate(a,'/admin/product-reviews?product=1');await navigate(b,'/product-reviews?product=1');await b.getByText('Product facts: UNKNOWN. Source documents have not been reviewed.',{exact:true}).waitFor();
  const [checked,expires]=await a.evaluate(()=>[Date.now()-120000,Date.now()+3600000].map(v=>{const d=new Date(v);return new Date(v-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}));
  await fill(a,'Review checked at',checked);await fill(a,'Review valid until',expires);await a.getByLabel('origin status',{exact:true}).selectOption('VERIFIED');await fill(a,'origin value','JP');await fill(a,'origin private evidence','PRIVATE-FIXTURE-ORIGIN');await fill(a,'ingredients value','PRIVATE-UNVERIFIED-INGREDIENTS');await a.getByRole('button',{name:'Save product review revision',exact:true}).click();await a.getByText('Review revision saved. Product catalogue values remain subject to their own review.',{exact:true}).waitFor();
  await b.getByRole('button',{name:'Reload product reviews',exact:true}).click();await b.getByText('origin: VERIFIED',{exact:true}).waitFor();assert.doesNotMatch(await b.locator('body').innerText(),/PRIVATE-FIXTURE|PRIVATE-UNVERIFIED/);
  await a.getByLabel('Review kind',{exact:true}).selectOption('clearance');await fill(a,'Destination country code','KR');await a.getByLabel('Transport mode',{exact:true}).selectOption('air');for(const kind of ['export','import','carriage']){await a.getByLabel(kind+' status',{exact:true}).selectOption('VERIFIED');await fill(a,kind+' private evidence','PRIVATE-FIXTURE-'+kind);}await fill(a,'Reviewed carrier','Fixture Carrier');await a.getByRole('button',{name:'Save product review revision',exact:true}).click();await a.getByRole('heading',{name:'clearance · revision 1 · KR · air · Current source version',exact:true}).waitFor();
  await navigate(a,'/admin/quotations');await a.getByText('UNLINKED_NEEDS_REVIEW',{exact:true}).waitFor();await a.getByLabel('Review transport mode',{exact:true}).selectOption('air');await fill(a,'Review carrier','Fixture Carrier');await a.getByRole('button',{name:'Attach reviewed product versions',exact:true}).click();await a.getByText('LINKED_CURRENT',{exact:true}).waitFor();
  await a.getByRole('button',{name:'Issue reviewed quotation',exact:true}).click();await a.getByText('Revision 1 · issued',{exact:true}).waitFor();await navigate(b,'/quotations');await b.getByText('LINKED_CURRENT',{exact:true}).waitFor();assert.equal(await b.getByRole('button',{name:'Attach reviewed product versions',exact:true}).count(),0);assert.doesNotMatch(await b.locator('body').innerText(),/PRIVATE-FIXTURE/);
  await fixture.as('admin');await fixture.db.exec("update products set name='Changed source identity' where id=1");await b.getByRole('button',{name:'Refresh product evidence',exact:true}).click();await b.getByText('NEEDS_REVIEW',{exact:true}).waitFor();
  await b.getByLabel('I have reviewed this revision, its total, validity and commercial conditions.',{exact:true}).check();await b.getByRole('button',{name:'Accept quotation',exact:true}).click();await b.getByRole('alert').waitFor();assert.equal((await fixture.db.query('select status from commercial_quotations where id=$1',[quote.quotation_id])).rows[0].status,'issued');
  for(const [language,title] of [['ko','견적'],['ja','見積書'],['zh','报价'],['zh-TW','報價']]){
   await b.evaluate(async language=>{const {default:i18n}=await import('/src/i18n.ts');await i18n.changeLanguage(language);},language);
   const explanation=await b.evaluate(async language=>(await import('/src/lib/productReviewCopy.ts')).productReviewCopy(language,'Unlinked records require staff review. Evidence is separate from supply, freight and accepted commercial conditions.'),language);
   await b.getByText(explanation,{exact:true}).waitFor();assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);void title;
  }
  assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await a.evaluate(()=>scrollTo(0,0));await b.evaluate(()=>scrollTo(0,0));await a.screenshot({path:`docs/audit/evidence/product-review-admin-${width}.png`,fullPage:true});await b.screenshot({path:`docs/audit/evidence/product-review-buyer-${width}.png`,fullPage:true});assert.deepEqual(staff.errors,[]);assert.deepEqual(buyer.errors,[]);
 }catch(e){console.error('staff',await a.locator('body').innerText());console.error('buyer',await b.locator('body').innerText());throw e;}finally{await a.close();await b.close();}
});
test('review load failure clears old records and a buyer cannot use administrator controls',async()=>{
 await fixture?.db.close();fixture=await productReviewFixture();queue=Promise.resolve();failed=false;const view=await setup('buyer',390),p=view.page;
 try{await navigate(p,'/product-reviews?product=1');await p.getByRole('heading',{name:'Review fixture',exact:true}).waitFor();failed=true;await p.getByRole('button',{name:'Reload product reviews',exact:true}).click();await p.getByRole('alert').waitFor();assert.equal(await p.getByRole('heading',{name:'Review fixture',exact:true}).count(),0);failed=false;await navigate(p,'/admin/product-reviews?product=1');await p.getByText('An administrator account is required.',{exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'Save product review revision',exact:true}).count(),0);assert.deepEqual(view.errors,[]);}finally{await p.close();}
});
