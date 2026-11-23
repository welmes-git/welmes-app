import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {PGlite} from '@electric-sql/pglite';
import {accountAccess,legacyWishlist} from '../src/lib/memberAccount.ts';
test('membership gates and legacy imports are explicit and exclude previously owned caches',()=>{
 assert.equal(accountAccess({status:'approved'}),'contact');
 assert.equal(accountAccess({status:'pending',applicationState:'submitted'}),'review');
 assert.equal(accountAccess({status:'pending',applicationState:'changes_requested'}),'application');
 assert.deepEqual(legacyWishlist(JSON.stringify({state:{wishlist:[1,1,-1,'2',3]}})),[1,3]);
 assert.deepEqual(legacyWishlist(JSON.stringify({state:{wishlist:[1],wishlistOwner:'someone'}})),[]);
});
test('account RPCs enforce ownership, import once and protect approved identity',async()=>{
 const db=new PGlite();const me='00000000-0000-0000-0000-000000000001',other='00000000-0000-0000-0000-000000000002';
 try{
 await db.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.role() returns text language sql as $$select current_user::text$$;
 create table public.members(id uuid primary key,auth_id uuid unique,status text,is_admin boolean default false,company_name text,business_number text,representative text,certificate_url text,business_country text,phone text,address text);
 create function public.is_admin() returns boolean language sql security definer set search_path=public as $$select coalesce((select is_admin from members where auth_id=auth.uid()),false)$$;
 create table public.orders(id text primary key);
 create table public.products(id bigint primary key);create view public.products_public as select * from products;
 insert into members(id,auth_id,status,company_name) values('${me}','${me}','approved','Original'),('${other}','${other}','pending','Other');
 insert into products values(1),(2);grant usage on schema public,auth to authenticated;grant select,update on members to authenticated;
 `);
 await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261008_member_account.sql',import.meta.url),'utf8'));
 await db.exec(`set role authenticated;set request.jwt.claim.sub='${me}'`);
 await db.query('select merge_my_wishlist(array[1]::bigint[])');await db.query('select merge_my_wishlist(array[2]::bigint[])');
 assert.deepEqual((await db.query('select product_id from member_wishlist')).rows.map(x=>x.product_id),[1]);
 await db.query('select set_my_wishlist(2,true)');assert.equal((await db.query('select * from member_wishlist')).rows.length,2);
 const saved=await db.query("select (update_my_contact('+817023010090',' Tokyo ')).*");assert.equal(saved.rows[0].address,'Tokyo');
 await assert.rejects(db.query("update members set company_name='Changed' where id=$1",[me]),/APPROVED_IDENTITY_LOCKED/);
 await db.exec(`set request.jwt.claim.sub='${other}'`);assert.equal((await db.query('select * from member_wishlist')).rows.length,0);
 await assert.rejects(db.query("select update_my_contact('+817023010090','Other')"),/MEMBER_CONTACT_LOCKED/);
 await db.exec(`set request.jwt.claim.sub=''`);await assert.rejects(db.query('select set_my_wishlist(1,true)'),/AUTH_REQUIRED/);
 }finally{await db.close();}
});
