import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  adminSection,
  consoleCsv,
  growthPercent,
} from "../src/lib/adminConsole.ts";
test("console URLs and CSV exports are validated and comparisons never invent a baseline", () => {
  assert.equal(adminSection("members"), "members");
  assert.equal(adminSection("bogus"), "dashboard");
  assert.equal(growthPercent(100, 0), null);
  assert.equal(growthPercent(150, 100), 50);
  assert.match(
    consoleCsv(["Name"], [["=SUM(A1)"], ["+cmd"], ['hello,"world"']]),
    /"'=SUM/,
  );
  assert.match(consoleCsv([], [[null]]), /""/);
});
test("console aggregates paid JPY records only, separates submitted buyers and pages beyond 1000 rows", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;create function is_admin() returns boolean language sql as $$select coalesce(current_setting('test.admin',true),'false')='true'$$;
 create table products(id bigint,name text,status text,name_en_status text,seo_slug text,name_en text,stock int default 4);create function contains_japanese(text) returns boolean language sql as $$select false$$;create function growth_product_blockers(products) returns text[] language sql as $$select '{}'::text[]$$;
 create table members(id uuid primary key,auth_id uuid,email text,company_name text,business_number text,representative text,business_country text,status text,is_admin boolean default false,application_state text,created_at timestamptz default now());
 create table orders(id text primary key,member_id uuid,member_name text,status text,payment_status text,payment_method text,paid_at timestamptz,date date,total int,payment_due_at timestamptz,created_at timestamptz default now(),po_number text,tracking_number text,tracking_carrier text,tracking_shipped_at timestamptz,payment_error text);create table order_items(order_id text,product_snapshot jsonb,quantity int,set_option jsonb);
 create table support_rooms(status text,unread_admin int);create table member_mail_outbox(status text);create table sd_product_changes(acknowledged boolean);
 insert into members(id,company_name,status,application_state) select ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'Buyer '||i,'pending',case when i=1 then 'submitted' else 'draft' end from generate_series(1,1100) i;
 insert into orders(id,member_id,member_name,status,payment_status,paid_at,date,total) values('paid-1','00000000-0000-0000-0000-000000000001','Buyer 1','processing','paid',now(),current_date-90,100),('paid-2','00000000-0000-0000-0000-000000000002','Buyer 2','completed','paid',now(),current_date,200),('previous','00000000-0000-0000-0000-000000000001','Buyer 1','completed','paid',now()-interval '40 days',current_date,50),('refunded',null,'Buyer','completed','refunded',now(),current_date,9999),('cancelled',null,'Buyer','cancelled','paid',now(),current_date,9999),('unpaid',null,'Buyer','pending','unpaid',null,current_date,9999);
 insert into orders(id,member_name,status,payment_status,total,date) select 'filler-'||i,'Buyer','pending','unpaid',100,current_date from generate_series(1,1100)i;
 insert into support_rooms values('open',2),('closed',10);insert into sd_product_changes values(false),(true);insert into member_mail_outbox values('failed');insert into products(id,name,status,name_en_status,seo_slug,name_en) values(1,'Product','active','pending',null,'Product');
 `);
    const checkout = readFileSync(
      new URL(
        "../supabase/migrations/20260926_secure_checkout.sql",
        import.meta.url,
      ),
      "utf8",
    );
    const start = checkout.indexOf(
      "create or replace function public.cancel_unpaid_order(",
    );
    await db.exec(checkout.slice(start, checkout.indexOf("$$;", start) + 3));
    await db.exec(
      readFileSync(
        new URL(
          "../supabase/migrations/20261011_admin_console.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    await assert.rejects(
      db.query("select admin_console_snapshot(30)"),
      /ADMIN_REQUIRED/,
    );
    await assert.rejects(
      db.query("select admin_console_page('members')"),
      /ADMIN_REQUIRED/,
    );
    await db.exec("set test.admin='true'");
    let result = (await db.query("select admin_console_snapshot(30) as data"))
      .rows[0].data;
    assert.equal(result.paid_total, 300);
    assert.equal(result.previous_paid_total, 50);
    assert.equal(result.average_order, 150);
    assert.equal(result.buyers, 2);
    assert.equal(result.queues.reviews, 1);
    assert.equal(result.queues.drafts, 1099);
    assert.equal(result.queues.shipping, 1);
    assert.equal(result.queues.support, 1);
    assert.equal(result.daily.length, 30);
    assert.equal(
      result.daily.reduce((n, d) => n + d.total, 0),
      300,
    );
    result = (
      await db.query(
        "select admin_console_page('members',1000,25,'all','') as data",
      )
    ).rows[0].data;
    assert.equal(result.total, 1100);
    assert.equal(result.items.length, 25);
    result = (
      await db.query(
        "select admin_console_page('orders',0,25,'shipping','') as data",
      )
    ).rows[0].data;
    assert.equal(result.total, 1);
    assert.equal(result.items[0].id, "paid-1");
    await assert.rejects(
      db.query("select admin_console_snapshot(31)"),
      /INVALID_PERIOD/,
    );
    await assert.rejects(
      db.query("select admin_console_page('members',0,25,'bogus')"),
      /INVALID_FILTER/,
    );
    await assert.rejects(
      db.query(
        "select admin_update_order('paid-1','shipped','pending','EMS','TRACK-1')",
      ),
      /ORDER_CHANGED_RELOAD/,
    );
    await assert.rejects(
      db.query("select admin_update_order('unpaid','processing','pending')"),
      /PAYMENT_REQUIRED/,
    );
    await assert.rejects(
      db.query("select admin_update_order('paid-1','cancelled','processing')"),
      /PAID_ORDER_REQUIRES_REFUND_REVIEW/,
    );
    await assert.rejects(
      db.query(
        "select admin_update_order('paid-1','shipped','processing','EMS','')",
      ),
      /TRACKING_REQUIRED/,
    );
    await db.query(
      "select admin_update_order('paid-1','shipped','processing','EMS','TRACK-1')",
    );
    assert.equal(
      (await db.query("select tracking_number from orders where id='paid-1'"))
        .rows[0].tracking_number,
      "TRACK-1",
    );
    await db.exec(
      `insert into order_items values('unpaid','{"id":1}',2,'{"unitsPerSet":3}')`,
    );
    await db.query("select admin_update_order('unpaid','cancelled','pending')");
    assert.equal(
      (await db.query("select stock from products where id=1")).rows[0].stock,
      10,
    );
    await assert.rejects(
      db.query("select admin_update_order('unpaid','cancelled','cancelled')"),
      /INVALID_ORDER_TRANSITION/,
    );
    assert.equal(
      (await db.query("select count(*)::int as n from admin_order_events"))
        .rows[0].n,
      2,
    );
  } finally {
    await db.close();
  }
});
