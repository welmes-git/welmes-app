import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fixture,submission,staff,buyer,admin,otherAdmin} from './helpers/support-operations.mjs';
let f;before(async()=>{f=await fixture();});after(async()=>f?.pg.close());
test('guest retry after account claim and logout cannot return the saved message',async()=>{
 const b=submission(),r=await f.rpc({},'claim',b);await f.rpc(buyer,'claim',{action:'snapshot'});
 await assert.rejects(f.rpc({},'claim',{action:'snapshot',roomId:r.roomId}),/not_found/);
 await assert.rejects(f.rpc({},'claim',b),/not_found/);
});
test('trash blocks all customer paths and mutations; restore preserves unread and invalidates old links',async()=>{
 const b=submission(),r=await f.rpc({},'trash',b),id=r.roomId;
 await f.change(id,'manage',{assignee:admin,status:'welmes'});
 await f.rpc(staff,'staff',{action:'note',roomId:id,content:'Private'});
 const before=(await f.snapshot(id)).rooms.find(r=>r.id===id);
 await f.change(id,'trash',{reason:'test',detail:'Synthetic'});
 await assert.rejects(f.rpc({},'trash',{action:'snapshot',roomId:id}),/deleted/);
 await assert.rejects(f.rpc({},'trash',b),/deleted/);
 await assert.rejects(f.rpc({},'trash',{action:'resume',tokenHash:b.tokenHash}),/expired/);
 await assert.rejects(f.rpc(staff,'staff',{...submission(),role:'admin',roomId:id}),/deleted/);
 const trash=await f.snapshot(id,'trash');assert.equal(trash.rooms[0].deletedReason,'test');assert.equal(trash.outbox.filter(m=>m.roomId===id).every(m=>m.status==='cancelled'),true);
 await f.change(id,'restore');const after=(await f.snapshot(id)).rooms.find(r=>r.id===id);assert.equal(after.assignee,before.assignee);assert.equal(after.unreadAdmin,before.unreadAdmin);assert.deepEqual(after.notes,before.notes);
 await assert.rejects(f.rpc({},'trash',{action:'resume',tokenHash:b.tokenHash}),/expired/);
});
test('permission, expected revision and action idempotency protect lifecycle operations',async()=>{
 const r=await f.rpc({},'cas',submission()),id=r.roomId;const body={action:'trash',roomId:id,reason:'test',expectedRevision:1,requestKey:crypto.randomUUID()};
 await assert.rejects(f.rpc({},'cas',body),/forbidden/);await f.rpc(staff,'staff',body);
 await f.change(id,'restore');await f.rpc(staff,'staff',body);assert.equal((await f.snapshot(id)).rooms.find(r=>r.id===id).deletedAt,null);
 await assert.rejects(f.rpc(staff,'staff',{...body,reason:'spam'}),/idempotency_conflict/);
 await assert.rejects(f.rpc(staff,'staff',{...body,requestKey:crypto.randomUUID()}),/state_conflict/);
});
test('archive retains buyer access and a buyer followup reopens and unarchives',async()=>{
 const r=await f.rpc({},'archive',submission()),id=r.roomId;
 await assert.rejects(f.change(id,'archive'),/state_conflict/);await f.change(id,'manage',{status:'resolved'});await f.change(id,'archive');
 assert.ok((await f.rpc({},'archive',{action:'snapshot',roomId:id})).rooms.some(r=>r.id===id));assert.ok(!(await f.snapshot()).rooms.some(r=>r.id===id));
 await f.rpc({},'archive',{...submission(),roomId:id,content:'Followup'});const room=(await f.snapshot(id)).rooms.find(r=>r.id===id);assert.equal(room.archivedAt,null);assert.equal(room.status,'unassigned');
});
test('explicit unassigned status clears the assignee and unassigned filter includes ownerless buyer-waiting rooms',async()=>{
 const r=await f.rpc({},'assignment-ops',submission()),id=r.roomId;
 await f.change(id,'manage',{assignee:admin});await f.change(id,'manage',{status:'unassigned'});
 let room=(await f.snapshot(id)).rooms.find(r=>r.id===id);assert.equal(room.status,'unassigned');assert.equal(room.assignee,undefined);
 await f.rpc(staff,'staff',{...submission(),role:'admin',roomId:id,content:'Reply without taking ownership'});
 const list=await f.rpc(staff,'staff',{action:'snapshot',admin:true,filter:'unassigned'});room=list.rooms.find(r=>r.id===id);assert.ok(room);assert.equal(room.status,'buyer');
});
test('after cursors recover 55 new messages and read acknowledges only displayed messages',async()=>{
 const r=await f.rpc({},'cursor-ops',submission()),id=r.roomId;
 for(let n=0;n<55;n++)await f.rpc(staff,'staff',{...submission(),role:'admin',roomId:id,content:`Reply ${n}`});
 const a=await f.rpc({},'cursor-ops',{action:'snapshot',roomId:id,after:r.message.id});assert.equal(a.messages.length,50);assert.equal(a.hasNewer,true);assert.equal(a.rooms.find(r=>r.id===id).unreadBuyer,55);
 await f.rpc({},'cursor-ops',{action:'read',roomId:id,messageId:a.messages.at(-1).id});
 const b=await f.rpc({},'cursor-ops',{action:'snapshot',roomId:id,after:a.messages.at(-1).id});assert.equal(b.messages.length,5);assert.equal(b.hasNewer,false);assert.equal(b.rooms.find(r=>r.id===id).unreadBuyer,5);
 assert.equal(new Set([r.message,...a.messages,...b.messages].map(m=>m.id)).size,56);
 await assert.rejects(f.rpc({},'someone-else',{action:'read',roomId:id,messageId:b.messages[0].id}),/not_found/);
});
test('server search finds an old inquiry beyond 200; cursor pages have no gaps or duplicates',async()=>{
 await f.pg.exec(`insert into buyer_support_rooms(email,guest,data,created_at,updated_at) select 'synthetic@example.test','pagination',jsonb_build_object('name','Page '||n,'status','unassigned','language','ko','context','{}'::jsonb),now()-n*interval '1 minute',now()-n*interval '1 minute' from generate_series(1,205)n;`);
 const result=await f.rpc(staff,'staff',{action:'snapshot',admin:true,search:'Page 205'});assert.equal(result.total,1);assert.equal(result.rooms[0].name,'Page 205');
 for(const sort of ['recent','oldest']){let cursor,ids=[];do{const s=await f.rpc(staff,'staff',{action:'snapshot',admin:true,search:'Page ',sort,limit:23,cursor});ids.push(...s.rooms.map(r=>r.id));cursor=s.nextCursor;}while(cursor);assert.equal(ids.length,205);assert.equal(new Set(ids).size,205);}
});
test('purge deletes owned data, preserves independent data, leaves retry tombstones and retries file cleanup',async()=>{
 const b=submission(),upload=crypto.randomUUID();await f.rpc({},'purge',{action:'upload_prepare',id:upload,file:{id:upload,name:'synthetic.pdf',type:'application/pdf',size:10}});await f.rpc({},'purge',{action:'upload_complete',id:upload});b.files=[upload];const r=await f.rpc({},'purge',b),id=r.roomId;assert.equal((await f.rpc({},'purge',b)).message.id,r.message.id);
 await f.pg.exec(`insert into members values(gen_random_uuid(),'${otherAdmin}',true,'Other');`);
 await f.change(id,'trash',{reason:'test'});const rev=(await f.pg.query('select revision from buyer_support_rooms where id=$1',[id])).rows[0].revision;
 await assert.rejects(f.rpc({...staff,id:otherAdmin},'other',{action:'purge',roomId:id,confirmation:(await f.snapshot(id,'trash')).rooms[0].number,expectedRevision:rev,requestKey:crypto.randomUUID()}),/forbidden/);
 await assert.rejects(f.change(id,'purge',{confirmation:'wrong'}),/confirmation/);
 const number=(await f.snapshot(id,'trash')).rooms[0].number,body={action:'purge',roomId:id,confirmation:number,expectedRevision:rev,requestKey:crypto.randomUUID()};const result=await f.rpc(staff,'staff',body);assert.deepEqual(await f.rpc(staff,'staff',body),result);
 for(const table of ['buyer_support_messages','buyer_support_files','buyer_support_mail','buyer_support_continuations','buyer_support_audit'])assert.equal((await f.pg.query(`select count(*) n from ${table} where room_id=$1`,[id])).rows[0].n,0);
 await assert.rejects(f.rpc({},'purge',b),/not_found/);assert.equal((await f.pg.query('select count(*) n from members')).rows[0].n,3);
 let jobs=(await f.pg.query('select * from claim_buyer_support_cleanup(25)')).rows;const task=jobs.find(j=>j.job_id===result.jobId);assert.ok(task);
 await f.pg.query('select finish_buyer_support_cleanup($1,$2,$3)',[task.id,task.attempts,'Storage HTTP 503']);assert.equal((await f.pg.query('select done_at from buyer_support_file_cleanup where id=$1',[task.id])).rows[0].done_at,null);
 await f.pg.query("update buyer_support_file_cleanup set available_at=now(),verify_after=now()-interval '1 second' where id=$1",[task.id]);jobs=(await f.pg.query('select * from claim_buyer_support_cleanup(25)')).rows;const retry=jobs.find(j=>j.id===task.id);await f.pg.query('select finish_buyer_support_cleanup($1,$2,null)',[retry.id,retry.attempts]);assert.equal((await f.pg.query('select status from buyer_support_deletions where id=$1',[result.jobId])).rows[0].status,'complete');
});
test('claimed mail cannot dispatch after trash; exhausted and ambiguous old mail is not retried',async()=>{
 await f.pg.exec("update buyer_support_mail set status='sent' where status in('pending','failed','processing');");
 const r=await f.rpc({},'dispatch',submission()),id=r.roomId;
 const mail=(await f.pg.query('select * from claim_buyer_support_mail(20)')).rows.find(m=>m.room_id===id);assert.ok(mail);await f.change(id,'trash',{reason:'test'});
 assert.equal((await f.pg.query('select begin_buyer_support_dispatch($1,$2) ok',[mail.id,mail.attempts])).rows[0].ok,false);
 await f.pg.exec("update buyer_support_mail set status='failed',attempts=8 where status='pending';");await f.pg.query('select * from claim_buyer_support_mail(20)');assert.equal((await f.pg.query("select count(*) n from buyer_support_mail where status in('pending','failed') and attempts>=8")).rows[0].n,0);
});
test('migration reapplication preserves state and does not grant future admins purge rights',async()=>{
 await f.pg.exec(await fs.readFile(new URL('../supabase/migrations/20261121_buyer_support_operations.sql',import.meta.url),'utf8'));
 assert.equal((await f.pg.query('select count(*) n from buyer_support_permissions where actor_id=$1',[otherAdmin])).rows[0].n,0);
});
test('legacy duplicates are retired and purged without deleting independent customer records',async()=>{
 const id=crypto.randomUUID();await f.pg.query("insert into support_rooms(id,member_email,member_name,status,created_at) values($1,'synthetic@example.test','Legacy','open',now())",[id]);
 await f.pg.query("insert into buyer_support_rooms(id,email,data) values($1,'synthetic@example.test','{\"name\":\"Legacy\",\"language\":\"ko\",\"status\":\"unassigned\",\"context\":{}}')",[id]);
 await f.pg.query('insert into buyer_support_legacy_map values($1)',[id]);
 await assert.rejects(f.pg.query("update support_rooms set member_name='Retired' where id=$1",[id]),/support_route_retired/);
 await f.change(id,'trash',{reason:'test'});const r=(await f.snapshot(id,'trash')).rooms.find(r=>r.id===id);await f.change(id,'purge',{confirmation:r.number});
 assert.equal((await f.pg.query('select count(*) n from support_rooms where id=$1',[id])).rows[0].n,0);
});
test('real PostgreSQL serializes trash against replies and concurrent initial submissions', {skip:!process.env.SUPPORT_TEST_DATABASE_URL},async()=>{
 const sql=f.pg.connection,body=submission(),created=await f.rpc({},'parallel',body),id=created.roomId;
 let locked,release;const ready=new Promise(resolve=>locked=resolve),gate=new Promise(resolve=>release=resolve);
 const transaction=sql.begin(async tx=>{await tx.unsafe('select buyer_support_api($1::jsonb,$2,$3::jsonb)',[tx.json(staff),'staff',tx.json({action:'trash',roomId:id,reason:'test',expectedRevision:1,requestKey:crypto.randomUUID()})]);locked();await gate;});
 await ready;const reply=f.rpc({},'parallel',{...submission(),roomId:id,content:'Racing reply'});const rejected=assert.rejects(reply,/deleted/);release();await transaction;await rejected;
 assert.equal((await f.pg.query('select count(*) n from buyer_support_messages where room_id=$1',[id])).rows[0].n,1);
 const template=submission(),results=await Promise.all(Array.from({length:6},()=>f.rpc({},'parallel-initial',{...template,key:crypto.randomUUID()})));
 assert.equal(new Set(results.map(r=>r.roomId)).size,1);assert.equal((await f.pg.query('select count(*) n from buyer_support_mail where room_id=$1',[results[0].roomId])).rows[0].n,2);
});
test('analytics hides trashed inquiries, purges their events and rejects delayed conversion ingestion',async()=>{
 await f.pg.exec('create function public.is_admin() returns boolean language sql as $$select true$$');
 await f.pg.exec(await fs.readFile(new URL('../supabase/migrations/20261012_traffic_analytics.sql',import.meta.url),'utf8'));
 await f.pg.exec(await fs.readFile(new URL('../supabase/migrations/20261121_buyer_support_operations.sql',import.meta.url),'utf8'));
 const created=await f.rpc({},'analytics-ops',submission()),id=created.roomId,key='a'.repeat(64),event={event:'inquiry_submitted',session_id:crypto.randomUUID(),event_id:crypto.randomUUID(),language:'ko',device:'desktop',page:'/support',attribution:{channel:'direct_unknown',source:'',medium:'',campaign:'',referrer_host:'',evidence:'unknown',landing:'/support'}};
 await f.pg.query('select buyer_support_register_conversion($1,$2)',[id,key]);
 await f.pg.query('select record_traffic_event($1::jsonb,$2,$3)',[JSON.stringify(event),'JP',key]);assert.equal((await f.pg.query('select count(*) n from traffic_events')).rows[0].n,1);
 await f.change(id,'trash',{reason:'test'});assert.equal((await f.pg.query('select buyer_support_conversion_visible($1) visible',[key])).rows[0].visible,false);
 const report=(await f.pg.query('select admin_traffic_snapshot() data')).rows[0].data;assert.equal(report.summary.inquiries,0);
 await f.change(id,'purge',{confirmation:(await f.snapshot(id,'trash')).rooms.find(r=>r.id===id).number});assert.equal((await f.pg.query('select count(*) n from traffic_events')).rows[0].n,0);
 await f.pg.query('select record_traffic_event($1::jsonb,$2,$3)',[JSON.stringify({...event,event_id:crypto.randomUUID()}),'JP',key]);assert.equal((await f.pg.query('select count(*) n from traffic_events')).rows[0].n,0);
});
