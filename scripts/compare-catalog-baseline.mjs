// Compare pre-Phase-2 database contracts. Management reads only metadata fingerprints.
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {management} from './lib/supabase-management.mjs';

const db=new PGlite({extensions:{pg_trgm,pgcrypto}});
const paths=['tests/helpers/supabase-local-platform.sql','supabase_schema.sql','supabase/bootstrap/commerce-relations.sql'];
const contract=`with funcs as (
 select 'function' kind,p.proname||'('||oidvectortypes(p.proargtypes)||')' name,
 md5(jsonb_build_array(p.prosrc,p.prosecdef,p.proconfig,has_function_privilege('anon',p.oid,'execute'),has_function_privilege('authenticated',p.oid,'execute'))::text) digest
 from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in
 ('_price_order','quote_order','place_order','cancel_unpaid_order','expire_unpaid_orders','apply_paypal_webhook_event','catalog_card_json','convert_commercial_rfq','generate_purchase_orders','smily_set_test_enabled','is_admin')
), tables as (
 select c.relname,c.oid,c.relrowsecurity from pg_class c where c.relnamespace='public'::regnamespace and c.relname in
 ('products','members','orders','order_items','cart_items','product_supply','suppliers','commercial_quotations','purchase_order_items','supply_condition_heads','supply_condition_records','sd_product_changes','smily_price_rules')
), cols as (
 select 'columns' kind,t.relname name,md5(jsonb_agg(jsonb_build_array(a.attname,format_type(a.atttypid,a.atttypmod),a.attnotnull) order by a.attname)::text) digest
 from tables t join pg_attribute a on a.attrelid=t.oid and a.attnum>0 and not a.attisdropped group by t.relname
), policies as (
 select 'rls' kind,t.relname name,md5(jsonb_build_array(t.relrowsecurity,(select jsonb_agg(jsonb_build_array(p.polname,p.polcmd,p.polpermissive,pg_get_expr(p.polqual,t.oid),pg_get_expr(p.polwithcheck,t.oid),array(select r.rolname from pg_roles r where r.oid=any(p.polroles) order by r.rolname)) order by p.polname) from pg_policy p where p.polrelid=t.oid))::text) digest from tables t
) select * from funcs union all select * from cols union all select * from policies order by 1,2`;
try {
 for (const path of paths) await db.exec(await readFile(path,'utf8'));
 await db.exec(`insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values ('00000000-0000-0000-0000-000000000001','schema@example.test','{"company_name":"Fixture"}',now());
 update members set is_admin=true,status='approved' where email='schema@example.test'`);
 const migrations=(await readdir('supabase/migrations')).filter(f=>f.endsWith('.sql') && f<'20261203').sort();
 for(const file of migrations) await db.exec(await readFile('supabase/migrations/'+file,'utf8'));
 const local=(await db.query(contract)).rows;
 const live=await management('database/query/read-only',{method:'POST',body:JSON.stringify({query:contract})});
 const key=r=>r.kind+' '+r.name;
 const left=new Map(local.map(r=>[key(r),r.digest])),right=new Map(live.map(r=>[key(r),r.digest]));
 const different=[...new Set([...left.keys(),...right.keys()])].filter(k=>left.get(k)!==right.get(k));
 const detail=contract.slice(0,contract.indexOf('), cols as'))+`), details as (
 select 'column' kind,t.relname||'.'||a.attname name,format_type(a.atttypid,a.atttypmod)||case when a.attnotnull then ' required' else ' nullable' end signature
 from tables t join pg_attribute a on a.attrelid=t.oid and a.attnum>0 and not a.attisdropped
 union all select 'policy',t.relname||'.'||p.polname,md5(jsonb_build_array(p.polcmd,p.polpermissive,pg_get_expr(p.polqual,t.oid),pg_get_expr(p.polwithcheck,t.oid),array(select r.rolname from pg_roles r where r.oid=any(p.polroles) order by r.rolname))::text)
 from tables t join pg_policy p on p.polrelid=t.oid) select * from details order by kind,name`;
 const localDetails=(await db.query(detail)).rows,liveDetails=await management('database/query/read-only',{method:'POST',body:JSON.stringify({query:detail})});
 const signatures=rows=>new Map(rows.map(r=>[key(r),r.signature]));
 const l=signatures(localDetails),v=signatures(liveDetails);
 const differences=[...new Set([...l.keys(),...v.keys()])].filter(k=>l.get(k)!==v.get(k)).map(k=>({field:k,
   local:k.startsWith('policy ')?(l.has(k)?'present':null):l.get(k)??null,live:k.startsWith('policy ')?(v.has(k)?'present':null):v.get(k)??null}));
 console.log(JSON.stringify({differences,baselineThrough:migrations.at(-1),local:local.length,live:live.length,matched:local.filter(r=>r.digest===right.get(key(r))).length,different},null,2));
} finally {await db.close();}
