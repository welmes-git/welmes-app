import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {loadLocalEnv} from '../scripts/lib/product-name-providers.mjs';
import {supportCopy,olderMessages} from '../src/content/supportCopy.ts';
import {fixture,submission,staff,admin} from './helpers/support-operations.mjs';
let server,browser,root;const remote=process.env.SUPPORT_BROWSER_ORIGIN;if(remote && !/^https:\/\/(www\.welmes\.business|welmes-[a-z0-9-]+\.vercel\.app)$/.test(remote))throw Error('Only WELMES release origins are allowed');const base=remote || 'http://127.0.0.1:4196';
before(async()=>{root=await fs.mkdtemp(path.join(os.tmpdir(),'welmes-support-browser-'));if(!remote){server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4196','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,WELMES_LOCAL_SUPPORT_ROOT:root}});await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('Vite startup timeout')),15000);server.stdout.on('data',d=>{if(String(d).includes('127.0.0.1:4196')){clearTimeout(timeout);resolve();}});server.once('exit',()=>reject(new Error('Vite exited')));});}browser=await chromium.launch();await fs.mkdir('docs/support/previews',{recursive:true});});
after(async()=>{await browser?.close();server?.kill();await fs.rm(root,{recursive:true,force:true});});
async function catalog(page){await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));await page.route('**/*.supabase.co/**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().url().includes('catalog_facets')?{brands:[['花王',2]],total:2,price_min:0,price_max:0}:route.request().url().includes('catalog_list')?{items:[],total:0}:[])}));}
test('guest inquiry saves product context, preserves failed drafts, retries once, and survives reload',async()=>{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});await catalog(page);let fail=true;
 await page.route('**/api/local-support',async route=>{if(route.request().method()==='POST' && route.request().postDataJSON().action==='send' && fail){fail=false;return route.fulfill({status:503,contentType:'application/json',body:'{"error":"unavailable"}'});}return route.continue();});
 try{await page.goto(base+'/ko/support?product=167&name=Biore%20UV',{waitUntil:'domcontentloaded'});await page.getByText('관련 상품',{exact:true}).waitFor();await page.getByRole('button',{name:'견적',exact:true}).click();await page.getByLabel('배송 국가 (선택)').fill('South Korea');await page.getByLabel('답변받을 이메일',{exact:true}).fill('buyer@example.test');await page.getByLabel('문의 내용',{exact:true}).fill('이 상품 100개 주문 시 견적과 납기를 알려주세요.');await page.locator('input[type=file]').setInputFiles({name:'request.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7\nLocal fixture')});await page.getByRole('button',{name:'문의 보내기',exact:true}).click();await page.getByRole('alert').waitFor();assert.match(await page.getByLabel('문의 내용',{exact:true}).inputValue(),/100개/);await page.getByRole('button',{name:'다시 시도',exact:true}).click();await page.getByText('문의 내용이 저장됐어요.',{exact:true}).waitFor();await page.reload({waitUntil:'domcontentloaded'});await page.getByText('이 상품 100개 주문 시 견적과 납기를 알려주세요.',{exact:true}).waitFor();const data=JSON.parse(await fs.readFile(path.join(root,'.local-support/inbox.json'),'utf8'));assert.equal(data.rooms.length,1);assert.equal(data.messages.length,1);assert.equal(data.messages[0].files.length,1);assert.equal(data.rooms[0].context.items[0].id,167);assert.equal(data.rooms[0].context.country,'South Korea');assert.equal(await page.evaluate(()=>document.body.style.overflow),'');await page.screenshot({path:'docs/support/previews/buyer-desktop.png',fullPage:true});}finally{await page.close();}
});
test('mobile launcher preserves drafts, keeps the current page, traps focus, and fits the viewport',async()=>{
 const page=await browser.newPage({viewport:{width:375,height:812}});await catalog(page);
 try{await page.goto(base+'/ko/brands',{waitUntil:'commit'});const url=page.url(),launcher=page.getByRole('button',{name:'WELMES에 문의',exact:true});await launcher.waitFor({timeout:15000});await launcher.click();const dialog=page.getByRole('dialog',{name:'바이어 상담'});await dialog.waitFor();await dialog.getByLabel('문의 내용',{exact:true}).fill('배송 방법이 궁금해요.');await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});assert.equal(page.url(),url);await launcher.click();await dialog.getByLabel('문의 내용',{exact:true}).waitFor();assert.equal(await dialog.getByLabel('문의 내용',{exact:true}).inputValue(),'배송 방법이 궁금해요.');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await dialog.getByRole('button',{name:'닫기',exact:true}).focus();await page.keyboard.press('Shift+Tab');assert.ok(await page.evaluate(()=>document.activeElement.closest('[role="dialog"]')));const sendBox=await dialog.getByRole('button',{name:'문의 보내기',exact:true}).boundingBox();assert.ok(sendBox.y+sendBox.height<=812);await page.screenshot({path:'docs/support/previews/buyer-mobile.png'});await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.body.style.overflow),'');assert.equal(await launcher.evaluate(el=>el===document.activeElement),true);}finally{await page.close();}
});
test('all supported buyer languages expose complete localized inquiry fields',async()=>{
 const page=await browser.newPage();await catalog(page);
 try{for(const [language,copy]of Object.entries(supportCopy)){await page.goto(base+(language==='en'?'':`/${language}`)+'/support',{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:copy.start,exact:true}).waitFor();await page.getByLabel(copy.message,{exact:true}).waitFor();await page.getByLabel(copy.email,{exact:true}).waitFor();await page.getByRole('button',{name:copy.send,exact:true}).waitFor();}}finally{await page.close();}
});
test('Japanese admin uses the local inbox for assignment, internal notes and reply submission',async()=>{
 const page=await browser.newPage({viewport:{width:1500,height:1000}}),env=loadLocalEnv();const uid='00000000-0000-0000-0000-000000000001',user={id:uid,email:'staff@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:new Date().toISOString()},profile={id:uid,auth_id:uid,email:user.email,company_name:'WELMES Test',representative:'担当者',status:'approved',is_admin:true,application_state:'submitted'};
 const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`,token=`${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
 await page.addInitScript(({key,token,user})=>{localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user}));localStorage.setItem('welmes-admin-language','ja');},{key,token,user});
 await page.route('**/*.supabase.co/**',r=>{const u=r.request().url();const body=u.includes('/auth/v1/user')?user:u.includes('/rest/v1/members')?profile:u.includes('catalog_facets')?{brands:[],total:0}:u.includes('admin_console_snapshot')?{queues:{support:1}}:[];return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});});
 const room={id:'room-1',number:'W-00001',name:'Test Buyer',email:'buyer@example.test',language:'ko',topic:'quote',context:{items:[{id:167,label:'Biore UV',quantity:100}],country:'South Korea'},status:'unassigned',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),unreadAdmin:1,unreadBuyer:0,notes:[]},messages=[{id:'msg-1',roomId:'room-1',content:'상품 100개 견적을 요청합니다.',role:'member',senderName:'Test Buyer',createdAt:new Date().toISOString(),files:[]}],calls=[];
 await page.route('**/api/local-support**',r=>{if(r.request().method()==='POST'){const body=r.request().postDataJSON();calls.push(body);if(body.action==='manage'){room.status=body.status;room.assigneeName='WELMES Test';}if(body.action==='note')room.notes.push({id:'note-1',content:body.content,author:'WELMES Test',createdAt:new Date().toISOString()});if(body.action==='send'){const saved={...messages[0],id:'msg-2',role:'admin',content:body.content};messages.push(saved);return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({roomId:room.id,message:saved})});}return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});}return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rooms:[room],messages,online:false,outbox:[],metrics:{inquiries:1,unassigned:1,overdue:0,quotes:0}})});});
 try{await page.goto(base+'/admin?tab=support',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:/Test Buyer/}).click();await page.getByRole('button',{name:'自分に割り当てる',exact:true}).click();await page.getByLabel('社内メモ（バイヤーには非公開）').fill('仕入先に在庫を確認する');await page.getByRole('button',{name:'メモを保存',exact:true}).click();await page.getByLabel('バイヤーへの返信').fill('在庫と納期を確認してご案内します。');await page.getByRole('button',{name:'送信する',exact:true}).click();await page.getByText('在庫と納期を確認してご案内します。',{exact:true}).waitFor();assert.ok(calls.some(c=>c.action==='manage' && c.assign));assert.ok(calls.some(c=>c.action==='note'));assert.ok(calls.some(c=>c.action==='send' && c.role==='admin'));await page.screenshot({path:'docs/support/previews/admin-japanese.png',fullPage:true});}finally{await page.close();}
});
test('product inquiry opens in place with the product identity rather than navigating away',async()=>{const page=await browser.newPage({viewport:{width:1440,height:1000}});await catalog(page);await page.route('**/rpc/catalog_by_ids',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify([{id:167,name:'ビオレ UV',name_en:'Biore UV',name_en_status:'auto_approved',brand:'ビオレ',category:'Sun Care',image:'',images:[],tags:[],rating:0,reviews:0,description:'Sunscreen',stock:10,status:'active',set_options:[],jan:'4901301413246'}])}));try{await page.goto(base+'/ko/products/167',{waitUntil:'domcontentloaded'});const label=JSON.parse(await fs.readFile('src/locales/ko/translation.json','utf8')).productDetail.orderInquiry;await page.getByRole('button',{name:label,exact:true}).waitFor();const url=page.url();await page.getByRole('button',{name:label,exact:true}).click();const dialog=page.getByRole('dialog',{name:'바이어 상담'});await dialog.waitFor();assert.match(await dialog.textContent(),/Biore UV/);assert.match(await dialog.textContent(),/4901301413246/);assert.equal(page.url(),url);}finally{await page.close();}});

async function catalogFonts(page){await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));}
for(const lang of ['ko','ja'])test(`admin ${lang} cancels deletion, trashes, restores and confirms permanent removal`,async()=>{
 const page=await browser.newPage({viewport:{width:1500,height:1000}}),env=loadLocalEnv();const uid='00000000-0000-0000-0000-000000000001',user={id:uid,email:'staff@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:new Date().toISOString()},profile={id:uid,auth_id:uid,email:user.email,company_name:'WELMES Test',representative:'担当者',status:'approved',is_admin:true,application_state:'submitted'};
 const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`,token=`${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;
 await page.addInitScript(({key,token,user,lang})=>{localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user}));localStorage.setItem('welmes-admin-language',lang);},{key,token,user,lang});
 await page.route('**/*.supabase.co/**',r=>{const u=r.request().url();const body=u.includes('/auth/v1/user')?user:u.includes('/rest/v1/members')?profile:u.includes('catalog_facets')?{brands:[],total:0}:u.includes('admin_console_snapshot')?{queues:{support:1}}:[];return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});});
 const room={id:'room-1',number:'W-00001',name:'Test Buyer',email:'buyer@example.test',language:'ko',topic:'quote',context:{items:[{id:167,label:'Biore UV',quantity:100}],country:'South Korea'},status:'unassigned',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),unreadAdmin:1,unreadBuyer:0,notes:[]},messages=[{id:'msg-1',roomId:'room-1',content:'상품 100개 견적을 요청합니다.',role:'member',senderName:'Test Buyer',createdAt:new Date().toISOString(),files:[]}],calls=[];
 let alive=true;
 await page.route('**/api/local-support**',r=>{
  if(r.request().method()==='POST'){
   const body=r.request().postDataJSON();calls.push(body);
   if(body.action==='trash'){room.deletedAt=new Date().toISOString();room.deletedBy='WELMES Test';room.deletedReason=body.reason;room.deletedDetail=body.detail;}
   if(body.action==='restore'){delete room.deletedAt;delete room.deletedBy;delete room.deletedReason;delete room.deletedDetail;}
   if(body.action==='purge'){assert.equal(body.confirmation,room.number);alive=false;}
   return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});
  }
  const url=new URL(r.request().url()),trash=url.searchParams.get('trash')==='1',visible=alive && !!room.deletedAt===trash;
  if(url.searchParams.has('before'))assert.equal(trash,true);
  return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rooms:visible?[room]:[],messages:visible&&url.searchParams.has('thread')?messages:[],hasOlder:visible&&url.searchParams.has('thread')&&!url.searchParams.has('before'),online:false,outbox:[],metrics:{inquiries:alive&&!room.deletedAt?1:0,trashed:alive&&room.deletedAt?1:0,unassigned:1,overdue:0,quotes:0}})});
 });
 try{
  const label=(ko,ja)=>lang==='ja'?ja:ko;
  await catalogFonts(page);await page.goto(base+'/admin?tab=support',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:/Test Buyer/}).click();
  await page.getByRole('button',{name:label('휴지통으로 이동','ゴミ箱に移動'),exact:true}).click();
  let dialog=page.getByRole('dialog');await dialog.waitFor();await dialog.getByRole('button',{name:label('취소','キャンセル'),exact:true}).click();assert.ok(!calls.some(c=>c.action==='trash'));
  await page.getByRole('button',{name:label('휴지통으로 이동','ゴミ箱に移動'),exact:true}).click();dialog=page.getByRole('dialog');await dialog.getByLabel(label('이동 사유','移動の理由')).selectOption('test');await dialog.getByLabel(label('추가 메모 (선택)','補足メモ（任意）')).fill('Local test inquiry');await dialog.getByRole('button',{name:label('휴지통으로 이동','ゴミ箱に移動'),exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.getByLabel(label('담당 및 상태','担当・対応状況')).selectOption('trash');await page.getByRole('button',{name:/Test Buyer/}).click();assert.equal(await page.getByLabel(label('바이어에게 답변','バイヤーへの返信')).isVisible(),false);await page.getByText('Local test inquiry',{exact:true}).waitFor();await page.getByRole('button',{name:olderMessages[lang],exact:true}).click();await page.getByRole('button',{name:olderMessages[lang],exact:true}).waitFor({state:'hidden'});await page.screenshot({path:`docs/support/previews/trash-${lang}.png`,fullPage:true});
  await page.getByRole('button',{name:label('복원','復元'),exact:true}).click();dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:label('복원','復元'),exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.getByLabel(label('담당 및 상태','担当・対応状況')).selectOption('all');await page.getByRole('button',{name:/Test Buyer/}).click();assert.equal(await page.getByLabel(label('바이어에게 답변','バイヤーへの返信')).isVisible(),true);
  await page.getByRole('button',{name:label('휴지통으로 이동','ゴミ箱に移動'),exact:true}).click();dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:label('휴지통으로 이동','ゴミ箱に移動'),exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.getByLabel(label('담당 및 상태','担当・対応状況')).selectOption('trash');await page.getByRole('button',{name:/Test Buyer/}).click();await page.getByRole('button',{name:label('영구 삭제','完全に削除'),exact:true}).click();dialog=page.getByRole('dialog');const confirm=dialog.getByRole('button',{name:label('영구 삭제','完全に削除'),exact:true}),input=dialog.getByLabel(label('확인을 위해 문의번호를 입력하세요','確認のためお問い合わせ番号を入力してください'));
  assert.equal(await confirm.isEnabled(),false);await input.fill('WRONG');assert.equal(await confirm.isEnabled(),false);await page.screenshot({path:`docs/support/previews/delete-confirm-${lang}.png`,fullPage:true,animations:'disabled'});await input.fill(room.number);assert.equal(await confirm.isEnabled(),true);await confirm.click();await dialog.waitFor({state:'hidden'});assert.equal(alive,false);assert.equal(calls.filter(c=>c.action==='purge').length,1);assert.equal(await page.getByRole('button',{name:/Test Buyer/}).count(),0);
 }finally{await page.close();}
});
test('buyer clears cached conversation content after a removal response',async()=>{
 const page=await browser.newPage();await catalog(page);let removed=false;
 const room={id:'removed-room',number:'W-90001',name:'Buyer',email:'buyer@example.test',language:'ko',topic:'other',context:{},status:'unassigned',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),unreadAdmin:0,unreadBuyer:0};
 await page.route('**/api/local-support**',r=>{const thread=new URL(r.request().url()).searchParams.has('thread');if(removed&&thread)return r.fulfill({status:410,contentType:'application/json',body:'{"error":"deleted"}'});return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rooms:removed?[]:[room],messages:!removed&&thread?[{id:'cached-message',roomId:room.id,role:'member',content:'Cached confidential inquiry',senderName:'Buyer',createdAt:room.createdAt,files:[]}]:[],online:false})});});
 try{await page.goto(base+'/ko/support',{waitUntil:'domcontentloaded'});await page.getByText('Cached confidential inquiry',{exact:true}).waitFor();removed=true;await page.getByText('이 문의는 더 이상 확인할 수 없어요. 필요한 경우 새 문의를 남겨주세요.',{exact:true}).waitFor();assert.equal(await page.getByText('Cached confidential inquiry',{exact:true}).count(),0);await page.getByLabel('답변받을 이메일',{exact:true}).waitFor();}finally{await page.close();}
});

test('lost response retries keep the submission key after reload and rapid submit events',async()=>{
 const page=await browser.newPage();await catalog(page);const keys=[];
 await page.route('**/api/local-support**',async route=>{
  if(route.request().method()==='GET')return route.fulfill({json:{rooms:[],messages:[],online:false}});
  const payload=route.request().postDataJSON();if(payload.action!=='send')return route.continue();
  keys.push(payload.key);
  await new Promise(resolve=>setTimeout(resolve,150));
  return route.fulfill({status:503,json:{error:'unavailable'}});
 });
 try{
  await page.goto(base+'/ko/support',{waitUntil:'domcontentloaded'});
  await page.getByLabel('답변받을 이메일',{exact:true}).fill('retry@example.test');
  await page.getByLabel('문의 내용',{exact:true}).fill('응답 유실 후 재시도 테스트');
  await page.getByRole('button',{name:'문의 보내기',exact:true}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('button[type=submit]')?.disabled);
  await page.locator('form').filter({has:page.locator('textarea')}).evaluate(form=>{form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
  await page.getByRole('alert').waitFor();assert.equal(keys.length,1);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'문의 보내기',exact:true}).click();
  await page.getByRole('alert').waitFor();assert.equal(keys.length,2);assert.equal(keys[0],keys[1]);
  await page.getByLabel('문의 내용',{exact:true}).fill('변경한 문의');
  await page.getByRole('button',{name:'문의 보내기',exact:true}).click();
  await page.getByRole('alert').waitFor();assert.notEqual(keys[1],keys[2]);
 }finally{await page.close();}
});

async function operationsSession(page,f,language='ko',authenticated=true){
 const env=loadLocalEnv(),user={id:admin,email:'staff@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},email_confirmed_at:new Date().toISOString()},profile={id:admin,auth_id:admin,email:user.email,company_name:'Admin',status:'approved',is_admin:true,application_state:'submitted'};
 if(authenticated){const key=`sb-${new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`,token=`${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:admin,exp:Math.floor(Date.now()/1000)+3600,aud:'authenticated',role:'authenticated'})).toString('base64url')}.test`;await page.addInitScript(({key,token,user,language})=>{localStorage.setItem(key,JSON.stringify({access_token:token,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user}));localStorage.setItem('welmes-admin-language',language);},{key,token,user,language});}
 await page.route('**/*.supabase.co/**',r=>{const url=r.request().url(),body=url.includes('/auth/v1/user')?user:url.includes('/rest/v1/members')?profile:url.includes('catalog_facets')?{brands:[],total:0}:url.includes('admin_console_snapshot')?{queues:{support:1}}:[];return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});});
 await catalogFonts(page);if(remote)await page.route('**/api/**',r=>r.request().method()==='POST'?r.abort():r.continue());await page.route(remote?'**/api/support**':'**/api/local-support**',async route=>{
  const url=new URL(route.request().url()),p=url.searchParams;
  const body=route.request().method()==='POST'?route.request().postDataJSON():{action:'snapshot',admin:p.get('admin')==='1',roomId:p.get('thread'),view:p.get('view')||'active',filter:p.get('filter')||'all',search:p.get('search')||'',sort:p.get('sort')||'recent',limit:Number(p.get('limit')||50),cursor:p.get('cursor'),before:p.get('before'),after:p.get('after')};
  try{const data=await f.rpc(authenticated?staff:{},'browser-operations-guest',body);await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});}catch(error){const code=error.message;await route.fulfill({status:code==='deleted'?410:code==='not_found'?404:code==='forbidden'?403:409,contentType:'application/json',body:JSON.stringify({error:code})});}
 });
}
test('admin operates the real SQL archive, restore and purge contract in the browser',async()=>{
 const f=await fixture(),page=await browser.newPage({viewport:{width:1500,height:1080}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const created=await f.rpc({},'browser-operations-guest',{...submission(),name:'Operations Buyer'});await f.rpc(staff,'staff',{...submission(),role:'admin',roomId:created.roomId,content:'Ownerless buyer-waiting reply'});await operationsSession(page,f);await page.goto(base+'/admin?tab=support',{waitUntil:'domcontentloaded'});
  await page.getByLabel('담당 및 상태').selectOption('unassigned');await page.getByRole('button',{name:/Operations Buyer/}).click();await page.getByRole('button',{name:'내 담당으로 배정',exact:true}).click();await page.getByLabel('대응 상태',{exact:true}).selectOption('resolved');
  await page.getByRole('button',{name:'보관',exact:true}).click();await page.getByRole('button',{name:/Operations Buyer/}).waitFor({state:'hidden'});
  await page.getByLabel('담당 및 상태').selectOption('archive');await page.getByRole('button',{name:/Operations Buyer/}).click();assert.equal(await page.getByLabel('바이어에게 답변',{exact:true}).isVisible(),false);
  await page.getByRole('button',{name:'보관 해제',exact:true}).click();await page.getByLabel('담당 및 상태').selectOption('all');await page.getByRole('button',{name:/Operations Buyer/}).click();
  await page.getByRole('button',{name:'휴지통으로 이동',exact:true}).click();let dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'휴지통으로 이동',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.getByLabel('담당 및 상태').selectOption('trash');await page.getByRole('button',{name:/Operations Buyer/}).click();await page.screenshot({path:'output/support-release-20261102/admin-trash.png',fullPage:true});
  await page.getByRole('button',{name:'복원',exact:true}).click();dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'복원',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.getByLabel('담당 및 상태').selectOption('all');await page.getByRole('button',{name:/Operations Buyer/}).click();await page.getByRole('button',{name:'휴지통으로 이동',exact:true}).click();dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'휴지통으로 이동',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await page.getByLabel('담당 및 상태').selectOption('trash');await page.getByRole('button',{name:/Operations Buyer/}).click();await page.getByRole('button',{name:'영구 삭제',exact:true}).click();dialog=page.getByRole('dialog');const number=(await f.snapshot(undefined,'trash')).rooms[0].number;await dialog.getByLabel('확인을 위해 문의번호를 입력하세요').fill(number);await dialog.getByRole('button',{name:'영구 삭제',exact:true}).click();await dialog.waitFor({state:'hidden'});await page.getByRole('button',{name:/Operations Buyer/}).waitFor({state:'hidden'});
  assert.equal((await f.pg.query('select count(*) n from buyer_support_rooms')).rows[0].n,0);assert.deepEqual(errors,[]);
 }finally{await page.close();await f.pg.close();}
});
test('buyer reconnect drains multiple forward pages without marking unseen replies read',async()=>{
 const f=await fixture(),page=await browser.newPage({viewport:{width:1200,height:850}});
 try{
  const created=await f.rpc({},'browser-operations-guest',submission());await operationsSession(page,f,'ko',false);await page.goto(base+'/ko/support',{waitUntil:'domcontentloaded'});await page.getByText('Synthetic inquiry',{exact:true}).waitFor();
  for(let n=0;n<55;n++)await f.rpc(staff,'staff',{...submission(),role:'admin',roomId:created.roomId,content:`Forward ${n}`});
  await page.getByText('Forward 54',{exact:true}).waitFor();await page.getByText('Forward 0',{exact:true}).waitFor();assert.equal(await page.getByText(/^Forward \d+$/).count(),55);
  const room=(await f.rpc({},'browser-operations-guest',{action:'snapshot',roomId:created.roomId})).rooms[0];assert.equal(room.unreadBuyer,55);
  await page.locator('[aria-live="polite"][aria-relevant="additions"]').evaluate(el=>{el.scrollTop=el.scrollHeight;});
  await page.waitForResponse(r=>r.url().includes('/api/local-support') && r.request().method()==='POST' && r.request().postDataJSON().action==='read');
  assert.equal((await f.rpc({},'browser-operations-guest',{action:'snapshot',roomId:created.roomId})).rooms[0].unreadBuyer,0);
 }finally{await page.close();await f.pg.close();}
});
