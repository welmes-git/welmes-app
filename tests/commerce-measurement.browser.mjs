import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {createCommerceMeasurementFixture,admin,buyer} from './commerce-measurement.fixture.mjs';
const base='http://127.0.0.1:4238',origin='https://welmes-commerce-metrics-fixture.supabase.co';
const evidence='docs/audit/evidence/2026-10-25';let server,browser,fixture;
before(async()=>{
 fixture=await createCommerceMeasurementFixture();await fixture.pg.query(`insert into orders(id,member_id,status,payment_status,payment_provider,created_at,paid_at,paid_amount,paid_currency,charge_amount,charge_currency,refunded_amount,ship_to_country) values('FIXTURE-JPY',$1,'processing','paid','bank',now()-interval '2 days',now()-interval '2 days',1000,'JPY',1000,'JPY',0,'KR'),('FIXTURE-USD',$1,'processing','paid','bank',now()-interval '1 day',now()-interval '1 day',10.25,'USD',10.25,'USD',0,'TW')`,[buyer]);await fixture.pg.exec("insert into paypal_refunds values('FIXTURE-PENDING','FIXTURE-JPY','PENDING',12.25,'JPY',now(),now())");
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4238','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:'fixture-public-key',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes(base)){clearTimeout(timer);resolve();}});server.once('exit',code=>reject(Error(`Vite exited ${code}`)));});
 browser=await chromium.launch();await fs.mkdir(evidence,{recursive:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');await fixture?.pg.close();});
async function setup(role,width,language='ko'){
 const actor=role==='admin'?admin:buyer,page=await browser.newPage({viewport:{width,height:1000}});const errors=[];let mode='success',calls=0;
 page.on('pageerror',error=>errors.push(error.message));await page.addInitScript(language=>{localStorage.setItem('welmes-lang','en');localStorage.setItem('welmes-admin-language',language);},language);
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===base){if(url.pathname.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:'{}'});return route.continue();}
  if(url.origin!==origin)return route.abort();let data=[];
  if(url.pathname.endsWith('/rpc/admin_commerce_measurement')){
   calls++;if(mode==='failure')return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'fixture connection failure'})});
   try{data=await fixture.pg.transaction(async tx=>{await tx.query("select set_config('test.uid',$1,true)",[actor]);await tx.exec('set local role authenticated');return(await tx.query('select admin_commerce_measurement($1) data',[request.postDataJSON().p_days])).rows[0].data;});if(mode==='malformed')data.captureCurrencyCountry[0].recordedCaptureAmount=1010.25;}
   catch(error){return route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({message:error.message})});}
  }
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto(base+'/buying-guide');await page.waitForFunction(async()=>!(await import('/src/store/useStore.ts')).useStore.getState().authLoading);
 await page.evaluate(async({actor,role})=>{const {useStore}=await import('/src/store/useStore.ts');useStore.setState({initAuth:async()=>{},isAuthenticated:true,isAdmin:role==='admin',currentUser:{id:actor,email:'fixture@example.test',companyName:'Local fixture',status:'approved',isAdmin:role==='admin'}});},{actor,role});
 await page.evaluate(()=>{history.pushState({},'','/admin/commerce-metrics');dispatchEvent(new PopStateEvent('popstate'));});
 return {page,errors,setMode:value=>{mode=value;},calls:()=>calls};
}
for(const width of [1440,390])test(`actual SQL admin commerce records, exact currencies, refresh/error recovery and no writes at ${width}px`,async()=>{
 const before=(await fixture.pg.query('select jsonb_agg(o order by id) data from orders o')).rows[0].data;const view=await setup('admin',width),p=view.page;
 try{
  await p.getByRole('heading',{name:'거래 기록 지표',exact:true}).waitFor();await p.locator('[data-currency-country="USD:TW"]').getByText('USD 10.25',{exact:true}).first().waitFor();assert.match(await p.locator('[data-currency-country="JPY:KR"]').innerText(),/JPY 1,000/);await p.getByRole('heading',{name:'조회시점의 대기 환불 기록',exact:true}).waitFor();assert.equal(await p.getByText('KR · JPY 12.25 · 1건',{exact:true}).count(),1);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await p.getByLabel('기간',{exact:true}).selectOption('7');await p.getByText(/기간 \(UTC\):/).waitFor();await p.screenshot({path:`${evidence}/commerce-measurement-${width}.png`,fullPage:true});
  view.setMode('failure');await p.getByRole('button',{name:'새로고침',exact:true}).click();await p.getByRole('alert').waitFor();assert.equal(await p.locator('[data-currency-country]').count(),0);
  view.setMode('malformed');await p.getByRole('button',{name:'다시 조회',exact:true}).click();await p.getByRole('alert').waitFor();assert.equal(await p.locator('[data-currency-country]').count(),0);
  view.setMode('success');await p.getByRole('button',{name:'다시 조회',exact:true}).click();await p.locator('[data-currency-country="USD:TW"]').waitFor();await p.getByText('집계에서 확인할 데이터 품질',{exact:true}).click();assert.equal(await p.getByText('유한하지 않은 입금시각',{exact:true}).count(),1);assert.deepEqual(view.errors,[]);
  const after=(await fixture.pg.query('select jsonb_agg(o order by id) data from orders o')).rows[0].data;assert.deepEqual(after,before);
 }finally{await p.close();}
});
test('buyer sees no commerce snapshot, never invokes the admin RPC, and cannot directly invoke the SQL aggregate',async()=>{
 const view=await setup('buyer',390);try{await view.page.getByText('관리자 계정으로 로그인해야 합니다.',{exact:true}).waitFor();assert.equal(view.calls(),0);assert.equal(await view.page.locator('[data-currency-country]').count(),0);await assert.rejects(fixture.pg.transaction(async tx=>{await tx.query("select set_config('test.uid',$1,true)",[buyer]);await tx.exec('set local role authenticated');return tx.query('select admin_commerce_measurement(7)');}),/ADMIN_REQUIRED/);assert.deepEqual(view.errors,[]);}finally{await view.page.close();}
});
test('Japanese administrator receives the same exact SQL figures and translated metric definitions on mobile',async()=>{
 const view=await setup('admin',390,'ja');try{await view.page.getByRole('heading',{name:'取引記録の指標',exact:true}).waitFor();await view.page.locator('[data-currency-country="USD:TW"]').getByText('USD 10.25',{exact:true}).first().waitFor();await view.page.getByText('集計で確認すべきデータ品質',{exact:true}).click();assert.doesNotMatch(await view.page.locator('body').innerText(),/[가-힣]/);assert.equal(await view.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await view.page.screenshot({path:`${evidence}/commerce-measurement-ja-390.png`,fullPage:true});assert.deepEqual(view.errors,[]);}finally{await view.page.close();}
});
