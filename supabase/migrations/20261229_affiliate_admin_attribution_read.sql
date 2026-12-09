-- The invoker view needs both SELECT privilege and an RLS policy on its join.
-- Keep attribution rows private to staff; partner reports use their existing RPC.
begin;

grant select on public.affiliate_order_attributions to authenticated;
drop policy if exists affiliate_attributions_admin_read on public.affiliate_order_attributions;
create policy affiliate_attributions_admin_read
  on public.affiliate_order_attributions
  for select to authenticated
  using ((select public.is_admin()));

-- Older deployed clients sort by id. Append an alias without dropping the view
-- or changing the names/order of columns installed by earlier staging fixes.
do $$
declare definition text;
begin
  if not exists (
    select 1 from pg_attribute
    where attrelid = 'public.affiliate_fulfilment_reviews'::regclass
      and attname = 'id' and attnum > 0 and not attisdropped
  ) then
    definition := rtrim(pg_get_viewdef('public.affiliate_fulfilment_reviews'::regclass, true), E';\n\r ');
    execute 'create or replace view public.affiliate_fulfilment_reviews '
      || 'with (security_invoker=true) as select review.*, review.order_id as id from ('
      || definition || ') review';
  end if;
end $$;

grant select on public.affiliate_fulfilment_reviews to authenticated;

commit;
