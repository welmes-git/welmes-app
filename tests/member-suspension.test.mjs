import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
const root=new URL('../',import.meta.url);
const read=file=>fs.readFile(new URL(file,root),'utf8');
const admin='00000000-0000-0000-0000-000000000001';
let db,adminMember;
const as=async(uid,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.sub',$1,false),set_config('request.jwt.role',$2,false)",[uid??'',role]);await db.exec('set role '+role);};
const access=async(memberId,action,status,revision,reason='Explicit local test review reason',key=crypto.randomUUID())=>(await db.query('select admin_set_member_access($1,$2,$3,$4,$5,$6) result',[memberId,action,status,revision,reason,key])).rows[0].result;
async function member(status='approved'){
 const uid=crypto.randomUUID();await db.exec('reset role');await db.query("insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values($1,$2,'{\"company_name\":\"Synthetic buyer\"}',now())",[uid,uid+'@example.test']);
 const mid=(await db.query('select id from members where auth_id=$1',[uid])).rows[0].id;
 if(status!=='pending'){
  await db.query("insert into storage.objects(bucket_id,name) values('business-certificates',$1)",[uid+'/fixture.pdf']);await as(uid);
  await db.query('select save_member_application($1,true,$2)',[JSON.stringify({companyName:'Synthetic buyer',representative:'Local fixture',businessCountry:'KR',businessNumber:'1234567890',phone:'+821000000000',address:'Local address',certificatePath:uid+'/fixture.pdf'}),JSON.stringify({terms:true,privacy:true,version:'2026-10-01'})]);
  await as(admin);await db.query('update members set status=$1 where id=$2',[status,mid]);
 }
 return {uid,mid};
}
before(async()=>{
 db=new PGlite({extensions:{pg_trgm,pgcrypto}});
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;create schema extensions;create extension pgcrypto;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select nullif(current_setting('request.jwt.role',true),'')$$;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,banned_until timestamptz);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,owner uuid,metadata jsonb);
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
 create publication supabase_realtime;grant usage on schema public,auth,storage to anon,authenticated,service_role;
 alter default privileges in schema public grant select,insert,update,delete on tables to anon,authenticated,service_role;
 alter default privileges in schema public grant usage,select on sequences to anon,authenticated,service_role;`);
 await db.exec(await read('supabase_schema.sql'));await db.exec(await read('supabase/bootstrap/commerce-relations.sql'));
 await db.query("insert into auth.users values($1,'admin@example.test','{}',now(),null)",[admin]);await db.query("update members set status='approved',is_admin=true where auth_id=$1",[admin]);
 const migrations=(await fs.readdir(new URL('supabase/migrations/',root))).filter(n=>n.endsWith('.sql')&&n<='20261112_member_suspension.sql').sort();
 for(const migration of migrations)await db.exec(await read('supabase/migrations/'+migration));
 adminMember=(await db.query('select id from members where auth_id=$1',[admin])).rows[0].id;
 await db.exec(`insert into products(id,name,name_en,name_en_status,brand,stock,status,wholesale_price,original_price,set_options) values(900001,'Synthetic product','Synthetic product','human_approved','Fixture',100,'active',100,200,'[]');`);
});
after(async()=>db?.close());

test('suspension denies new approved commerce for an unchanged request identity while preserving history, reservations and existing payment records',async()=>{
 const buyer=await member();await as(buyer.uid);
 const shipping={company:'Synthetic buyer',recipient:'Fixture',phone:'+821000000000',addressLine1:'Test street',city:'Seoul',zipCode:'00000',countryCode:'KR',country:'South Korea'};
 const args=[JSON.stringify([{product_id:900001,quantity:1}]),JSON.stringify(shipping)];
 const placed=(await db.query("select place_order($1,$2,'bank_transfer') result",args)).rows[0].result;
 const request=(await db.query('select commercial_rfq_api($1) result',[JSON.stringify({action:'request',key:crypto.randomUUID(),destination:'KR',items:[{product_id:900001,quantity:1}]})])).rows[0].result;
 assert.equal((await db.query('select id from product_prices_approved where id=900001')).rows.length,1);
 await as(admin);const mails=(await db.query('select count(*) n from member_mail_outbox where member_id=$1',[buyer.mid])).rows[0].n;
 const state=await access(buyer.mid,'suspend','approved',0);assert.equal(state.status,'suspended');assert.equal(state.access_revision,1);
 const suspendedPage=(await db.query("select admin_console_page('members',0,25,'suspended','') result")).rows[0].result;assert.ok(suspendedPage.items.some(m=>m.id===buyer.mid));
 await as(buyer.uid);assert.equal((await db.query('select id from product_prices_approved where id=900001')).rows.length,0);
 await assert.rejects(db.query('select quote_order($1,$2)',args),/MEMBER_NOT_APPROVED/);
 await assert.rejects(db.query("select place_order($1,$2,'paypal')",args),/MEMBER_NOT_APPROVED/);
 await assert.rejects(db.query('select commercial_rfq_api($1)',[JSON.stringify({action:'request',key:crypto.randomUUID(),destination:'KR',items:[{product_id:900001,quantity:1}]})]),/RFQ_MEMBER_NOT_APPROVED/);
 await assert.rejects(db.query('select commercial_rfq_api($1)',[JSON.stringify({action:'snapshot',rfq_id:request.rfq_id})]),/RFQ_MEMBER_NOT_APPROVED/);
 await assert.rejects(db.query('select commercial_trade_document_api($1)',[JSON.stringify({action:'snapshot'})]),/TRADE_UNAUTHORIZED/);
 await assert.rejects(db.query(`insert into cart_items(member_id,product_id,product_snapshot,quantity) values($1,900001,'{"id":900001}',1)`,[buyer.mid]),/row-level security/);
 const history=(await db.query('select payment_status,status from orders where id=$1',[placed.order_id])).rows[0];assert.deepEqual(history,{payment_status:'unpaid',status:'pending'});
 await assert.rejects(db.query("update members set company_name='Changed while suspended' where id=$1",[buyer.mid]),/MEMBER_ACCESS_SUSPENDED/);
 await as(admin);assert.equal((await db.query('select count(*) n from member_mail_outbox where member_id=$1',[buyer.mid])).rows[0].n,mails);
 const restored=await access(buyer.mid,'restore','suspended',1);assert.equal(restored.status,'approved');
 await as(buyer.uid);assert.equal((await db.query('select id from product_prices_approved where id=900001')).rows.length,1);
 assert.equal((await db.query('select commercial_rfq_api($1) result',[JSON.stringify({action:'snapshot',rfq_id:request.rfq_id})])).rows[0].result.rfqs.length,1);
 await as(admin);assert.equal((await db.query('select count(*) n from member_mail_outbox where member_id=$1',[buyer.mid])).rows[0].n,mails);
});

test('administrator transitions preserve the previous review state, require CAS and bind retries to the exact action and actor',async()=>{
 for(const previous of ['pending','rejected','approved']){
  const buyer=await member(previous);await as(admin);const key=crypto.randomUUID();
  await access(buyer.mid,'suspend',previous,0,'Operator reviewed the account',key);
  assert.equal((await access(buyer.mid,'suspend',previous,0,'Operator reviewed the account',key)).reused,true);
  await assert.rejects(access(buyer.mid,'suspend',previous,0,'Different operator review reason',key),/IDEMPOTENCY_CONFLICT/);
  await assert.rejects(access(buyer.mid,'restore','suspended',0),/STATE_CONFLICT/);
  const result=await access(buyer.mid,'restore','suspended',1);assert.equal(result.status,previous);assert.equal(result.access_revision,2);
  await assert.rejects(access(buyer.mid,'suspend',previous,0),/STATE_CONFLICT/);
  assert.equal((await access(buyer.mid,'suspend',previous,0,'Operator reviewed the account',key)).status,previous,'late retry returns current state without repeating suspension');
  const state=(await db.query('select suspension_reason,suspended_previous_status,suspended_at from members where id=$1',[buyer.mid])).rows[0];assert.deepEqual(state,{suspension_reason:null,suspended_previous_status:null,suspended_at:null});
  assert.equal((await db.query('select count(*) n from member_access_events where member_id=$1',[buyer.mid])).rows[0].n,2);
 }
});

test('buyers, anonymous callers, direct admin PATCH and caller-controlled settings cannot bypass the audited transition',async()=>{
 const buyer=await member();await as(buyer.uid);
 await assert.rejects(access(buyer.mid,'suspend','approved',0),/ADMIN_REQUIRED/);
 assert.equal((await db.query('select * from member_access_events')).rows.length,0);
 await assert.rejects(db.query('update members set access_revision=2 where id=$1',[buyer.mid]),/MEMBER_ACCESS_RPC_REQUIRED/);
 await as(admin);await assert.rejects(db.query("update members set status='suspended',suspended_previous_status='approved',suspended_at=now(),suspension_reason='Direct change attempt',access_revision=1 where id=$1",[buyer.mid]),/MEMBER_ACCESS_RPC_REQUIRED/);
 await db.exec("select set_config('welmes.member_access_rpc','true',false)");
 await assert.rejects(db.query("update members set access_revision=1 where id=$1",[buyer.mid]),/MEMBER_ACCESS_RPC_REQUIRED/);
 await assert.rejects(access(adminMember,'suspend','approved',0),/ADMIN_PROTECTED/);
 await assert.rejects(access(buyer.mid,'suspend','approved',0,'short'),/REASON_REQUIRED/);
 await as(null,'anon');await assert.rejects(access(buyer.mid,'suspend','approved',0),/permission denied/);
});

test('audit insert failure rolls back suspension and normal approval still queues the original localized payload',async()=>{
 const buyer=await member();await db.exec('reset role');await db.exec(`create function fail_access_audit() returns trigger language plpgsql as $$begin raise exception 'LOCAL_AUDIT_FAILURE';end$$;create trigger fail_access_audit before insert on member_access_events for each row execute function fail_access_audit();`);
 await as(admin);await assert.rejects(access(buyer.mid,'suspend','approved',0),/LOCAL_AUDIT_FAILURE/);
 assert.equal((await db.query('select status,access_revision from members where id=$1',[buyer.mid])).rows[0].status,'approved');assert.equal((await db.query('select access_revision from members where id=$1',[buyer.mid])).rows[0].access_revision,0);
 await db.exec('reset role');await db.exec('drop trigger fail_access_audit on member_access_events;drop function fail_access_audit()');
 const pending=await member();await as(admin);
 const payload=(await db.query("select payload from member_mail_outbox where member_id=$1 and event='approved'",[pending.mid])).rows[0].payload;assert.equal(payload.language,'ko');assert.equal(payload.applicationRevision,1);
});
