import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('information requests handle drafts, queue once, reject unauthorized and approved members', async () => {
  const pg = new PGlite();
  try {
    await pg.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.sub',true),'')::uuid $$;
      create function auth.role() returns text language sql as $$ select nullif(current_setting('request.jwt.role',true),'') $$;
      create table auth.users(id uuid primary key,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}'::jsonb);
      create table public.members(id uuid primary key default gen_random_uuid(),auth_id uuid unique references auth.users,email text unique not null,company_name text default '',business_number text default '',representative text default '',phone text default '',address text default '',status text default 'pending',is_admin boolean default false,certificate_url text);
      create function public.is_admin() returns boolean language sql security definer set search_path=public as $$ select exists(select 1 from members where auth_id=auth.uid() and is_admin) $$;
      create table storage.objects(bucket_id text,name text);
      create table storage.buckets(id text,file_size_limit bigint,allowed_mime_types text[]);
      insert into auth.users(id,email_confirmed_at) values ('00000000-0000-0000-0000-000000000001',now()),('00000000-0000-0000-0000-000000000002',now());
      insert into members(id,auth_id,email,is_admin) values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','buyer@example.test',false),('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002','admin@example.test',true);
    `);
    for (const file of ['20261006_member_application.sql','202610269999_member_information_requests.sql','20261027_member_information_request_language.sql']) await pg.exec(await fs.readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
    const request = (id='10000000-0000-0000-0000-000000000001',reason='Please correct your country and attach a document.') => pg.query('select public.request_member_changes($1,$2)',[id,reason]);
    await assert.rejects(request(),/ADMIN_REQUIRED/);
    await pg.query("select set_config('request.jwt.sub','00000000-0000-0000-0000-000000000002',false)");
    await assert.rejects(request(undefined,''),/REASON_REQUIRED/);
    await assert.rejects(request('10000000-0000-0000-0000-000000000002'),/APPLICATION_NOT_REVIEWABLE/);
    await pg.exec("update auth.users set raw_user_meta_data='{\"language\":\"zh-TW\"}' where id='00000000-0000-0000-0000-000000000001'");
    assert.equal((await pg.query("select public.admin_member_mail_language('10000000-0000-0000-0000-000000000001') as lang")).rows[0].lang,'zh-TW');
    const queue=(lang='ja',items=['country','number'])=>pg.query('select public.queue_member_information_request($1,$2,$3,$4,$5)',['10000000-0000-0000-0000-000000000001','登録国をご確認ください。',lang,items,'']);
    await assert.rejects(queue('unknown'),/INVALID_LANGUAGE/);
    await assert.rejects(queue('ja',['invalid']),/INVALID_REQUEST_ITEMS/);
    await queue();
    const member=(await pg.query("select application_state,status,review_reason from members where email='buyer@example.test'")).rows[0];
    assert.equal(member.application_state,'changes_requested'); assert.equal(member.status,'pending');
    let mails=(await pg.query('select event,payload from member_mail_outbox')).rows;
    assert.equal(mails.length,1);assert.equal(mails[0].event,'changes_requested');assert.equal(mails[0].payload.reason,member.review_reason);assert.equal(mails[0].payload.language,'ja');assert.deepEqual(mails[0].payload.requestItems,['country','number']);
    await assert.rejects(request(),/REQUEST_RECENTLY_QUEUED/);
    await pg.exec("update member_mail_outbox set status='sent',created_at=now()-interval '6 minutes'");
    await request(undefined,'Please correct your business number.');
    assert.equal((await pg.query('select count(*)::int as n from member_mail_outbox')).rows[0].n,2);
    await pg.exec("update members set application_state='submitted' where email='buyer@example.test'; update members set status='approved' where email='buyer@example.test'");
    await assert.rejects(request(),/APPLICATION_NOT_REVIEWABLE/);
  } finally { await pg.close(); }
});
