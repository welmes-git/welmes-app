-- Generated catalogue columns call these pure helpers whenever an authorized
-- staff update changes a product name or translation. They were revoked from
-- authenticated in the search-index migration, which made such updates fail
-- before row-level security could complete. These functions only normalize
-- their arguments and expose no table data or mutation capability.
begin;

grant execute on function public.catalog_buyer_normalize(text) to authenticated;
grant execute on function public.catalog_buyer_names(text, text, jsonb) to authenticated;
grant execute on function public.catalog_buyer_brand(text) to authenticated;
grant execute on function public.catalog_buyer_document(bigint, text, text, text, jsonb, text, text, text, text[], text[], text) to authenticated;
grant execute on function public.catalog_buyer_exact_names(text, text, jsonb) to authenticated;
grant execute on function public.catalog_buyer_taxonomy(text, text, jsonb, text, text) to authenticated;

commit;
