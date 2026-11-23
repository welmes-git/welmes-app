import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('legacy unread and message identities are scoped, and only admins send immutable notices',async()=>{
 const db=new PGlite();
 const a='00000000-0000-0000-0000-000000000001',b='00000000-0000-0000-0000-000000000002',admin='00000000-0000-0000-0000-000000000003';
 const room='00000000-0000-0000-0000-000000000004';
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;
  create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;
  create table members(id uuid,auth_id uuid,is_admin boolean);
  create function is_admin() returns boolean language sql security definer set search_path=public as $$select exists(select 1 from members where auth_id=auth.uid() and is_admin)$$;
  create table support_rooms(id uuid,member_id uuid,unread_admin integer);
  create table support_messages(room_id uuid,sender_id uuid,role text,content text);
  create table notifications(id integer primary key,member_id uuid,type text,read boolean default false);
  alter table notifications enable row level security;
  create policy notifications_select on notifications for select using(true);
  create policy notifications_update on notifications for update using(member_id=auth.uid());
  grant usage on schema public,auth to anon,authenticated;
  grant select on members,support_rooms to authenticated;
  grant insert,update on support_messages to authenticated;
  grant all on notifications to authenticated;`);
  await db.query('insert into members values($1,$1,false),($2,$2,false),($3,$3,true)',[a,b,admin]);
  await db.query('insert into support_rooms values($1,$2,0)',[room,a]);
  await db.exec(await fs.readFile(new URL('../supabase/migrations/20261106_legacy_communication_permissions.sql',import.meta.url),'utf8'));
  const as=async uid=>{await db.exec('reset role');await db.query("select set_config('request.jwt.sub',$1,false)",[uid??'']);await db.exec(`set role ${uid?'authenticated':'anon'}`);};
  await as(null);await assert.rejects(db.query('select increment_room_unread($1)',[room]),/permission denied/);
  await as(b);await assert.rejects(db.query('select increment_room_unread($1)',[room]),/ROOM_ACCESS_DENIED/);
  await as(a);await db.query('select increment_room_unread($1)',[room]);
  await assert.rejects(db.query("insert into support_messages values($1,$2,'admin','fake')",[room,a]),/INVALID_MESSAGE_ROLE/);
  await assert.rejects(db.query("insert into support_messages values($1,$2,'member','fake')",[room,b]),/INVALID_MESSAGE_SENDER/);
  await db.query("insert into support_messages values($1,$2,'member','real')",[room,a]);
  await assert.rejects(db.query("insert into notifications values(1,$1,'member_approved',false)",[b]),/row-level security policy/);
  await as(admin);await db.query("insert into notifications values(1,$1,'member_approved',false)",[a]);
  await db.query("insert into support_messages values($1,$2,'admin','real admin')",[room,admin]);
  await as(a);await db.query('update notifications set read=true where id=1');
  await assert.rejects(db.query("update notifications set type='order_shipped' where id=1"),/permission denied/);
  assert.equal((await db.query('select read from notifications where id=1')).rows[0].read,true);
 }finally{await db.close();}
});
