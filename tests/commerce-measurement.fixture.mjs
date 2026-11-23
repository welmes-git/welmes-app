import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const source=()=>fs.readFile(new URL('../supabase/migrations/20261117_commerce_measurement.sql',import.meta.url),'utf8');
export const admin='00000000-0000-0000-0000-000000000001',buyer='00000000-0000-0000-0000-000000000002',buyer2='00000000-0000-0000-0000-000000000003';
export async function createCommerceMeasurementFixture(){
 const pg=new PGlite();await pg.exec(`set timezone='UTC';create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table members(id uuid primary key,auth_id uuid,is_admin boolean,status text,created_at timestamptz,submitted_at timestamptz);
 insert into members values('${admin}','${admin}',true,'approved','2026-10-18',null),('${buyer}','${buyer}',false,'approved','2026-10-14','2026-10-15'),('${buyer2}','${buyer2}',false,'suspended','2026-10-20','2026-10-20');
 create function is_admin() returns boolean language sql security definer set search_path=public as $$select exists(select 1 from members where auth_id=auth.uid() and is_admin)$$;
 create table orders(id text primary key,member_id uuid,status text,payment_status text,payment_provider text default 'bank',created_at timestamptz,paid_at timestamptz,paid_amount numeric,paid_currency text,charge_amount numeric,charge_currency text,refunded_amount numeric default 0,refund_currency text,payment_review_required boolean default false,dispute_status text,ship_to_country text,shipping_address jsonb default '{}',rfq_quotation_id uuid);
 create table commercial_rfqs(id uuid primary key,member_id uuid,status text,created_at timestamptz);
 create table commercial_quotations(id uuid primary key,rfq_id uuid,status text,issued_at timestamptz,accepted_at timestamptz);
 create table paypal_refunds(refund_id text primary key,order_id text,status text,amount numeric,currency text,provider_updated_at timestamptz,created_at timestamptz);
 create table traffic_events(id uuid primary key,session_id uuid,event text,occurred_at timestamptz);
 `);await pg.exec(await source());
 const as=async who=>{await pg.exec('reset role');await pg.query("select set_config('test.uid',$1,false)",[who??'']);await pg.exec('set role '+(who?'authenticated':'anon'));};
 const measure=async(days=7,until='2026-10-21T00:00:00Z')=>(await pg.query('select admin_commerce_measurement($1,$2) as data',[days,until])).rows[0].data;
 return {pg,as,measure};
}
