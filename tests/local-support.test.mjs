import {test,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createLocalSupport} from '../server/local-support.mjs';
let server,root,base;
beforeEach(async()=>{root=await fs.mkdtemp(path.join(os.tmpdir(),'welmes-support-'));const handler=createLocalSupport({root,resolveActor:async req=>{const token=req.headers.authorization?.replace('Bearer ','');if(!token)return null;return {id:token,email:`${token}@example.com`,name:token,verified:true,admin:token==='staff'};}});server=http.createServer((req,res)=>handler(req,res,()=>{res.statusCode=404;res.end();}));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base=`http://127.0.0.1:${server.address().port}`;});
afterEach(async()=>{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));await fs.rm(root,{recursive:true,force:true});});
function buyer(token){let cookie;const client=async(query='',body)=>{const response=await fetch(base+'/api/local-support'+query,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(token?{authorization:`Bearer ${token}`} :{}),...(body?{origin:base,'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});cookie=response.headers.get('set-cookie')?.split(';')[0] || cookie;return {status:response.status,data:response.headers.get('content-type')?.includes('application/json')?await response.json():Buffer.from(await response.arrayBuffer())};};client.setToken=value=>{token=value;};return client;}
const request=()=>({action:'send',key:randomUUID(),email:'buyer@example.com',content:'Can you confirm the stock?',language:'ko',topic:'stock',context:{items:[{id:167,label:'Biore UV',quantity:5}]}});
test('initial inquiries deduplicate across retry keys and retain ownership protection after login',async()=>{
 const b=buyer(),first={...request(),email:'member@example.com'},a=await b('',first),retry=await b('',{...first,key:randomUUID()});assert.equal(a.data.roomId,retry.data.roomId);
 assert.equal((await b()).data.rooms.length,1);b.setToken('member');await b();b.setToken(null);assert.equal((await b('',first)).status,404);b.setToken('member');
 const altered=await b('',{...first,key:randomUUID(),content:'Different question'});assert.notEqual(altered.data.roomId,a.data.roomId);
});
test('opening support does not create an empty room; first send persists and retries are idempotent',async()=>{const b=buyer();assert.equal((await b()).data.rooms.length,0);const body=request();const first=await b('',body),retry=await b('',body);assert.equal(first.status,200);assert.equal(retry.data.message.id,first.data.message.id);assert.equal((await b()).data.rooms.length,1);assert.equal((await b(`?thread=${first.data.roomId}`)).data.messages.length,1);});
test('another guest cannot read a thread or its private attachment',async()=>{const b=buyer(),other=buyer();const upload=await b('',{action:'upload',name:'quote.pdf',type:'application/pdf',bytes:Buffer.from('%PDF-1.7\nTest PDF').toString('base64')});const first=await b('',{...request(),files:[upload.data.id]});assert.equal((await other(`?thread=${first.data.roomId}`)).status,404);assert.equal((await other(`?file=${upload.data.id}`)).status,404);});
test('client cannot grant itself an admin role or access the admin inbox',async()=>{const b=buyer();assert.equal((await b('?admin=1')).status,403);assert.equal((await b('',{...request(),role:'admin'})).status,403);assert.equal((await b('',{action:'presence',accepting:true})).status,403);});
test('staff notes stay private; replies are persisted and notify only through a local preview outbox',async()=>{const b=buyer(),staff=buyer('staff');const sent=await b('',request());const roomId=sent.data.roomId;await staff('',{action:'note',roomId,content:'Internal supplier cost discussion'});await staff('',{action:'send',role:'admin',roomId,key:randomUUID(),content:'We will check the stock.'});const view=(await b(`?thread=${roomId}`)).data;assert.equal(view.rooms[0].notes,undefined);assert.equal(view.outbox,undefined);assert.equal(view.messages.length,2);assert.ok((await staff('?admin=1')).data.outbox.some(mail=>mail.roomId===roomId && mail.kind==='reply' && mail.status==='preview'));});
test('a resolved conversation reopens when its buyer replies',async()=>{const b=buyer(),staff=buyer('staff');const sent=await b('',request());await staff('',{action:'manage',roomId:sent.data.roomId,status:'resolved'});await b('',{...request(),roomId:sent.data.roomId});assert.equal((await b()).data.rooms[0].status,'unassigned');});
test('member threads are inaccessible after sign-out even with the same visitor cookie',async()=>{const b=buyer('member');const sent=await b('',request());const inbox=JSON.parse(await fs.readFile(path.join(root,'.local-support/inbox.json'),'utf8'));const room=inbox.rooms.find(r=>r.id===sent.data.roomId);assert.equal(room.memberId,'member');b.setToken(null);assert.equal((await b(`?thread=${room.id}`)).status,404);const isolated=buyer('different');assert.equal((await isolated(`?thread=${room.id}`)).status,404);const guest=buyer();assert.equal((await guest(`?thread=${room.id}`)).status,404);});
test('attachment content is validated, and foreign origins are rejected',async()=>{const b=buyer();assert.equal((await b('',{action:'upload',name:'fake.png',type:'image/png',bytes:Buffer.from('<svg/>').toString('base64')})).status,415);const response=await fetch(base+'/api/local-support',{method:'POST',headers:{origin:'https://other.example','content-type':'application/json'},body:JSON.stringify(request())});assert.equal(response.status,403);});
test('email continuation is a one-use capability for the intended guest thread',async()=>{const b=buyer(),staff=buyer('staff'),other=buyer();const sent=await b('',request());const outbox=(await staff('?admin=1')).data.outbox;const mail=outbox.find(item=>item.roomId===sent.data.roomId);const token=new URLSearchParams(new URL(mail.link,'http://localhost').hash.slice(1)).get('resume');assert.equal((await other('',{action:'resume',token})).status,200);assert.equal((await other(`?thread=${sent.data.roomId}`)).status,200);assert.equal((await other('',{action:'resume',token})).status,404);assert.equal((await b(`?thread=${sent.data.roomId}`)).status,404);});
test('history cursors expose earlier messages only within an authorized thread',async()=>{const b=buyer();const first=await b('',request());const file=path.join(root,'.local-support/inbox.json'),data=JSON.parse(await fs.readFile(file,'utf8')),original=data.messages.find(m=>m.roomId===first.data.roomId);for(let i=0;i<51;i++)data.messages.push({...original,id:randomUUID(),key:randomUUID(),content:`Message ${i}`});await fs.writeFile(file,JSON.stringify(data));const latest=(await b(`?thread=${first.data.roomId}`)).data;assert.equal(latest.messages.length,50);assert.equal(latest.hasOlder,true);const older=(await b(`?thread=${first.data.roomId}&before=${latest.messages[0].id}`)).data;assert.equal(older.messages.length,2);assert.equal(older.hasOlder,false);assert.equal(older.messages[0].owner,undefined);});
test('trash is admin-only, hides conversations and files, cancels previews and rejects replies',async()=>{
 const b=buyer(),staff=buyer('staff'),outsider=buyer();const file=await b('',{action:'upload',name:'trash-check.pdf',type:'application/pdf',bytes:Buffer.from('%PDF-1.7\ntrash fixture').toString('base64')});
 const sent=await b('',{...request(),files:[file.data.id]});const roomId=sent.data.roomId;
 for(const action of ['trash','restore','purge'])assert.equal((await b('',{action,roomId,reason:'test'})).status,403);
 assert.equal((await outsider('?admin=1&trash=1')).status,403);assert.equal((await b('?trash=1')).status,403);
 assert.equal((await staff('',{action:'purge',roomId,confirmation:'wrong'})).status,409);
 assert.equal((await staff('',{action:'trash',roomId,reason:'unsupported'})).status,400);
 await staff('',{action:'trash',roomId,reason:'test',detail:'Safe to remove'});
 assert.ok(!(await b()).data.rooms.some(r=>r.id===roomId));assert.equal((await b(`?thread=${roomId}`)).status,410);assert.equal((await b(`?file=${file.data.id}`)).status,410);
 assert.equal((await outsider(`?thread=${roomId}`)).status,404);
 assert.equal((await b('',{...request(),roomId})).status,410);
 assert.equal((await staff('',{action:'send',role:'admin',key:randomUUID(),roomId,content:'Hidden reply'})).status,410);
 assert.equal((await staff('',{action:'note',roomId,content:'Hidden note'})).status,410);
 const trash=(await staff('?admin=1&trash=1')).data;assert.equal(trash.rooms.find(r=>r.id===roomId).deletedReason,'test');assert.ok(trash.metrics.trashed>=1);
 const mail=trash.outbox.find(m=>m.roomId===roomId);assert.equal(mail.status,'cancelled');assert.equal(mail.link,'');
 assert.equal((await staff(`?admin=1&trash=1&file=${file.data.id}`)).status,200);
});
test('restoration preserves history and state without reviving cancelled email links',async()=>{
 const b=buyer(),staff=buyer('staff');const sent=await b('',request()),roomId=sent.data.roomId;
 await staff('',{action:'manage',roomId,status:'resolved'});await staff('',{action:'note',roomId,content:'Retained internal note'});await staff('',{action:'quote',roomId,amount:2500,currency:'JPY'});
 const original=(await staff(`?admin=1&thread=${roomId}`)).data;
 const token=new URLSearchParams(new URL(original.outbox.find(m=>m.roomId===roomId).link,'http://localhost').hash.slice(1)).get('resume');
 await staff('',{action:'trash',roomId,reason:'duplicate'});await staff('',{action:'restore',roomId});
 const view=(await staff(`?admin=1&thread=${roomId}`)).data;const room=view.rooms.find(r=>r.id===roomId);assert.equal(room.status,'resolved');assert.equal(room.deletedAt,undefined);assert.equal(room.notes[0].content,'Retained internal note');assert.equal(room.quotes[0].amount,2500);assert.deepEqual(view.messages,original.messages);
 assert.equal((await b('',{action:'resume',token})).status,404);assert.equal((await b(`?thread=${roomId}`)).status,200);assert.equal(view.outbox.find(m=>m.roomId===roomId).status,'cancelled');
});
test('permanent purge requires a trashed room and exact number, removes bytes/data and never reuses inquiry numbers',async()=>{
 const b=buyer(),staff=buyer('staff');const file=await b('',{action:'upload',name:'purge-check.pdf',type:'application/pdf',bytes:Buffer.from('%PDF-1.7\npurge fixture').toString('base64')});
 const sent=await b('',{...request(),files:[file.data.id]}),roomId=sent.data.roomId;const room=(await b()).data.rooms.find(r=>r.id===roomId);
 await staff('',{action:'trash',roomId,reason:'spam'});assert.equal((await staff('',{action:'purge',roomId,confirmation:'wrong'})).status,400);
 assert.equal((await staff('',{action:'purge',roomId,confirmation:room.number})).status,200);assert.equal((await staff('',{action:'purge',roomId,confirmation:room.number})).status,200);
 const data=JSON.parse(await fs.readFile(path.join(root,'.local-support/inbox.json'),'utf8'));
 for(const collection of ['rooms','messages','files','outbox','events'])assert.ok(!data[collection].some(item=>(item.roomId || item.id)===roomId));
 assert.ok(!data.files.some(item=>item.id===file.data.id));await assert.rejects(fs.stat(path.join(root,'.local-support',file.data.id)),{code:'ENOENT'});
 const audit=data.audit.filter(item=>item.roomId===roomId);assert.equal(audit.length,1);assert.equal(audit[0].action,'purged');assert.equal(audit[0].content,undefined);assert.equal(audit[0].actorId,'staff');
 assert.equal((await b(`?thread=${roomId}`)).status,404);assert.equal((await staff(`?admin=1&trash=1&thread=${roomId}`)).status,404);
 const next=await b('',request()),newRoom=(await b()).data.rooms.find(r=>r.id===next.data.roomId);assert.ok(Number(newRoom.number.slice(2))>Number(room.number.slice(2)));
});
test('failed physical-file cleanup remains durable and retries on the next request',async()=>{
 const b=buyer(),staff=buyer('staff');const file=await b('',{action:'upload',name:'cleanup.pdf',type:'application/pdf',bytes:Buffer.from('%PDF-1.7\ncleanup fixture').toString('base64')});
 const sent=await b('',{...request(),files:[file.data.id]}),roomId=sent.data.roomId;const room=(await b()).data.rooms.find(r=>r.id===roomId);
 const filePath=path.join(root,'.local-support',file.data.id);await fs.unlink(filePath);await fs.mkdir(filePath); // deterministic EISDIR simulates an unlink failure
 await staff('',{action:'trash',roomId,reason:'test'});assert.equal((await staff('',{action:'purge',roomId,confirmation:room.number})).status,200);
 let stored=JSON.parse(await fs.readFile(path.join(root,'.local-support/inbox.json'),'utf8'));assert.ok(stored.fileDeletes.includes(file.data.id));assert.ok(!stored.rooms.some(r=>r.id===roomId));
 await fs.rmdir(filePath);await staff('?admin=1');stored=JSON.parse(await fs.readFile(path.join(root,'.local-support/inbox.json'),'utf8'));assert.deepEqual(stored.fileDeletes,[]);
});
