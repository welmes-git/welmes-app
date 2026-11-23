import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
test('cart/review foundation installs idempotently and enforces owner, approval, bounds and author identity',async()=>{
 const db=new PGlite();
 const a='00000000-0000-0000-0000-000000000001',b='00000000-0000-0000-0000-000000000002',pending='00000000-0000-0000-0000-000000000003';
 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;grant usage on schema public,auth to anon,authenticated;create table members(id uuid primary key,auth_id uuid,status text,is_admin boolean,company_name text);alter table members enable row level security;create policy own_member on members for select using(auth_id=auth.uid());grant select on members to authenticated;create table products(id bigint primary key);insert into products values(1);`);
  for(const [id,status,name] of [[a,'approved','Company A'],[b,'approved','Company B'],[pending,'pending','Pending']])await db.query('insert into members values($1,$1,$2,false,$3)',[id,status,name]);
  const sql=await fs.readFile(new URL('../supabase/bootstrap/commerce-relations.sql',import.meta.url),'utf8');
  await db.exec(sql);await db.exec(await fs.readFile(new URL('../supabase/migrations/20261111_commerce_relations.sql',import.meta.url),'utf8'));
  const as=async(id,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.sub',$1,false)",[id]);await db.exec(`set role ${role}`);};
  const cart=async(id,qty=1)=>db.query(`insert into cart_items(member_id,product_id,product_snapshot,quantity) values($1,1,'{"id":1}', $2)`,[id,qty]);
  await as(a);await cart(a);
  await assert.rejects(()=>cart(b),/row-level security/);
  for(const qty of [0,-1,10001])await assert.rejects(()=>db.query('update cart_items set quantity=$1 where member_id=$2',[qty,a]),/check constraint/);
  await as(b);assert.equal((await db.query('select * from cart_items')).rows.length,0);
  await as(pending);await assert.rejects(()=>cart(pending),/row-level security/);
  await as(a);await db.query(`insert into reviews(product_id,member_id,member_name,rating,content) values(1,$1,'FORGED',5,'Useful review')`,[a]);
  assert.equal((await db.query('select member_name from reviews')).rows[0].member_name,'Company A');
  await assert.rejects(()=>db.query(`insert into reviews(product_id,member_id,member_name,rating,content) values(1,$1,'forged',5,'Another')`,[b]),/MEMBER_NOT_APPROVED/);
  await assert.rejects(()=>db.query(`insert into reviews(product_id,member_id,member_name,rating,content) values(1,$1,'x',5,'Duplicate')`,[a]),/unique constraint/);
  await as(b);await assert.rejects(()=>db.query(`insert into reviews(product_id,member_id,member_name,rating,content) values(1,$1,'x',6,'Invalid')`,[b]),/check constraint/);
  await as('', 'anon');await assert.rejects(()=>db.query('select * from cart_items'),/permission denied/);await assert.rejects(()=>db.query('select * from reviews'),/permission denied/);
 }finally{await db.close();}
});
