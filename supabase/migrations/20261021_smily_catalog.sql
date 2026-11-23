create or replace function public.smily_catalog() returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(public.catalog_detail_json(p,public.catalog_can_see_prices()) order by r.product_id),'[]'::jsonb)
 from public.smily_price_rules r join public.products p on p.id=r.product_id
$$;
revoke all on function public.smily_catalog() from public;
grant execute on function public.smily_catalog() to anon,authenticated;
