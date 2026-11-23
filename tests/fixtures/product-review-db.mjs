import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
export const reviewActors={admin:'00000000-0000-0000-0000-000000000001',buyer:'00000000-0000-0000-0000-000000000002',other:'00000000-0000-0000-0000-000000000003',pending:'00000000-0000-0000-0000-000000000004'};
export const reviewTerms={currency:'JPY',payment_method:'bank_transfer',import_duties_responsibility:'Fixture importer review',insurance_terms:'Fixture insurance review',freight_amount:10,tax_amount:0,incoterm:'FCA',incoterm_version:'2020',named_place:'Fixture warehouse',exporter:'Fixture exporter',importer:'Fixture importer',payment_terms:'Fixture bank terms',lead_time:'Fixture supply evidence',checks:Object.fromEntries(['supply','freight','regulatory','tax','payment'].map(k=>[k,{confirmed:true,evidence:'Synthetic reference '+k}]))};
export const reviewShipping={countryCode:'KR',country:'South Korea',recipient:'Fixture buyer',phone:'+82000000000',addressLine1:'1 Test Road',city:'Seoul',zipCode:'12345'};
export async function productReviewFixture(){
 const db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;grant usage on schema public,auth to authenticated,anon;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table members(id uuid primary key,auth_id uuid,status text,is_admin boolean,company_name text,email text);
 create function is_admin() returns boolean language sql security definer as $$select exists(select 1 from members where auth_id=auth.uid() and is_admin)$$;
 create table products(id bigint primary key,name text,brand text,category text,jan text,description text,image text,images text[],status text,set_options jsonb,stock integer,name_en text,name_i18n jsonb not null default '{}',name_en_status text not null default 'pending',description_i18n jsonb not null default '{}',description_i18n_status text not null default 'pending');
 insert into products(id,name,brand,category,jan,description,image,images,status,set_options,stock) values(1,'Review fixture','Example','Skincare','4901301413246','Fixture facts','test.jpg','{}','active','[]',100);
 create table orders(id text primary key,member_id uuid,member_name text,subtotal integer,vat integer,total integer,status text,date date,notes text,shipping_address jsonb,payment_method text,payment_status text,payment_provider text,charge_currency text,charge_amount numeric,fx_rate numeric,shipping_fee integer,incoterms text,ship_to_country text,tracking_carrier text);
 create table order_items(id bigint generated always as identity,order_id text,product_snapshot jsonb,quantity integer,set_option jsonb);
 `);
 for(const [name,id] of Object.entries(reviewActors))await db.query('insert into members values($1,$1,$2,$3,$4,$5)',[id,name==='pending'?'pending':'approved',name==='admin','Synthetic '+name,name+'@example.test']);
 for(const name of ['20261107_commercial_rfq.sql','20261118_product_review.sql'])await db.exec(await fs.readFile(new URL('../../supabase/migrations/'+name,import.meta.url),'utf8'));
 const as=async(actor,role='postgres')=>{await db.exec('reset role');await db.query("select set_config('test.uid',$1,false)",[reviewActors[actor]??actor??'']);if(role!=='postgres')await db.exec('set role '+role);};
 const call=async(actor,body)=>{await as(actor);return(await db.query('select product_review_api($1) as result',[JSON.stringify(body)])).rows[0].result;};
 const rfq=async(actor,body)=>{await as(actor);return(await db.query('select commercial_rfq_api($1) as result',[JSON.stringify(body)])).rows[0].result;};
 return {db,as,call,rfq};
}
export const reviewDates=()=>({checked_at:new Date(Date.now()-60000).toISOString(),valid_until:new Date(Date.now()+3600000).toISOString()});
export const clearanceBody=()=>({export_status:'VERIFIED',import_status:'VERIFIED',carriage_status:'VERIFIED',export_evidence:'Synthetic export evidence',import_evidence:'Synthetic import evidence',carriage_evidence:'Synthetic carrier evidence',carrier:'Fixture Carrier'});
