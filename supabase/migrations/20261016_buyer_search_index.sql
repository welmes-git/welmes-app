begin;
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create index if not exists products_buyer_search_trgm_idx on public.products using gin (buyer_search_text extensions.gin_trgm_ops);
create index if not exists products_buyer_jan_idx on public.products (jan);
analyze public.products;
commit;
