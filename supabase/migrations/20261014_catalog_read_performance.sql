-- Select narrow IDs before building card JSON. Preserve visibility and price access.
begin;
create index if not exists products_popular_page_idx on public.products
  (coalesce(reviews, 0) desc nulls last, created_at desc, id desc);
create or replace function public.catalog_list(
  p_search text default null, p_category text default null, p_brands text[] default null,
  p_price_min integer default null, p_price_max integer default null,
  p_sort text default 'popular', p_limit integer default 60, p_offset integer default 0
) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_prices boolean := public.catalog_can_see_prices();
  v_tokens text[] := public.catalog_search_tokens(p_search);
  v_limit integer := least(greatest(coalesce(p_limit,60),1),100);
  v_offset integer := greatest(coalesce(p_offset,0),0);
  v_sort text := coalesce(p_sort,'popular');
  v_total bigint; v_items jsonb; v_order text;
  v_where text := '($1 is null or not exists(select 1 from unnest($1::text[]) t where strpos(p.search_text,t)=0))
    and ($2 is null or p.category=$2)
    and ($3 is null or cardinality($3::text[])=0 or p.brand=any($3::text[]))
    and ($4 is null or p.wholesale_price >= $4)
    and ($5 is null or p.wholesale_price <= $5)';
begin
  if not v_prices then
    p_price_min := null; p_price_max := null;
    if v_sort in ('price-low','price-high') then v_sort := 'recent'; end if;
  end if;
  -- All SQL fragments are fixed strings; user input is supplied as bound parameters.
  v_order := case v_sort
    when 'price-low' then 'p.wholesale_price asc nulls last, p.created_at desc, p.id desc'
    when 'price-high' then 'p.wholesale_price desc nulls last, p.created_at desc, p.id desc'
    when 'discount' then 'p.discount desc nulls last, p.created_at desc, p.id desc'
    when 'popular' then 'coalesce(p.reviews,0) desc nulls last, p.created_at desc, p.id desc'
    when 'newest' then 'p.id desc'
    else 'p.created_at desc, p.id desc' end;
  execute 'select count(*) from public.products p where ' || v_where
    into v_total using v_tokens,p_category,p_brands,p_price_min,p_price_max;
  execute format('with page as materialized (
    select p.id from public.products p where %s order by %s limit $6 offset $7
  ) select coalesce(jsonb_agg(public.catalog_card_json(p,$8) order by %s),''[]''::jsonb)
    from page join public.products p on p.id=page.id', v_where,v_order,v_order)
    into v_items using v_tokens,p_category,p_brands,p_price_min,p_price_max,v_limit,v_offset,v_prices;
  return jsonb_build_object('total',v_total,'items',v_items);
end $$;
commit;
