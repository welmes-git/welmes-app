begin;
create table public.order_supply_reviews (
 id bigint generated always as identity primary key,order_item_id bigint not null references public.order_supply_allocations,
 confirmed_units bigint not null, evidence text not null,actor uuid not null,created_at timestamptz not null default now()
);
alter table public.order_supply_reviews enable row level security;
revoke all on public.order_supply_reviews from public,anon,authenticated;
grant select on public.order_supply_reviews to authenticated;
create policy supply_reviews_staff_read on public.order_supply_reviews for select to authenticated using((select public.is_admin()));

create function public.admin_review_order_supply(p_item bigint,p_expected bigint,p_confirmed bigint,p_reference text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare a public.order_supply_allocations; shipped bigint; order_status text;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
 select o.status into order_status from public.orders o join public.order_items i on i.order_id=o.id where i.id=p_item for update of o;
 select * into strict a from public.order_supply_allocations where order_item_id=p_item for update;
 if order_status not in ('pending','processing') or a.basis<>'external' or a.released_units is not null or a.confirmed_units is distinct from p_expected then raise exception 'SUPPLY_REVIEW_CONFLICT';end if;
 select coalesce(sum(base_units),0) into shipped from public.order_shipment_lines where order_item_id=p_item;
 if p_confirmed is null or p_confirmed not between shipped and a.units or length(trim(coalesce(p_reference,''))) not between 3 and 500 then raise exception 'INVALID_SUPPLY_REVIEW'; end if;
 update public.order_supply_allocations set confirmed_units=p_confirmed,state=case when p_confirmed=0 then 'failed' when p_confirmed<units then 'partial' else 'confirmed' end where order_item_id=p_item;
 insert into public.order_supply_reviews(order_item_id,confirmed_units,evidence,actor) values(p_item,p_confirmed,p_reference,auth.uid());
end$$;
create function public._guard_supply_dispatch() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare a public.order_supply_allocations; shipped bigint;
begin
 select * into a from public.order_supply_allocations where order_item_id=new.order_item_id for update;
 if found then
  select coalesce(sum(base_units),0) into shipped from public.order_shipment_lines where order_item_id=new.order_item_id;
  if a.released_units is not null or shipped+new.base_units>a.confirmed_units then raise exception 'SUPPLY_CONFIRMATION_REQUIRED';end if;
 end if;
 return new;
end$$;
create trigger guard_supply_dispatch before insert on public.order_shipment_lines for each row execute function public._guard_supply_dispatch();

-- Each previewed row supplies its observed revision. A single stale row aborts the group.
create function public.admin_set_supply_batch(p_rows jsonb,p_policy jsonb) returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare r jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 100 then raise exception 'INVALID_POLICY_BATCH';end if;
 if jsonb_array_length(p_rows)>1 and (p_policy->>'available_units' is not null or exists(select from jsonb_array_elements(p_rows) x where (x->>'revision')::bigint<>0)) then raise exception 'INDIVIDUAL_REVIEW_REQUIRED';end if;
 for r in select value from jsonb_array_elements(p_rows) order by (value->>'id')::bigint loop
  perform public.admin_set_supply_policy((r->>'id')::bigint,coalesce(r->>'option',''),(r->>'revision')::bigint,p_policy);
 end loop;
 return jsonb_array_length(p_rows);
end$$;
-- Deactivate an unused opt-in safely. Historical reservations require reconciliation first.
create function public.admin_revert_unused_supply(pid bigint, opt text, expected bigint) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare prev public.product_supply_policies;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 perform id from public.products where id=pid for update;
 select * into strict prev from public.product_supply_policies where product_id=pid and option_key=opt for update;
 if prev.revision is distinct from expected or exists(select from public.order_supply_allocations where product_id=pid and option_key=opt)
 or (opt='' and exists(select from public.product_supply_policies where product_id=pid and option_key<>'')) then raise exception 'RECONCILIATION_REQUIRED';end if;
 delete from public.product_supply_policies where product_id=pid and option_key=opt;
 insert into public.product_supply_history(product_id,option_key,actor,previous,current_record) values(pid,opt,auth.uid(),to_jsonb(prev),'{"reverted":true}');
end$$;
create function public.admin_supply_queue(p_type text,p_state text,p_policy text,p_issue text,p_after bigint default 0)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_issue not in ('','unclassified','expired','missing_jan') then raise exception 'INVALID_QUEUE';end if;
 select coalesce(jsonb_agg(to_jsonb(page) order by id),'[]') into result from (
  select p.id,p.name,s.supply_type,s.availability,s.order_policy,s.valid_until,s.revision
  from public.products p left join public.product_supply_policies s on s.product_id=p.id and s.option_key=''
  where p.id>p_after and (p_type='' or s.supply_type=p_type) and (p_state='' or s.availability=p_state)
   and (p_policy='' or s.order_policy=p_policy) and (p_issue='' or (p_issue='unclassified' and s.product_id is null)
    or (p_issue='expired' and s.valid_until<=now()) or (p_issue='missing_jan' and nullif(trim(p.jan),'') is null))
  order by p.id limit 50
 ) page;
 return result;
end$$;
create function public.admin_pending_supply_lines(p_after bigint default 0) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(page) order by order_item_id),'[]') into result from (
  select a.order_item_id,i.order_id,a.product_id,i.set_option->>'id' as option_id,a.units,a.confirmed_units,a.state
  from public.order_supply_allocations a join public.order_items i on i.id=a.order_item_id join public.orders o on o.id=i.order_id
  where a.state in ('pending','partial','failed') and o.status in ('pending','processing') and a.order_item_id>p_after order by a.order_item_id limit 50
 ) page;
 return result;
end$$;
revoke all on function public.admin_supply_queue(text,text,text,text,bigint),public.admin_pending_supply_lines(bigint) from public,anon,authenticated;
grant execute on function public.admin_supply_queue(text,text,text,text,bigint),public.admin_pending_supply_lines(bigint) to authenticated;
revoke all on function public.admin_review_order_supply(bigint,bigint,bigint,text),public.admin_set_supply_batch(jsonb,jsonb),public._guard_supply_dispatch(),public.admin_revert_unused_supply(bigint,text,bigint) from public,anon,authenticated;
grant execute on function public.admin_review_order_supply(bigint,bigint,bigint,text),public.admin_set_supply_batch(jsonb,jsonb),public.admin_revert_unused_supply(bigint,text,bigint) to authenticated;
commit;
