import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('admin predicate becomes a one-time filter without changing read/write access or caching across identities',async()=>{
 const db=new PGlite();
 try {
 await db.exec(`create table members(auth_id text,is_admin boolean);insert into members values('admin',true),('buyer',false);
 create function is_admin() returns boolean language sql security definer set search_path=public as $$select exists(select 1 from members where auth_id=current_setting('app.viewer',true) and is_admin=true)$$;
 create table products(id integer primary key);insert into products select generate_series(1,1000);
 create view products_admin as select * from products where is_admin() with local check option;`);
 await db.query("select set_config('app.viewer','admin',false)");
 const before=JSON.stringify((await db.query('explain (format json) select id from products_admin order by id limit 1000')).rows);
 assert.match(before,/"Filter":"is_admin\(\)"/);
 await db.exec(await readFile('supabase/migrations/20261029_admin_authorization_statement_cache.sql','utf8'));
 const after=JSON.stringify((await db.query('explain (format json) select id from products_admin order by id limit 1000')).rows);
 assert.match(after,/One-Time Filter/);
 await db.exec('insert into products_admin values(1001)');
 for(const [viewer,total] of [['admin',1001],['buyer',0],['',0],['admin',1001]]){
  await db.query("select set_config('app.viewer',$1,false)",[viewer]);
  assert.equal((await db.query('select count(*)::int n from products_admin')).rows[0].n,total);
 }
 await db.query("select set_config('app.viewer','buyer',false)");
 await assert.rejects(db.exec('insert into products_admin values(1002)'),/check option/);
 }finally{await db.close();}
});
