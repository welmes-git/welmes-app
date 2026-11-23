import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
export const admin='00000000-0000-0000-0000-000000000001';export const buyer='00000000-0000-0000-0000-000000000002';
const sql=await fs.readFile(new URL('../../supabase/migrations/20261113_operations_health.sql',import.meta.url),'utf8');
export async function createOperationsHealthFixture(){
 const pg=new PGlite();await pg.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table members(id uuid primary key,is_admin boolean);insert into members values('${admin}',true),('${buyer}',false);
 create function is_admin() returns boolean language sql security definer set search_path=public,pg_temp as $$select coalesce((select is_admin from members where id=auth.uid()),false)$$;
 grant usage on schema public,auth to anon,authenticated;
 create table member_mail_outbox(status text,created_at timestamptz,available_at timestamptz,locked_at timestamptz,attempts int,first_attempt_at timestamptz,payload jsonb);
 create table buyer_support_mail(status text,created_at timestamptz,available_at timestamptz,locked_at timestamptz,attempts int,payload jsonb);
 create table paypal_webhook_events(event_id text primary key,outcome text,received_at timestamptz,payload jsonb);
 create table orders(status text,payment_status text,payment_method text,payment_review_required boolean,payment_capture_inflight boolean,payment_capture_started_at timestamptz,payment_due_at timestamptz,dispute_status text,created_at timestamptz,customer_email text,charge_amount numeric);
 create table paypal_disputes(status text,provider_updated_at timestamptz);
 create table fx_rates(currency text,fetched_at timestamptz,rate_jpy numeric);
 create table commercial_rfqs(status text,created_at timestamptz,buyer_snapshot jsonb);
 create table commercial_quotations(status text,expires_at timestamptz,total numeric);
 create table purchase_orders(status text,created_at timestamptz,sent_at timestamptz);
 `);await pg.exec(sql);
 const as=async(uid,role='authenticated')=>{await pg.exec('reset role');await pg.query("select set_config('test.uid',$1,false)",[uid??'']);await pg.exec('set role '+role);};
 const health=async()=>(await pg.query('select admin_operations_health() as data')).rows[0].data;
 return {pg,as,health};
}
