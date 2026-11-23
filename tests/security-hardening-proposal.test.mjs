import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const read = file => fs.readFile(new URL(`../${file}`, import.meta.url), 'utf8');

async function fixture() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
    create function is_admin() returns boolean language sql as $$select true$$;
    create function gen_random_bytes(n integer) returns bytea language sql volatile as $$select decode(substr(md5(random()::text),1,n*2),'hex')$$;
    create table members(id uuid,auth_id uuid,status text,company_name text);
    insert into members values('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','approved','Buyer');
    create table products(id bigint primary key,name text,name_en text,name_i18n jsonb,jan text,brand text,category text,image text,original_price numeric,wholesale_price numeric,discount numeric,description text,tags text[],rating numeric,reviews integer,stock integer,status text,set_options jsonb);
    insert into products values(7,'Product','Product','{}','JAN','Brand','Other','',200,100,0,'','{}',0,0,100,'active','[{"id":"SET-A","unitsPerSet":2,"wholesalePrice":100,"sourcePrice":50}]');
    create table fx_rates(currency text,rate_jpy numeric,fetched_at timestamptz);
    create table orders(id text primary key,member_id uuid,member_name text,subtotal numeric,vat numeric,total numeric,status text,date date,po_number text,notes text,shipping_address jsonb,payment_method text,payment_status text,payment_provider text,idempotency_key text,payment_due_at timestamptz,tax_rate numeric,tax_mode text,tax_note_key text,shipping_fee integer,incoterms text,ship_to_country text,charge_currency text,charge_amount numeric,fx_rate numeric,dispute_status text,tracking_carrier text,tracking_number text,tracking_shipped_at timestamptz);
    create table order_items(order_id text,product_snapshot jsonb,quantity integer,set_option jsonb);
    create table admin_order_events(order_id text,actor_id uuid,previous_status text,next_status text,tracking_carrier text,tracking_number text);
    create function _price_order(jsonb,jsonb) returns jsonb language sql as $$select '{"subtotal":100,"tax":0,"total":100,"tax_rate":0,"tax_mode":"export_exempt","tax_note_key":"export","shipping_fee":0,"incoterms":"DAP","ship_to":"KR","lines":[{"product_id":7,"set_option_id":"SET-A","quantity":1,"units":2,"unit_price":100}]}'::jsonb$$;
    create function cancel_unpaid_order(text,text) returns void language sql as $$select$$;
  `);
  await db.exec(await read('supabase/migrations/20261020_smily_order_snapshot.sql'));
  const adminSql = await read('supabase/migrations/20261011_admin_console.sql');
  await db.exec(adminSql.match(/create or replace function public\.admin_update_order\([\s\S]*?end \$\$;/)[0]);
  return db;
}

const place = db => db.query(`select place_order('[{"product_id":7,"quantity":1,"set_option_id":"SET-A"}]','{"recipient":"Buyer","addressLine1":"Test","countryCode":"KR"}') as placed`);

test('proposed snapshot guard strips supplier cost from existing and future order items while preserving selling price', async () => {
  const db = await fixture();
  try {
    await place(db);
    assert.equal((await db.query('select set_option from order_items')).rows[0].set_option.sourcePrice, 50, 'reproduce the current snapshot exposure');
    await db.exec(await read('docs/audit/proposals/security-hardening.sql'));
    await place(db);
    const rows = (await db.query('select set_option from order_items')).rows;
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.equal('sourcePrice' in row.set_option, false);
      assert.equal(row.set_option.wholesalePrice, 100);
      assert.equal(row.set_option.unitsPerSet, 2);
    }
    assert.deepEqual((await db.query('select charge_amount from orders')).rows.map(row => row.charge_amount), ['100', '100']);
    assert.equal((await db.query('select stock from products where id=7')).rows[0].stock, 96);
  } finally { await db.close(); }
});

test('proposed dispute guard blocks actual admin shipping RPC and direct status writes for open or lost disputes', async () => {
  const db = await fixture();
  try {
    await db.exec(`insert into orders(id,status,payment_status,dispute_status) values('BASELINE','processing','paid','open')`);
    await db.query("select admin_update_order('BASELINE','shipped','processing','EMS','TRACK')");
    assert.equal((await db.query("select status from orders where id='BASELINE'")).rows[0].status, 'shipped', 'reproduce missing current dispute gate');
    await db.exec(await read('docs/audit/proposals/security-hardening.sql'));
    for (const dispute of ['open', 'lost']) {
      await db.query("insert into orders(id,status,payment_status,dispute_status) values($1,'processing','paid',$1)", [dispute]);
      await assert.rejects(db.query('select admin_update_order($1,$2,$3,$4,$5)', [dispute, 'shipped', 'processing', 'EMS', 'TRACK']), /DISPUTE_REQUIRES_REVIEW/);
      await assert.rejects(db.query("update orders set status='shipped' where id=$1", [dispute]), /DISPUTE_REQUIRES_REVIEW/);
      assert.equal((await db.query('select status from orders where id=$1', [dispute])).rows[0].status, 'processing');
    }
    for (const dispute of ['won', 'resolved', null]) {
      const id = dispute ?? 'NONE';
      await db.query("insert into orders(id,status,payment_status,dispute_status) values($1,'processing','paid',$2)", [id, dispute]);
      await db.query('select admin_update_order($1,$2,$3,$4,$5)', [id, 'shipped', 'processing', 'EMS', 'TRACK']);
      assert.equal((await db.query('select status from orders where id=$1', [id])).rows[0].status, 'shipped');
    }
  } finally { await db.close(); }
});
