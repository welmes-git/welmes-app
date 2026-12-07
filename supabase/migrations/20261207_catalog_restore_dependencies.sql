begin;
-- SQL string bodies do not register their callees in pg_depend. pg_dump can
-- otherwise place products (and its generated columns) before catalog_normalize.
-- Keep the installed immutable SELECT and signature, but let PostgreSQL parse
-- the body at DDL time and order these dependencies in future logical backups.
do $$
declare f record; header text; statement text;
begin
 for f in
  select p.oid,p.proname,p.prosrc,pg_get_functiondef(p.oid) ddl
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace join pg_language l on l.oid=p.prolang
  where n.nspname='public' and l.lanname='sql' and p.provolatile='i' and p.prosqlbody is null
  and p.proname in ('product_search_text','catalog_buyer_names','catalog_buyer_brand','catalog_buyer_document','catalog_buyer_exact_names','catalog_buyer_taxonomy')
 loop
  header:=split_part(f.ddl,'AS $function$',1);
  statement:=regexp_replace(trim(f.prosrc),'[;[:space:]]+$','');
  if header=f.ddl or statement !~* '^\s*(select|with)\s' then raise exception 'CATALOG_RESTORE_REVIEW_REQUIRED: %',f.proname;end if;
  execute header||'RETURN ('||statement||')';
 end loop;
end$$;
commit;
