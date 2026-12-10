import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
export const ids={admin:'00000000-0000-0000-0000-000000000001',buyer:'00000000-0000-0000-0000-000000000002',other:'00000000-0000-0000-0000-000000000003'};
const root=new URL('../../',import.meta.url);
export async function fulfilmentDatabase({database}={}){
const db=database??new PGlite({extensions:{pg_trgm,pgcrypto}});const applied=[];const read=path=>fs.readFile(new URL(path,root),'utf8');
const apply=async path=>{try{await db.exec(await read(path));applied.push(path);}catch(e){throw Error(path+': '+e.message+' '+(e.where??''));}};
  await db.exec(`do $$begin
   if not exists(select 1 from pg_roles where rolname='anon') then create role anon;end if;
   if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated;end if;
   if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls;end if;
   end $$;
   create schema auth;create schema storage;create schema extensions;
   create extension pgcrypto;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;
   create function auth.role() returns text language sql stable as $$select nullif(current_setting('request.jwt.role',true),'')$$;
   create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz,banned_until timestamptz);
   create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,owner uuid,metadata jsonb);
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
   create publication supabase_realtime;
   grant usage on schema public,auth,storage to anon,authenticated,service_role;
   -- Explicit local platform grant fixture. Production grants are not inferred.
   alter default privileges in schema public grant select,insert,update,delete on tables to anon,authenticated,service_role;
   alter default privileges in schema public grant usage,select on sequences to anon,authenticated,service_role;`);
  await apply('supabase_schema.sql');
  await apply('supabase/bootstrap/commerce-relations.sql');
  // The historical demo-disable migration intentionally requires a real admin
  // before revocation. Supply only a synthetic fixture in this local database.
  await db.exec(`insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values('00000000-0000-0000-0000-000000000001','install-admin@example.test','{"company_name":"Local install fixture"}',now());
   update members set is_admin=true,status='approved' where email='install-admin@example.test';`);
  const migrations=(await fs.readdir(new URL('supabase/migrations/',root))).filter(name=>name.endsWith('.sql')).sort();
  for(const migration of migrations)await apply('supabase/migrations/'+migration);

await db.query(`insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values($1,'buyer@example.test','{}',now()),($2,'other@example.test','{}',now());`,[ids.buyer,ids.other]);
await db.exec(`update members set application_state='submitted' where not is_admin;update members set status='approved' where not is_admin;insert into products(id,name,name_en,name_en_status,brand,wholesale_price,original_price,stock,status,set_options) values(900002,'Shipment fixture','Shipment fixture','human_approved','Fixture',100,200,100,'active','[{"id":"S","unitsPerSet":2,"wholesalePrice":100}]');`);
const as=async(uid,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.sub',$1,false),set_config('request.jwt.role',$2,false)",[uid??'',role]);await db.exec('set role '+role);};
const api=async(body)=>(await db.query('select order_fulfilment_api($1::jsonb) result',[JSON.stringify(body)])).rows[0].result;
return {db,as,api,applied};
}
export async function seedFulfilment(f, suffix='A', quantity=4) {
 const {db,as}=f;await db.exec('reset role');
 const order='LOCAL-FULFILMENT-'+suffix;
 await db.query(`insert into orders(id,member_id,member_name,total,subtotal,status,payment_status,payment_method,payment_provider,charge_amount,charge_currency,paid_amount,paid_currency,payment_reference,paypal_order_id,created_at) values($1,(select id from members where auth_id=$2),'Synthetic buyer',400,400,'processing','paid','paypal','paypal',400,'JPY',400,'JPY',$3,$4,now()-interval '2 days')`,[order,ids.buyer,'CAP-'+suffix,'PP-'+suffix]);
 const item=(await db.query(`insert into order_items(order_id,product_snapshot,quantity,set_option) values($1,'{"id":900002,"name":"Shipment fixture","nameEn":"Shipment fixture","brand":"Fixture","sourcePrice":999}', $2,'{"id":"S","unitsPerSet":2,"wholesalePrice":100}') returning id`,[order,quantity])).rows[0].id;
 await as(ids.admin);
 const evidence=(await db.query('select supply_evidence_api($1::jsonb) result',[JSON.stringify({action:'save_availability',product_id:900002,set_option_id:'S',source_key:'fixture-'+suffix,expected_revision:0,status:'confirmed',key:crypto.randomUUID(),checked_at:new Date(Date.now()-60000).toISOString(),valid_until:new Date(Date.now()+3600000).toISOString(),evidence_reference:'Synthetic physical observation only',data:{basis:'physical',observed_quantity:8,available_quantity:8,reserved_quantity:0,incoming_quantity:null}})])).rows[0].result.record_id;
 const ship=(qty=1, revision=0)=>({action:'ship',order_id:order,expected_revision:revision,request_key:crypto.randomUUID(),carrier:'Fixture carrier',tracking_number:'SYNTHETIC-'+suffix+'-'+revision,transport_mode:'courier',shipped_at:new Date(Date.now()-30000).toISOString(),checks:Object.fromEntries(['allocation','export_review','packing'].map(k=>[k,{confirmed:true,reference:'Synthetic verified '+k}])),lines:[{order_item_id:item,quantity:qty,supply_evidence_id:evidence,allocation_reference:'Synthetic physical allocation'}]});
 return {order,item,evidence,ship};
}
