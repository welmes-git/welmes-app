import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {fulfilmentDatabase,ids,seedFulfilment} from './helpers/fulfilment-database.mjs';
const base='http://127.0.0.1:4246',origin='https://welmes-fulfilment-fixture.supabase.co';
let server,browser,f,fixture;
before(async()=>{
 f=await fulfilmentDatabase();fixture=await seedFulfilment(f,'BROWSER');await f.db.exec('reset role');
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4246','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:'fixture-public-key',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes(base)){clearTimeout(timer);resolve();}});server.on('exit',code=>reject(Error(`Vite exited ${code}`)));});
 browser=await chromium.launch();await fs.mkdir('docs/audit/evidence/2026-10-25',{recursive:true});
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');await f?.db.close();});
async function setup(role,width){
 const actor=ids[role];const page=await browser.newPage({viewport:{width,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('welmes-lang','en'));
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===base){if(url.pathname.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:'{}'});return route.continue();}
  if(url.origin!==origin)return route.abort();let result=[];
  try{
   if(url.pathname.endsWith('/rpc/order_fulfilment_api'))result=await f.db.transaction(async tx=>{await tx.query("select set_config('request.jwt.sub',$1,true),set_config('request.jwt.role','authenticated',true)",[actor]);await tx.exec('set local role authenticated');return(await tx.query('select order_fulfilment_api($1::jsonb) result',[JSON.stringify(request.postDataJSON().p_body)])).rows[0].result;});
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});
  }catch(e){return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({message:e.message,code:e.code??'fixture'})});}
 });
 await page.goto(base+'/buying-guide');await page.waitForFunction(async()=>!(await import('/src/store/useStore.ts')).useStore.getState().authLoading);
 await page.evaluate(async({actor,role})=>{const {useStore}=await import('/src/store/useStore.ts');useStore.setState({initAuth:async()=>{},isAuthenticated:true,isAdmin:role==='admin',currentUser:{id:actor,email:`${role}@example.test`,companyName:'Synthetic local fixture',status:'approved',isAdmin:role==='admin'}});},{actor,role});
 await page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},`${role==='admin'?'/admin/fulfilments':'/fulfilments'}?order=${fixture.order}`);
 await page.getByRole('heading',{name:role==='admin'?'Shipment and return administration':'Shipment and return history',exact:true}).waitFor();
 return {page,errors};
}
const fill=(page,label,value)=>page.getByLabel(label,{exact:true}).fill(String(value));
const actual=()=>new Date(Date.now()-1000).toISOString().slice(0,19);
test('SQL-backed dispatch, buyer return review and physical return receipt at desktop and mobile widths',async()=>{
 const {page:a,errors:ae}=await setup('admin',1440);const {page:b,errors:be}=await setup('buyer',390);
 try{
  await a.getByText('Record an evidenced package dispatch',{exact:true}).click();await fill(a,'Carrier','Synthetic local carrier');await fill(a,'Tracking number','LOCAL-TRACK-001');await a.getByLabel('Transport mode',{exact:true}).selectOption('courier');await fill(a,'Actual dispatch date and time',actual());await fill(a,`Dispatch purchase quantity · line ${fixture.item}`,2);await fill(a,`Physical supply evidence ID · line ${fixture.item}`,fixture.evidence);await fill(a,`Allocation evidence · line ${fixture.item}`,'Synthetic documented order allocation');
  for(const key of ['allocation','export review','packing']){await a.getByLabel(`${key} verified`,{exact:true}).check();await fill(a,`${key} evidence reference`,'Synthetic documentary check '+key);}
  await a.getByRole('button',{name:'Save package dispatch',exact:true}).click();await a.getByRole('heading',{name:'Package 1 · Synthetic local carrier · LOCAL-TRACK-001',exact:true}).waitFor();
  await b.getByRole('button',{name:'Reload order history',exact:true}).click();await b.getByText('2 purchase units × 2 = 4 pieces',{exact:false}).waitFor();
  await fill(b,'Return purchase quantity · Package 1 · Shipment fixture',1);await fill(b,'Return reason · Package 1 · Shipment fixture','Synthetic buyer review request');await b.getByRole('button',{name:'Submit return for review',exact:true}).click();await b.getByText('awaiting review / physical receipt',{exact:false}).waitFor();
  await a.getByRole('button',{name:'Reload order history',exact:true}).click();await fill(a,'Physically received purchase quantity',1);await fill(a,'Actual return receipt date and time',actual());await fill(a,'Physical receipt evidence reference','Synthetic received package count');await a.getByRole('button',{name:'Record physical return receipt',exact:true}).click();await a.getByText('requested 1 · physically received 1 purchase units',{exact:false}).waitFor();
  await b.getByRole('button',{name:'Reload order history',exact:true}).click();await b.getByText('requested 1 · physically received 1 purchase units',{exact:false}).waitFor();
  assert.equal(await b.getByText('Synthetic received package count',{exact:false}).count(),0,'buyer cannot read internal receipt evidence');
  for(const [p,width]of [[a,1440],[b,390]]){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await p.screenshot({path:`docs/audit/evidence/2026-10-25/fulfilment-${width}.png`,fullPage:true});}
  for(const [language,title,proof,buttonName] of [['ko','출하·반품 이력','환불 또는 재고 복원이 자동 실행되지 않습니다','반품 검토 요청'],['ja','出荷・返品履歴','返金や在庫復元は自動実行されません','返品の確認を依頼'],['zh','发货与退货记录','不会自动退款或恢复库存','提交退货审核'],['zh-TW','出貨與退貨紀錄','不會自動退款或恢復庫存','提交退貨審核']]){
   await b.evaluate(async language=>{const {default:i18n}=await import('/src/i18n.ts');await i18n.changeLanguage(language);},language);await b.getByRole('heading',{name:title,exact:true}).waitFor();await b.getByText(proof,{exact:false}).waitFor();await b.getByRole('button',{name:buttonName,exact:true}).waitFor();assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);if(language==='ko')await b.screenshot({path:'docs/audit/evidence/2026-10-25/fulfilment-ko-390.png',fullPage:true});
  }
  await f.db.exec('reset role');assert.equal((await f.db.query('select stock from products where id=900002')).rows[0].stock,100);assert.equal((await f.db.query('select payment_status,status from orders where id=$1',[fixture.order])).rows[0].payment_status,'paid');assert.equal((await f.db.query('select count(*) n from order_shipments')).rows[0].n,1);assert.deepEqual([...ae,...be],[]);
 }finally{await a.close();await b.close();}
});
