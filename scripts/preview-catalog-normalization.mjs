// Read-only Management API. Output contains totals, protection reasons and schema metadata only.
import {readFile} from 'node:fs/promises';
import {management} from './lib/supabase-management.mjs';

const read = query => management('database/query/read-only', {method:'POST',body:JSON.stringify({query})});
const migration = await readFile(new URL('../supabase/migrations/20261211_catalog_normalization.sql',import.meta.url),'utf8');
let classifier = migration.split('-- BEGIN read-only catalog classification\n')[1].split('-- END read-only catalog classification')[0]
  .replace('where p.id=any(ids)','where p.stock=50');
const [schema] = await read(`select current_setting('transaction_read_only')='on' as read_only, current_setting('server_version_num') as version,
 to_regclass('public.product_supply_policies') is not null as policies,to_regclass('public.order_supply_allocations') is not null as allocations,
 to_regclass('public.procurement_enrollments') is not null as enrollments`);
if (!schema.read_only || schema.policies!==schema.allocations) throw new Error('Unexpected database mode or partial installation');
const proposed=JSON.parse(await readFile(new URL('../docs/audit/evidence/2026-12-05/pilot-settings.json',import.meta.url),'utf8'));
const [active]=schema.enrollments ? await read("select order_policy,online_limit,review_days from public.procurement_rules where supplier_id is null and brand=''") : [];
const policy={source:active?'installed_global_rule':'proposal',order:active?.order_policy??proposed.orderPolicy,
  pieces:active?.online_limit??proposed.onlineLimitPiecesPerSkuPerOrder,reviewDays:active?.review_days??proposed.internalTargetWeekdays};
if (!Number.isSafeInteger(policy.pieces) || policy.pieces<1) throw new Error('Invalid review limit');
if (!schema.policies) classifier=classifier
  .replaceAll('public.product_supply_policies','(select null::bigint product_id,null::text availability where false)')
  .replaceAll('public.order_supply_allocations','(select null::bigint product_id,null::bigint released_units where false)');
const [counts]=await read(`with classified(id,stock,reason,fingerprint,minimum_pack) as (${classifier}), reasons as (select reason,count(*) n from classified group by reason)
 select now() as measured_at,(select count(*) from public.products) as catalog,
 (select count(*) from public.products where stock=0) as zero_stock,
 (select count(*) from classified) as legacy_50, (select jsonb_object_agg(reason,n) from reasons) as classification,
 (select count(*) from classified where reason='eligible') as unassigned_candidates,
 (select count(*) from public.products p where p.jan='4595434919012') as sun_flore_rows,
 (select count(*) from classified c join public.products p on p.id=c.id where c.reason='eligible' and p.brand is null) as eligible_null_brand,
 (select count(*) from classified c join public.products p on p.id=c.id where c.reason='eligible' and coalesce(jsonb_array_length(p.set_options),0)=0) as eligible_without_options,
 (select count(*) from classified where reason='eligible' and minimum_pack<=${policy.pieces}) as at_least_one_online_pack_or_single,
 (select count(*) from public.orders where status is null) as orders_without_status,
 (select count(*) from public.members where status is null) as members_without_status,
 (select count(*) from public.order_items where quantity is null) as order_lines_without_quantity,
 (select count(*) from classified c join public.products p on p.id=c.id where c.reason='eligible' and exists(
   select from jsonb_array_elements(p.set_options) o where (o->>'unitsPerSet')::numeric>${policy.pieces})) as eligible_with_case_over_limit,
 (select count(*) from classified c join public.products p on p.id=c.id where c.reason='eligible' and coalesce(jsonb_array_length(p.set_options),0)>0 and not exists(
   select from jsonb_array_elements(p.set_options) o where (o->>'unitsPerSet')::numeric<=${policy.pieces})) as eligible_with_only_cases_over_limit`);
const catalogRls=await read(`select c.relname as relation,c.relrowsecurity as rls,count(p.oid)::int as policies from pg_class c left join pg_policy p on p.polrelid=c.oid
 where c.relnamespace='public'::regnamespace and c.relname in ('products','product_supply','suppliers','orders','order_items','procurement_enrollments','catalog_normalization_runs') group by c.oid order by c.relname`);
const [access]=await read(`select
 not has_any_column_privilege('anon','public.products','select') and not has_any_column_privilege('authenticated','public.products','select') as private_products_base,
 (select count(*) from pg_indexes where schemaname='public' and tablename='cart_items' and indexdef like '%UNIQUE INDEX% (member_id, product_id, set_option_id)')=1 as cart_batch_unique_key,
 (select count(*) from pg_policies where schemaname='public' and tablename in ('product_supply','suppliers') and qual like '%is_admin()%') as supplier_staff_policies,
 (select count(*) from pg_policies where schemaname='public' and tablename='cart_items' and policyname in ('cart_delete_own','cart_insert_own','cart_select_own','cart_update_own') and permissive='PERMISSIVE') as legacy_owner_cart_policies`);
let backup;
try {
 const data=await management('database/backups');
 const rows=Array.isArray(data)?data:data?.backups;
 backup={observable:Array.isArray(rows),records:rows?.length??null,latest_completed:rows?.filter(row=>row.status==='COMPLETED'||row.status==='completed').map(row=>row.inserted_at??row.created_at).filter(Boolean).sort().at(-1)??null,
  pitr:typeof data?.pitr_enabled==='boolean'?data.pitr_enabled:null};
} catch {backup={observable:false};}
console.log(JSON.stringify({schema,policy,...counts,catalogRls,access,backup},null,2));
