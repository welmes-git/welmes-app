begin;
-- Resolve the existing order-ID random function in the schema where pgcrypto is installed.
-- Supabase hosts it in extensions while some development baselines install it in public.
do $$
declare source text; crypto_schema text;
begin
 select n.nspname into crypto_schema from pg_extension e join pg_namespace n on n.oid=e.extnamespace where e.extname='pgcrypto';
 if crypto_schema is null then raise exception 'PGCRYPTO_REQUIRED';end if;
 source:=pg_get_functiondef('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)'::regprocedure);
 if position('gen_random_bytes(8)' in source)=0 then raise exception 'ORDER_RANDOM_SOURCE_DRIFT';end if;
 if position(quote_ident(crypto_schema)||'.gen_random_bytes(8)' in source)>0 then return;end if;
 if array_length(string_to_array(source,'encode(gen_random_bytes(8),'),1)<>2 then raise exception 'ORDER_RANDOM_SOURCE_DRIFT';end if;
 execute replace(source,'encode(gen_random_bytes(8),','encode('||quote_ident(crypto_schema)||'.gen_random_bytes(8),');
end$$;
commit;
