import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {buyerSupport,validAttachment} from '../server/buyer-support.mjs';
let pg;
const member='11111111-1111-4111-8111-111111111111',admin='22222222-2222-4222-8222-222222222222';
const guest='guest-secret-hash',other='different-guest-hash';
const actor={id:member,email:'buyer@example.test',name:'Buyer',verified:true};
const staff={id:admin,email:'admin@example.test',name:'Admin',verified:true,admin:true};
const rpc=async(a,g,b)=>(await pg.query('select buyer_support_api($1::jsonb,$2,$3::jsonb) data',[JSON.stringify(a),g,JSON.stringify(b)])).rows[0].data;
const body=(key='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')=>({action:'send',key,email:'buyer@example.test',name:'Buyer',language:'ja',topic:'quote',content:'Inquiry',context:{},files:[],tokenHash:key,link:'/support#resume=safe-secret',role:'member'});
before(async()=>{
 pg=new PGlite();await pg.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema storage;create table auth.users(id uuid primary key);create table members(id uuid primary key,auth_id uuid,is_admin boolean);create table support_rooms(id uuid,member_id uuid,member_email text,member_name text,status text,created_at timestamptz,last_message_at timestamptz,last_message text,unread_admin integer);create table support_messages(id uuid,room_id uuid,sender_id uuid,sender_name text,role text,content text,created_at timestamptz);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);insert into auth.users values('${member}'),('${admin}');insert into members values(gen_random_uuid(),'${member}',false),(gen_random_uuid(),'${admin}',true);`);
 await pg.exec(await fs.readFile(new URL('../supabase/migrations/20261003_buyer_support.sql',import.meta.url),'utf8'));
 await pg.exec(await fs.readFile(new URL('../supabase/migrations/20261026_buyer_support_dedup.sql',import.meta.url),'utf8'));
});
after(async()=>pg?.close());
test('durable inquiry, transactional outbox, private notes, owner checks, idempotent retry',async()=>{
 const first=await rpc({},guest,body());const repeated=await rpc({},guest,body());assert.equal(first.roomId,repeated.roomId);assert.equal(first.message.id,repeated.message.id);
 const counts=(await pg.query('select (select count(*) from buyer_support_rooms) rooms,(select count(*) from buyer_support_messages) messages,(select count(*) from buyer_support_mail) mail')).rows[0];assert.equal(counts.rooms,1);assert.equal(counts.messages,1);assert.equal(counts.mail,2);
 assert.equal((await rpc({},other,{action:'snapshot'})).rooms.length,0);
 await assert.rejects(rpc({},other,{action:'snapshot',roomId:first.roomId}),/not_found/);
 await assert.rejects(rpc({admin:true},other,{action:'snapshot',admin:true}),/forbidden/);
 await rpc(staff,other,{action:'note',roomId:first.roomId,content:'Internal only'});
 await rpc(staff,other,{action:'quote',roomId:first.roomId,amount:4000,currency:'JPY'});
 const publicView=await rpc({},guest,{action:'snapshot',roomId:first.roomId});assert.equal(publicView.rooms[0].notes,undefined);assert.equal(publicView.rooms[0].quotes,undefined);assert.equal(publicView.outbox,undefined);
 const staffView=await rpc(staff,other,{action:'snapshot',roomId:first.roomId,admin:true});assert.equal(staffView.rooms[0].notes.length,1);assert.equal(staffView.metrics.quotes,1);assert.equal(staffView.outbox[0].link,'');
 const reply=await rpc(staff,other,{...body('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),roomId:first.roomId,role:'admin',content:'Reply'});assert.equal(reply.message.role,'admin');
 const mail=(await pg.query("select payload from buyer_support_mail where kind='reply'")).rows[0].payload;assert.ok(mail.link.startsWith('/ja/support#resume='));
});
test('verified login claims only matching guest threads, and logout cannot access member conversations',async()=>{
 const first=await rpc(actor,guest,{...body('cccccccc-cccc-4ccc-8ccc-cccccccccccc')});
 await assert.rejects(rpc({},guest,{action:'snapshot',roomId:first.roomId}),/not_found/);
 await assert.rejects(rpc({},guest,{action:'send',roomId:first.roomId,key:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',content:'attack'}),/not_found/);
 const mine=await rpc(actor,guest,{action:'snapshot',roomId:first.roomId});assert.ok(mine.rooms.some(r=>r.id===first.roomId));
 await assert.rejects(rpc(staff,other,{action:'snapshot',roomId:first.roomId}),/not_found/); // no explicit staff view
 const migrated=mine.rooms.find(r=>r.id!==first.roomId);assert.ok(migrated);
 await assert.rejects(rpc({},guest,{action:'resume',tokenHash:'cccccccc-cccc-4ccc-8ccc-cccccccccccc'}),/unauthorized/);
});
test('file owner validation rolls back a new room and its notification outbox',async()=>{
 const file='33333333-3333-4333-8333-333333333333';await rpc({},other,{action:'upload_prepare',id:file,file:{id:file,name:'private.pdf',type:'application/pdf',size:10}});await rpc({},other,{action:'upload_complete',id:file});
 const count=()=>pg.query('select (select count(*) from buyer_support_rooms) rooms,(select count(*) from buyer_support_mail) mail');const before=(await count()).rows[0];
 await assert.rejects(rpc({},guest,{...body('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),files:[file]}),/file_owner/);
 assert.deepEqual((await count()).rows[0],before);
 await assert.rejects(rpc({},guest,{action:'file',id:file}),/not_found/);
});
test('cursor retrieves older messages, role escalation fails and distributed limits persist',async()=>{
 const first=await rpc({},other,{...body('ffffffff-ffff-4fff-8fff-ffffffffffff')});
 for(let i=0;i<55;i++)await rpc({},other,{...body(`cursor-${String(i).padStart(25,'0')}`),roomId:first.roomId,content:`Message ${i}`});
 const latest=await rpc({},other,{action:'snapshot',roomId:first.roomId});assert.equal(latest.messages.length,50);assert.equal(latest.hasOlder,true);
 const older=await rpc({},other,{action:'snapshot',roomId:first.roomId,before:latest.messages[0].id});assert.equal(older.messages.length,6);assert.equal(older.hasOlder,false);
 await assert.rejects(rpc({},other,{...body(),roomId:first.roomId,role:'admin'}),/forbidden/);
 assert.equal((await pg.query("select buyer_support_limit('rate-test',1,60) ok")).rows[0].ok,true);assert.equal((await pg.query("select buyer_support_limit('rate-test',1,60) ok")).rows[0].ok,false);
});
test('production endpoint denies forged origins, staff calls and body/token abuse before writes',async()=>{
 const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'private-test'};
 const request=(body,origin='https://www.welmes.business')=>new Request('https://www.welmes.business/api/support',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const db={rpc:async()=>({data:true,error:null})};
 assert.equal((await buyerSupport(request(body(),'https://evil.test'),env,{db})).status,403);
 assert.equal((await buyerSupport(request({...body(),role:'admin'}),env,{db})).status,403);
 assert.equal((await buyerSupport(request({action:'resume',token:'tiny'}),env,{db})).status,400);
 assert.equal((await buyerSupport(request({action:'send',content:'x'.repeat(70000)}),env,{db})).status,413);
 assert.ok(validAttachment(Buffer.from('%PDF-1.7'),'application/pdf'));assert.ok(!validAttachment(Buffer.from('<svg>bad</svg>'),'image/png'));
});
test('order inquiry accepts the real text order-number format and verifies buyer ownership through user RLS',async()=>{
 const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'private-test'};let saved;
 const memberQuery={eq:()=>memberQuery,maybeSingle:async()=>({data:{company_name:'Buyer',is_admin:false},error:null})};
 const db={auth:{getUser:async()=>({data:{user:{id:member,email:actor.email,email_confirmed_at:'2026-10-01'}},error:null})},from:()=>({select:()=>memberQuery}),rpc:async(name,args)=>{if(name==='buyer_support_api'){saved=args.p_body;return {data:{roomId:'test'},error:null};}return {data:true,error:null};}};
 const make=()=>new Request('https://www.welmes.business/api/support',{method:'POST',headers:{origin:'https://www.welmes.business',authorization:'Bearer test-token','Content-Type':'application/json'},body:JSON.stringify({...body(),context:{orderId:'ORD-20261003-123'}})});
 const ownerQuery={eq:(field,value)=>{assert.equal(field,'id');assert.equal(value,'ORD-20261003-123');return ownerQuery;},maybeSingle:async()=>({data:{id:'ORD-20261003-123'},error:null})};
 const userClient={from:table=>{assert.equal(table,'orders');return {select:()=>ownerQuery};}};
 assert.equal((await buyerSupport(make(),env,{db,userClient})).status,200);assert.equal(saved.context.orderId,'ORD-20261003-123');
 ownerQuery.maybeSingle=async()=>({data:null,error:null});assert.equal((await buyerSupport(make(),env,{db,userClient})).status,403);
});

test('initial inquiry retries across keys create one room and two notifications, while changed requests stay separate',async()=>{
 const g='dedup-test-guest';
 const counts=async()=>(await pg.query('select (select count(*) from buyer_support_rooms) rooms,(select count(*) from buyer_support_messages) messages,(select count(*) from buyer_support_mail) mail')).rows[0];
 const before=await counts();
 const first=await rpc({},g,body('dedup-first'));
 const retry=await rpc({},g,body('dedup-reopen'));
 assert.equal(retry.roomId,first.roomId);assert.equal(retry.message.id,first.message.id);
 assert.equal((await rpc({},g,body('dedup-reopen'))).message.id,first.message.id);
 const after=await counts();assert.equal(after.rooms-before.rooms,1);assert.equal(after.messages-before.messages,1);assert.equal(after.mail-before.mail,2);
 assert.notEqual((await rpc({},g,{...body('dedup-edited'),content:'Changed inquiry'})).roomId,first.roomId);
 assert.notEqual((await rpc({},'separate-buyer',body('dedup-other'))).roomId,first.roomId);
 assert.notEqual((await rpc({},g,{...body('dedup-context'),context:{country:'Japan'}})).roomId,first.roomId);
 await pg.exec("update buyer_support_submissions set created_at=now()-interval '11 minutes' where owner='dedup-test-guest'");
 assert.equal((await rpc({},g,body('dedup-reopen'))).message.id,first.message.id,'alias retries remain stable after the content window');
 assert.notEqual((await rpc({},g,body('dedup-after-window'))).roomId,first.roomId);
 const reply=await rpc({},g,{...body('dedup-followup'),roomId:first.roomId});assert.notEqual(reply.message.id,first.message.id,'explicit followups are not suppressed');
});

test('dedup migration can be reapplied without changing the function',async()=>{
 const definition=async()=>(await pg.query("select pg_get_functiondef('buyer_support_api(jsonb,text,jsonb)'::regprocedure) definition")).rows[0].definition;
 const original=await definition();await pg.exec(await fs.readFile(new URL('../supabase/migrations/20261026_buyer_support_dedup.sql',import.meta.url),'utf8'));assert.equal(await definition(),original);
});
