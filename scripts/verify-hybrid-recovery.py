"""Start a private socket-only PostgreSQL cluster and verify contention and logical restore."""
import argparse
import concurrent.futures
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
from uuid import uuid4

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--pg-bin", required=True, type=Path)
args = parser.parse_args()
admin = "00000000-0000-0000-0000-000000000001"

with tempfile.TemporaryDirectory(prefix="welmes-pg-", dir="/tmp") as work:
    directory = Path(work)
    env = {"PATH": os.environ["PATH"], "LC_ALL": "C", "PGHOST": work, "PGUSER": "postgres", "PGDATABASE": "postgres"}

    def run(name, *parameters, data=None, check=True):
        result = subprocess.run([str(args.pg_bin / name), *parameters], env=env, text=True,
                                input=data, capture_output=True)
        if check and result.returncode:
            raise RuntimeError(f"{name} failed: {result.stderr[:3000]}")
        return result

    def sql(query, database="postgres", check=True):
        result = run("psql", "-XqAt", "-d", database, "-v", "ON_ERROR_STOP=1", data=query, check=False)
        if check and result.returncode:
            raise RuntimeError(result.stderr[-1600:])
        return result

    def scalar(query, database="postgres"):
        return sql(query, database).stdout.strip()

    def race(query):
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
            return list(executor.map(lambda _: sql(query, check=False), range(2)))

    cluster = str(directory / "db")
    run("initdb", "-D", cluster, "-U", "postgres", "--auth-local=trust", "--auth-host=reject", "--no-locale", "--encoding=UTF8")
    run("pg_ctl", "-D", cluster, "-l", str(directory / "server.log"), "-o", f"-k {work} -c listen_addresses='' -c wal_level=logical", "-w", "start")
    try:
        platform = (root / "tests/helpers/supabase-local-platform.sql").read_text()
        sql(platform)
        sql((root / "supabase_schema.sql").read_text())
        sql((root / "supabase/bootstrap/commerce-relations.sql").read_text())
        sql(f"""insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values('{admin}','staff@example.test','{{"company_name":"Fixture"}}',now());
                update members set is_admin=true,status='approved' where auth_id='{admin}';""")
        migrations = sorted((root / "supabase/migrations").glob("*.sql"))
        for migration in migrations:
            if migration.name == "20261207_catalog_restore_dependencies.sql":
                # An existing custom dump predates the new parse-time dependencies.
                legacy_dump=str(directory / "before-dependency-fix.dump")
                run("pg_dump","--format=custom","--compress=0","-f",legacy_dump,"postgres")
                run("createdb","legacy_restore")
                failed=run("pg_restore","--single-transaction","--exit-on-error","-d","legacy_restore",legacy_dump,check=False)
                assert failed.returncode and "catalog_normalize" in failed.stderr
                toc=run("pg_restore","--list",legacy_dump).stdout.splitlines()
                names=("catalog_normalize","catalog_buyer_normalize","catalog_buyer_names","catalog_buyer_brand","catalog_buyer_taxonomy","catalog_buyer_document","catalog_buyer_exact_names","product_search_text")
                # Move only these public, table-independent definitions. All other TOC entries keep their order.
                functions=[line for line in toc if any(" FUNCTION public "+name+"(" in line for name in names)]
                assert len(functions)==len(names)
                remaining=[line for line in toc if line not in functions]
                before=next(i for i,line in enumerate(remaining) if " TABLE public products " in line)
                toc_path=directory / "legacy-ordered.list"
                toc_path.write_text("\n".join(remaining[:before]+functions+remaining[before:])+"\n")
                run("pg_restore","--single-transaction","--exit-on-error","--use-list",str(toc_path),"-d","legacy_restore",legacy_dump)
                assert scalar("select count(*) from products","legacy_restore")==scalar("select count(*) from products")
            try:
                sql(migration.read_text())
            except RuntimeError as error:
                raise RuntimeError(migration.name) from error
        actor = f"set request.jwt.sub='{admin}';set request.jwt.role='authenticated';set role authenticated;"
        policy = json.dumps({"supply_type":"owned","availability":"physical","order_policy":"immediate","available_units":50,
                             "evidence":"synthetic warehouse count","valid_until":"2099-01-01"})
        sql("""insert into products(id,name,name_en,name_en_status,brand,stock,status,wholesale_price,original_price,set_options)
               values(900111,'Fixture','Fixture','human_approved','Fixture',50,'active',10,10,'[{"id":"S2","unitsPerSet":27,"wholesalePrice":24098}]');""")
        sql(actor+f"select admin_set_supply_policy(900111,'',0,'{policy}');")
        items = '[{"product_id":900111,"set_option_id":"S2","quantity":1}]'
        replay_key = uuid4()
        cart_results = race(actor+f"select add_cart_batch('{replay_key}','{items}');")
        assert all(r.returncode == 0 for r in cart_results)
        assert scalar("select quantity from cart_items where product_id=900111") == "1"
        shipping = '{"recipient":"Fixture","addressLine1":"Fixture","countryCode":"KR"}'
        statements = actor+f"select place_order('{items}','{shipping}','bank_transfer',null,null,'JPY',null,gen_random_uuid()::text)->>'order_id';"
        competing = race(statements)
        assert sum(r.returncode == 0 for r in competing) == 1, [r.stderr for r in competing]
        assert any("INSUFFICIENT_STOCK" in r.stderr for r in competing)
        balance = "select available_units from product_supply_policies where product_id=900111"
        assert scalar(balance) == "23"
        oid = next(r.stdout.strip() for r in competing if r.returncode == 0)
        dump = str(directory / "snapshot.dump")
        run("pg_dump", "--format=custom", "--compress=0", "-f", dump, "postgres")
        run("createdb", "restored")
        start = time.perf_counter()
        run("pg_restore", "--exit-on-error", "-d", "restored", dump)
        assert scalar(balance, "restored") == "23"
        assert scalar("select count(*) from order_supply_allocations", "restored") == "1"
        assert scalar("select count(*) from cart_add_requests","restored") == "1"
        sql(f"select cancel_unpaid_order('{oid}','synthetic restore drill')", "restored")
        assert scalar(balance, "restored") == "50"
        assert scalar(balance) == "23"
        restore_seconds = round(time.perf_counter()-start,3)
        # Fixed synthetic timestamps include ties; exercise a filtered hit beyond 1,000 records.
        sql(f"""insert into orders select (jsonb_populate_record(null::orders,to_jsonb(o)||jsonb_build_object(
          'id','ARCHIVE-'||i,'created_at','2018-01-01T12:00:00Z'::timestamptz+(i/4)*interval '1 day',
          'date',date '2018-01-01'+(i/4),'idempotency_key',null))).* from orders o cross join generate_series(1,1200) i where o.id='{oid}';""", "restored")
        search = "select member_order_page('ARCHIVE-1','all','2018-01-01','2018-01-01',null,null,20)"
        result = json.loads(scalar(actor+search,"restored"))
        assert [row["id"] for row in result["items"]] == ["ARCHIVE-1"]
        assert result["counts"]["all"] == 1201
        plan=json.loads(scalar(actor+"explain (analyze,format json) "+search,"restored"))[0]
        # Two orders compete for one written supplier confirmation. Dump the resulting
        # ledger and synthetic wire receipt together, then reconcile them in a fresh DB.
        supplier = scalar("insert into suppliers(name,status) values('Restore fixture','active') returning id")
        preview = f"admin_procurement_rule('{supplier}','',100,'conditional',2,0,false)"
        stamp = scalar(actor+f"select {preview}->>'stamp'")
        sql(actor+f"select admin_procurement_rule('{supplier}','',100,'conditional',2,0,true,'{stamp}')")
        sql(f"""insert into products(id,name,name_en,name_en_status,status,brand,wholesale_price,original_price,set_options)
                values(900112,'External','External','human_approved','active','Fixture',10,10,'[{{"id":"S","unitsPerSet":1,"wholesalePrice":10}}]');
                insert into product_supply(product_id,supplier_id) values(900112,'{supplier}');""")
        request = '[{"product_id":900112,"set_option_id":"S","quantity":30}]'
        order_ids = [scalar(actor+f"select place_order('{request}','{shipping}','supply_request',null,null,'JPY',null,gen_random_uuid()::text)->>'order_id'") for _ in range(2)]
        item_ids = [int(scalar(f"select id from order_items where order_id='{order_id}'")) for order_id in order_ids]
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
            awards = list(executor.map(lambda item: sql(actor+f"select admin_allocate_procurement({item},0,'same confirmation',30,30,'synthetic external confirmation','','')",check=False),item_ids))
        assert sum(r.returncode == 0 for r in awards)==1 and any("CONFIRMATION_CAPACITY_CONFLICT" in r.stderr for r in awards)
        winner = order_ids[next(i for i,r in enumerate(awards) if r.returncode==0)]
        sql(actor+f"select admin_release_sourcing_payment('{winner}')")
        sql(actor+f"select record_wire_payment(id,'LOCAL-RESTORE-RECEIPT',charge_amount,charge_currency,now(),0,0) from orders where id='{winner}'")
        # Replay the same normalization request through independent connections.
        # Include an unpaid, unassigned order in the archive and exercise rollback on the restored copy.
        global_plan = "admin_procurement_rule(null,'',100,'conditional',2,0,false)"
        global_stamp = scalar(actor+f"select {global_plan}->>'stamp'")
        sql(actor+f"select admin_procurement_rule(null,'',100,'conditional',2,0,true,'{global_stamp}')")
        sql("insert into products(id,name,name_en,name_en_status,brand,stock,status,wholesale_price) select n,'Local','Local','human_approved','Fixture',50,'active',10 from generate_series(950001,950002) n")
        catalog_plan = scalar(actor+"select admin_normalize_catalog(950000)")
        receipt = uuid4()
        apply_catalog = actor+f"select admin_normalize_catalog(950000,'{catalog_plan}'::jsonb,'{receipt}')"
        results = race(apply_catalog)
        assert all(r.returncode == 0 for r in results)
        assert sorted(json.loads(r.stdout)["replayed"] for r in results) == [False, True]
        pending = '[{"product_id":950001,"quantity":59}]'
        held = scalar(actor+f"select place_order('{pending}','{shipping}','supply_request')->>'order_id'")
        phase3_dump = str(directory / "procurement.dump")
        run("pg_dump","--format=custom","-f",phase3_dump,"postgres")
        run("createdb","procurement_restore")
        started = time.perf_counter()
        run("pg_restore","--single-transaction","--exit-on-error","-d","procurement_restore",phase3_dump)
        for query in ("select jsonb_agg(jsonb_build_array(order_item_id,units,confirmed_units,state) order by order_item_id) from order_supply_allocations",
                      "select jsonb_agg(jsonb_build_array(id,payment_status,paid_amount,refunded_amount,status) order by id) from orders",
                      "select jsonb_agg(jsonb_build_array(item_id,rule_revision,effective_cap,due_at) order by item_id) from procurement_tasks",
                      "select jsonb_agg(jsonb_build_array(capacity,assigned,reference)) from procurement_confirmations",
                      "select count(*) from order_shipment_lines","select count(*) from paypal_refunds"):
            assert scalar(query)==scalar(query,"procurement_restore")
        assert scalar("select assigned from procurement_confirmations","procurement_restore")=="30"
        assert scalar(f"select payment_status from orders where id='{winner}'","procurement_restore")=="paid"
        assert scalar(f"select sourcing_payment_state from orders where id='{held}'","procurement_restore")=="held"
        assert scalar(f"select count(*) from catalog_normalization_runs where request_id='{receipt}'","procurement_restore")=="1"
        rollback = json.loads(scalar(actor+f"select admin_rollback_catalog('{receipt}')","procurement_restore"))
        assert rollback == {"restored":1,"protected":[950001]}
        assert scalar("select stock is null from products where id=950002")=="t"
        assert scalar("select stock from products where id=950002","procurement_restore")=="50"
        phase3_seconds=round(time.perf_counter()-started,3)
        print(json.dumps({"normalizationSameKeyRequests":2,"normalizationRunsRestored":1,"restoredHeldOrders":1,"rollback":rollback,"procurementConcurrentOrders":2,"procurementAccepted":1,"supplierConfirmedUnits":30,"restoredAllocatedUnits":30,"procurementRestoreAndCheckSeconds":phase3_seconds,"postgres":scalar("show server_version"),"migrations":len(migrations),"legacyDumpRecoveredWithReviewedToc":True,"concurrentOrders":2,"accepted":1,"rejected":1,
                          "sameKeyCartRequests":2,"cartSets":1,"restoreAndCheckSeconds":restore_seconds,"syntheticMemberOrders":1201,"archiveQueryMs":plan["Execution Time"],"dumpBytes":Path(dump).stat().st_size}))
    finally:
        run("pg_ctl", "-D", cluster, "-m", "immediate", "-w", "stop")
