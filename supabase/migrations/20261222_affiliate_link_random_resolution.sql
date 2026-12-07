-- Supabase hosts pgcrypto in extensions, while local installs may use public.
DO $$
DECLARE
  crypto_schema text;
  source text;
  unqualified_call constant text := 'encode(gen_random_bytes(12),';
  qualified_call text;
BEGIN
  SELECT n.nspname INTO STRICT crypto_schema
  FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'pgcrypto';

  source := pg_get_functiondef('public.create_affiliate_product_link(bigint,text,text,text)'::regprocedure);
  qualified_call := format('encode(%I.gen_random_bytes(12),', crypto_schema);
  IF strpos(source, qualified_call) > 0 THEN
    RETURN;
  END IF;
  IF cardinality(string_to_array(source, unqualified_call)) <> 2 THEN
    RAISE EXCEPTION 'AFFILIATE_LINK_RANDOM_SOURCE_DRIFT';
  END IF;
  EXECUTE replace(source, unqualified_call, qualified_call);
END;
$$;
