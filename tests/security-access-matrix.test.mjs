import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const read = file => fs.readFile(new URL(`../${file}`, import.meta.url), 'utf8');
const users = {
  pending: '00000000-0000-0000-0000-000000000001',
  buyerA: '00000000-0000-0000-0000-000000000002',
  buyerB: '00000000-0000-0000-0000-000000000003',
  admin: '00000000-0000-0000-0000-000000000004',
  rejected: '00000000-0000-0000-0000-000000000005',
};

// Local database roles exercise the checked-in policies. This does not prove
// that the connected project's policies, grants, Auth or Storage match them.
test('checked-in RLS isolates member/order rows and approved wholesale prices across database roles', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql as $$select nullif(current_setting('request.jwt.role',true),'')$$;
      create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,email_confirmed_at timestamptz);
      create table storage.objects(bucket_id text,name text);
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
    `);
    await db.exec((await read('supabase_schema.sql')).replace(/^ALTER PUBLICATION .*$/gm, ''));
    await db.exec(await read('supabase/migrations/20260707_notifications_and_chat_unread.sql'));
    for (const [name, id] of Object.entries(users)) {
      await db.query("insert into auth.users values($1,$2,'{}',now())", [id, `${name}@example.test`]);
      await db.query('update members set id=$1,status=$2,is_admin=$3 where auth_id=$1', [id, name === 'pending' ? 'pending' : name === 'rejected' ? 'rejected' : 'approved', name === 'admin']);
    }
    await db.exec(await read('supabase/migrations/20261006_member_application.sql'));
    await db.exec(`
      grant usage on schema public,auth,storage to anon,authenticated;
      grant select,insert,update,delete on members,orders,order_items,products to anon,authenticated;
      revoke insert on orders,order_items from anon,authenticated;
      drop policy orders_insert on orders; drop policy order_items_insert on order_items;
      revoke all on products from anon,authenticated;
      insert into products(id,name,original_price,wholesale_price,set_options) values(7,'Fixture',200,100,'[{"id":"S","wholesalePrice":100,"sourcePrice":50}]');
    `);
    await db.exec(await read('supabase/migrations/202610039999_hide_source_price_from_buyers.sql'));
    await db.exec('grant select on product_prices_approved to authenticated');
    for (const who of ['buyerA', 'buyerB']) {
      await db.query("insert into orders(id,member_id,member_name,total) values($1,$2,$1,100)", [who, users[who]]);
      await db.query('insert into order_items(order_id,product_snapshot,quantity) values($1,$2,1)', [who, JSON.stringify({ id: 7 })]);
    }
    const actAs = async who => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.sub',$1,false),set_config('request.jwt.role',$2,false)", [users[who] ?? '', who === 'anon' ? 'anon' : 'authenticated']);
      await db.exec(`set role ${who === 'anon' ? 'anon' : 'authenticated'}`);
    };
    for (const who of ['anon', 'pending', 'rejected', 'buyerA', 'buyerB', 'admin']) {
      await actAs(who);
      const visibleMembers = (await db.query('select auth_id from members')).rows.map(row => row.auth_id);
      assert.deepEqual(visibleMembers.sort(), who === 'admin' ? Object.values(users).sort() : who === 'anon' ? [] : [users[who]]);
      const visibleOrders = (await db.query('select id from orders order by id')).rows.map(row => row.id);
      const expectedOrders = who === 'admin' ? ['buyerA', 'buyerB'] : ['buyerA', 'buyerB'].includes(who) ? [who] : [];
      assert.deepEqual(visibleOrders, expectedOrders);
      assert.deepEqual((await db.query('select order_id from order_items order by order_id')).rows.map(row => row.order_id), expectedOrders);
      await assert.rejects(db.query('select * from products'), /permission denied/);
      if (who === 'anon') await assert.rejects(db.query('select * from product_prices_approved'), /permission denied/);
      else {
        const prices = (await db.query('select * from product_prices_approved')).rows;
        assert.equal(prices.length, ['buyerA', 'buyerB', 'admin'].includes(who) ? 1 : 0);
        if (prices.length) assert.equal('sourcePrice' in prices[0].set_options[0], false);
      }
      if (who !== 'admin') {
        await assert.rejects(db.query("insert into orders(id,member_name,total) values('forged','forged',1)"), /permission denied/);
      }
      if (!['anon', 'admin'].includes(who)) {
        await assert.rejects(db.query("update members set is_admin=true,status='approved' where auth_id=$1", [users[who]]), /FORBIDDEN_MEMBER_STATE/);
        const changed = await db.query("update orders set total=1 where id='buyerB' returning id");
        assert.equal(changed.rows.length, 0, 'buyers cannot change ledger totals, even their own');
      }
    }
  } finally { await db.close(); }
});
