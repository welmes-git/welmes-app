import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
export const ids={admin:'10000000-0000-4000-8000-000000000001',buyer:'10000000-0000-4000-8000-000000000002',other:'10000000-0000-4000-8000-000000000003',pending:'10000000-0000-4000-8000-000000000004',supplier:'20000000-0000-4000-8000-000000000001',supplierB:'20000000-0000-4000-8000-000000000002',paused:'20000000-0000-4000-8000-000000000003',rfq:'30000000-0000-4000-8000-000000000001',quote:'30000000-0000-4000-8000-000000000002'};
export async function createSupplyFixture(){
 const pg=new PGlite();await pg.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table members(id uuid primary key,auth_id uuid,status text,is_admin boolean,company_name text);
 insert into members values('${ids.admin}','${ids.admin}','approved',true,'Staff'),('${ids.buyer}','${ids.buyer}','approved',false,'Buyer'),('${ids.other}','${ids.other}','approved',false,'Other'),('${ids.pending}','${ids.pending}','pending',false,'Pending');
 create function is_admin() returns boolean language sql stable security definer as $$select exists(select 1 from members where auth_id=auth.uid() and is_admin)$$;
 create table suppliers(id uuid primary key,name text,status text,is_internal boolean);insert into suppliers values('${ids.supplier}','Source A','active',false),('${ids.supplierB}','Source B','active',false),('${ids.paused}','Paused','paused',false);
 create table products(id bigint primary key,name text,status text,set_options jsonb,stock integer);insert into products values(1,'Evidence fixture','active','[{"id":"S","unitsPerSet":10,"description":"10 pieces"}]',50),(2,'Unknown fixture','active','[]',50);
 create table product_supply(product_id bigint,supplier_id uuid,cost_price numeric);insert into product_supply values(1,'${ids.supplier}',50);
 create table commercial_rfqs(id uuid primary key,member_id uuid);insert into commercial_rfqs values('${ids.rfq}','${ids.buyer}');
 create table commercial_quotations(id uuid primary key,rfq_id uuid,status text,revision integer,lines jsonb);insert into commercial_quotations values('${ids.quote}','${ids.rfq}','draft',1,'[{"product_id":1,"set_option_id":"S","quantity":6,"units_per_set":10,"unit_price":1000,"product_snapshot":{"id":1,"name":"Fixture"}}]');
 create table orders(id text primary key,rfq_acceptance jsonb);
 grant usage on schema public,auth to anon,authenticated;
 `);
 await pg.exec(await fs.readFile(new URL('../../supabase/migrations/20261115_supply_evidence.sql',import.meta.url),'utf8'));
 const actor=async(id,role='authenticated')=>{await pg.exec('reset role');await pg.query("select set_config('test.uid',$1,false)",[id??'']);await pg.exec('set role '+role);};
 const rpc=async(id,body)=>{await actor(id);return(await pg.query('select supply_evidence_api($1) as data',[JSON.stringify(body)])).rows[0].data;};
 const check=async(id,quantity,evidence,offer=null,apply=true,product=1,option='S')=>{await actor(id);return(await pg.query('select check_supply_condition($1,$2,$3,$4,$5,$6) as data',[product,option,quantity,evidence,offer,apply])).rows[0].data;};
 const times={checked_at:new Date(Date.now()-60000).toISOString(),valid_until:new Date(Date.now()+3600000).toISOString(),evidence_reference:'Synthetic fixture evidence; no actual supply assertion'};
 const save=(action,extra={})=>({action,product_id:1,set_option_id:'S',source_key:'test-warehouse',expected_revision:0,status:'confirmed',key:crypto.randomUUID(),...times,...extra});
 return {pg,actor,rpc,check,save};
}
