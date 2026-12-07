begin;
-- The final operating policy covers named supplier enrollments as well as catalog normalization.
create or replace function public._requires_sourcing_confirmation(items jsonb)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(
  select from jsonb_array_elements(items) line
  join public.procurement_enrollments e on e.product_id=(line->>'product_id')::bigint
  join lateral (
   select p.availability from public.product_supply_policies p where p.product_id=e.product_id
    and p.option_key in ('',coalesce(line->>'set_option_id',''))
    order by p.option_key desc limit 1
  ) chosen on true
  where chosen.availability<>'physical'
 )
$$;
revoke all on function public._requires_sourcing_confirmation(jsonb) from public,anon,authenticated;
do $$
declare source text:=pg_get_functiondef('public._supply_choices(bigint)'::regprocedure);
 needle text:='e.product_id=pid and e.normalization_run is not null';
begin
 if array_length(string_to_array(source,needle),1)<>2 then raise exception 'SUPPLY_CHOICE_SOURCE_DRIFT';end if;
 execute replace(source,needle,'e.product_id=pid');
end$$;
commit;
