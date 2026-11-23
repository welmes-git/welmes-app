import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {review,product,supplySnapshot,fulfilmentSnapshot} from './fixtures/evidence-response-payloads.mjs';
const base='http://127.0.0.1:4249',origin='https://welmes-response-fixture.supabase.co';let server,browser;
before(async()=>{
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4249','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_SUPABASE_URL:origin,VITE_SUPABASE_ANON_KEY:'fixture-public-key',VITE_TRAFFIC_ANALYTICS_ENABLED:'0'}});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Vite timeout')),15000);server.stdout.on('data',chunk=>{if(String(chunk).includes(base)){clearTimeout(timer);resolve();}});server.on('exit',code=>reject(Error(`Vite exited ${code}`)));});browser=await chromium.launch();
});
after(async()=>{await browser?.close();server?.kill('SIGTERM');});
async function setup(path,good,admin=false){
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));let payload=good,queue={items:[{id:1,name:'PREVIOUS QUEUE ROW',brand:null,jan:null,blockers:['JAN_MISSING']}],total:50};
 await page.addInitScript(()=>localStorage.setItem('welmes-lang','en'));
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());if(url.origin===base){if(url.pathname.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:'{}'});return route.continue();}if(url.origin!==origin)return route.abort();let result=[];
  if(url.pathname.includes('/rpc/'))result=request.postDataJSON().p_body?.action==='queue'?queue:payload;
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});
 });
 await page.goto(base+'/buying-guide');await page.waitForFunction(async()=>!(await import('/src/store/useStore.ts')).useStore.getState().authLoading);
 await page.evaluate(async admin=>{const {useStore}=await import('/src/store/useStore.ts');useStore.setState({initAuth:async()=>{},isAuthenticated:true,isAdmin:admin,currentUser:{id:'00000000-0000-4000-8000-000000000001',email:'response@example.test',companyName:'Synthetic fixture',status:'approved',isAdmin:admin}});},admin);
 await page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);
 return {page,errors,set:value=>payload=value,setQueue:value=>queue=value};
}
const cases=[
 {name:'supply',path:'/supply-availability?product=1&option=S',good:supplySnapshot,reload:'Reload evidence',loaded:'Synthetic product · active',nested:{...supplySnapshot,product:{...supplySnapshot.product,set_options:{}}}},
 {name:'product review',path:'/product-reviews?product=1',good:{product,reviews:[review]},reload:'Reload product reviews',loaded:'Synthetic product',nested:{product,reviews:[{...review,body:{origin:[]}}]}},
 {name:'fulfilment',path:'/fulfilments?order=LOCAL',good:fulfilmentSnapshot,reload:'Reload order history',loaded:'Synthetic product · S',nested:{...fulfilmentSnapshot,shipments:[{...fulfilmentSnapshot.shipments[0],lines:{}}]}},
];
for(const c of cases)test(`${c.name} clears previously loaded data on malformed RPC snapshots without a render exception`,async()=>{
 const f=await setup(c.path,c.good);const {page}=f;
 try{
  for(const bad of [null,[],{},c.nested]){
   f.set(c.good);await page.getByRole('button',{name:c.reload,exact:true}).click();await page.getByText(c.loaded,{exact:true}).first().waitFor();f.set(bad);await page.getByRole('button',{name:c.reload,exact:true}).click();await page.getByRole('alert').first().waitFor();assert.equal(await page.getByText(c.loaded,{exact:true}).count(),0,'stale loaded rows are cleared');
  }
  assert.deepEqual(f.errors,[]);
 }finally{await page.close();}
});
test('a malformed product review queue clears previous queue rows and the pagination count',async()=>{
 const f=await setup('/admin/product-reviews?product=1',{product,reviews:[review]},true);const {page}=f;
 try{await page.getByRole('button',{name:'1 · PREVIOUS QUEUE ROW',exact:true}).waitFor();f.setQueue({items:[{id:2,name:'Malformed queue',blockers:{}}],total:50});await page.getByRole('button',{name:'Next 25',exact:true}).click();await page.getByRole('alert').first().waitFor();assert.equal(await page.getByText('1 · PREVIOUS QUEUE ROW',{exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Next 25',exact:true}).isDisabled(),true);assert.deepEqual(f.errors,[]);}finally{await page.close();}
});
