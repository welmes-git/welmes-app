begin;
-- One default per managed SKU. An explicit option row represents a separate supply pool.
create table public.product_supply_policies (
 product_id bigint not null references public.products(id),
 option_key text not null default '',
 supply_type text not null check(supply_type in ('owned','manufacturer','wholesaler','marketplace','sourcing','multiple','unknown')),
 availability text not null check(availability in ('physical','supplier','unquantified','unknown','temporary','depleted','discontinued')),
 order_policy text not null check(order_policy in ('immediate','conditional','request','quote','approval','blocked')),
 available_units integer check(available_units >= 0),
 online_limit integer check(online_limit > 0),
 valid_until timestamptz,
 evidence text not null check(length(btrim(evidence)) between 1 and 500),
 revision bigint not null default 1,
 updated_at timestamptz not null default now(),
 primary key(product_id,option_key),
 check((availability='physical') = (available_units is not null)),
 check(order_policy<>'immediate' or availability='physical'),
 check(order_policy<>'conditional' or (online_limit is not null and availability in ('supplier','unquantified','unknown'))),
 check(availability not in ('temporary','depleted','discontinued') or order_policy='blocked'),
 check(availability not in ('physical','supplier') or valid_until is not null)
);
create table public.product_supply_history (
 id bigint generated always as identity primary key, product_id bigint not null, option_key text not null,
 actor uuid not null, changed_at timestamptz not null default now(), previous jsonb, current_record jsonb not null
);
create table public.order_supply_allocations (
 order_item_id bigint primary key references public.order_items(id), product_id bigint not null, option_key text not null,
 policy_revision bigint not null, basis text not null check(basis in ('physical','external')),
 units bigint not null check(units>0), confirmed_units bigint not null check(confirmed_units>=0 and confirmed_units<=units),
 state text not null check(state in ('pending','partial','confirmed','failed','released')),
 released_units bigint check(released_units>=0 and released_units<=units),
 foreign key(product_id,option_key) references public.product_supply_policies(product_id,option_key)
);
create index supply_pending_orders on public.order_supply_allocations(state,order_item_id) where state in ('pending','partial','failed');
alter table public.product_supply_policies enable row level security;
alter table public.product_supply_history enable row level security;
alter table public.order_supply_allocations enable row level security;
revoke all on public.product_supply_policies,public.product_supply_history,public.order_supply_allocations from public,anon,authenticated;
grant select on public.product_supply_policies,public.product_supply_history,public.order_supply_allocations to authenticated;
create policy supply_staff_read on public.product_supply_policies for select to authenticated using((select public.is_admin()));
create policy supply_history_staff_read on public.product_supply_history for select to authenticated using((select public.is_admin()));
create policy supply_orders_staff_read on public.order_supply_allocations for select to authenticated using((select public.is_admin()));

-- Revision includes sales and releases so stock counts cannot overwrite a concurrent reservation.
create function public.admin_set_supply_policy(p_id bigint,p_option text,p_revision bigint,p_policy jsonb) returns bigint
language plpgsql security definer set search_path=public,pg_temp as $$
declare old_row public.product_supply_policies; next_row public.product_supply_policies; prod public.products;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
 select * into strict prod from public.products where id=p_id for update;
 if p_option is null or (p_option<>'' and not exists(select from jsonb_array_elements(prod.set_options) s where s->>'id'=p_option)) then raise exception 'INVALID_OPTION'; end if;
 if p_option<>'' and not exists(select from public.product_supply_policies where product_id=p_id and option_key='') then raise exception 'DEFAULT_POLICY_REQUIRED'; end if;
 select * into old_row from public.product_supply_policies where product_id=p_id and option_key=p_option for update;
 if coalesce(old_row.revision,0) is distinct from p_revision then raise exception 'STALE_POLICY'; end if;
 insert into public.product_supply_policies as s(product_id,option_key,supply_type,availability,order_policy,available_units,online_limit,valid_until,evidence,revision)
 values(p_id,p_option,p_policy->>'supply_type',p_policy->>'availability',p_policy->>'order_policy',(p_policy->>'available_units')::int,
 (p_policy->>'online_limit')::int,(p_policy->>'valid_until')::timestamptz,p_policy->>'evidence',p_revision+1)
 on conflict(product_id,option_key) do update set supply_type=excluded.supply_type,availability=excluded.availability,order_policy=excluded.order_policy,
 available_units=excluded.available_units,online_limit=excluded.online_limit,valid_until=excluded.valid_until,evidence=excluded.evidence,
 updated_at=now(),revision=excluded.revision returning * into next_row;
 if old_row.availability='physical' and next_row.availability<>'physical' and exists(select from public.order_supply_allocations a
 join public.order_items i on i.id=a.order_item_id join public.orders o on o.id=i.order_id
 where a.product_id=p_id and a.option_key=p_option and a.basis='physical' and a.released_units is null and o.status in ('pending','processing','shipped')) then raise exception 'OPEN_PHYSICAL_ALLOCATIONS';end if;
 insert into public.product_supply_history(product_id,option_key,actor,previous,current_record) values(p_id,p_option,auth.uid(),case when old_row.product_id is not null then to_jsonb(old_row) else jsonb_build_object('policy',null,'legacy_stock',prod.stock,'legacy_updated_at',prod.updated_at) end,to_jsonb(next_row));
 return next_row.revision;
end$$;

-- Customer projection includes the ordering limit in pieces and an opaque option grouping, never procurement data.
create function public._supply_choices(pid bigint) returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_object_agg(option_key,jsonb_build_object('validUntil',valid_until,'status',case
 when availability='discontinued' then 'discontinued' when availability='temporary' then 'temporary'
 when availability='depleted' then 'out' when order_policy='blocked' then 'temporary' when valid_until<=now() then 'request'
 when order_policy='immediate' then case when available_units>0 then 'stock' else 'out' end
 when order_policy='conditional' then 'order' else 'request' end,
 'limit',case when valid_until<=now() then 0 when order_policy='immediate' then least(available_units,online_limit)
 when order_policy='conditional' then online_limit else 0 end))
 from public.product_supply_policies where product_id=pid
$$;

create function public._record_supply_line() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare pol public.product_supply_policies; pid bigint:=(new.product_snapshot->>'id')::bigint;
 pieces bigint:=new.quantity::bigint*coalesce((new.set_option->>'unitsPerSet')::integer,1); quoted boolean; total bigint; physical boolean;
begin
 select * into pol from public.product_supply_policies where product_id=pid and option_key in ('',coalesce(new.set_option->>'id','')) order by option_key desc limit 1 for update;
 if not found then return new;end if;
 if not exists(select from public.products where id=pid and (jsonb_array_length(coalesce(set_options,'[]'))=0 and new.set_option is null or exists(select from jsonb_array_elements(set_options) opt where opt->>'id'=new.set_option->>'id' and (opt->>'unitsPerSet')::integer=(new.set_option->>'unitsPerSet')::integer and (opt->>'unitsPerSet')::integer>0))) then raise exception 'SUPPLY_OPTION_MISMATCH';end if;
 select rfq_quotation_id is not null into quoted from public.orders where id=new.order_id;
 if pol.order_policy='blocked' or (pol.valid_until<=now()) or (not quoted and pol.order_policy not in ('conditional','immediate')) then raise exception 'SUPPLY_CONFIRMATION_REQUIRED'; end if;
 physical:=pol.availability='physical';
 if not quoted and pol.online_limit is not null then
  select coalesce(sum(a.units),0)+pieces into total from public.order_supply_allocations a join public.order_items i on i.id=a.order_item_id where i.order_id=new.order_id and a.product_id=pid and a.option_key=pol.option_key;
  if total>pol.online_limit then raise exception 'ONLINE_LIMIT_EXCEEDED';end if;
 end if;
 if physical then
  update public.product_supply_policies set available_units=available_units-pieces,revision=revision+1,updated_at=now()
  where product_id=pid and option_key=pol.option_key and available_units>=pieces;
  if not found then raise exception 'INSUFFICIENT_STOCK:%',pid; end if;
 end if;
 insert into public.order_supply_allocations(order_item_id,product_id,option_key,policy_revision,basis,units,confirmed_units,state)
 values(new.id,pid,pol.option_key,pol.revision,case when physical then 'physical' else 'external' end,pieces,
 case when physical or quoted then pieces else 0 end,case when physical or quoted then 'confirmed' else 'pending' end);
 return new;
end$$;
create trigger record_supply_line after insert on public.order_items for each row execute function public._record_supply_line();

create function public._release_supply_line(item_id bigint,pid bigint,pieces integer) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare a public.order_supply_allocations;
begin
 select * into a from public.order_supply_allocations where order_item_id=item_id for update;
 if not found then update public.products set stock=stock+pieces where id=pid;return;end if;
 if a.released_units is not null then return;end if;
 if pieces<0 or pieces>a.units or pid<>a.product_id then raise exception 'INVALID_RELEASE';end if;
 if a.basis='physical' and pieces>0 then
  update public.product_supply_policies set available_units=available_units+pieces,revision=revision+1,updated_at=now()
  where product_id=pid and option_key=a.option_key and available_units is not null;
  if not found then raise exception 'PHYSICAL_POOL_REQUIRED';end if;
 end if;
 update public.order_supply_allocations set released_units=pieces,state='released' where order_item_id=item_id;
end$$;

create function public.product_supply_status(pid bigint) returns text language sql stable security definer set search_path=public,pg_temp as $$
 with states as (select v->>'status' s from jsonb_each(public._supply_choices(pid)) as x(k,v))
 select case when count(*)=0 then (select case when p.status='active' and p.stock>0 and not coalesce('quote-only'=any(p.tags),false) then 'order' else 'request' end from public.products p where p.id=pid) when min(s)=max(s) then min(s)
 when bool_or(s in ('stock','order')) then 'order' else 'request' end from states
$$;
revoke all on function public.product_supply_status(bigint) from public;
grant execute on function public.product_supply_status(bigint) to anon,authenticated,service_role;

create function public._guard_supplier_observation() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.sd_last_checked_at is distinct from old.sd_last_checked_at
  and (new.stock is distinct from old.stock or new.status is distinct from old.status)
  and (old.stock is null or exists(select from public.product_supply_policies where product_id=new.id and option_key=''))
 then raise exception 'SUPPLY_POLICY_CHANGED';end if;
 return new;
end$$;
create trigger guard_supplier_observation before update of sd_last_checked_at on public.products for each row execute function public._guard_supplier_observation();
revoke all on function public._guard_supplier_observation() from public,anon,authenticated;

-- Apply stock-only edits to installed functions; leave downstream financial integrity guards intact.
create function pg_temp.replace_supply_fragment(signature regprocedure,old_text text,new_text text) returns void language plpgsql as $$
declare src text:=pg_get_functiondef(signature);
begin
 if array_length(string_to_array(src,old_text),1)<>2 then raise exception 'SUPPLY_SCHEMA_DRIFT: %',signature;end if;
 execute replace(src,old_text,new_text);
end$$;
select pg_temp.replace_supply_fragment('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $s$v_price := public._price_order(p_items, p_shipping);$s$,
 $s$perform id from public.products where id in (select (x->>'product_id')::bigint from jsonb_array_elements(p_items) x) order by id for update;
  if exists(select from public.products p join jsonb_array_elements(p_items) x on p.id=(x->>'product_id')::bigint where 'quote-only'=any(p.tags)) then raise exception 'SUPPLY_CONFIRMATION_REQUIRED';end if;
  v_price := public._price_order(p_items, p_shipping);$s$);
select pg_temp.replace_supply_fragment('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $s$if p_idempotency_key is not null then
    select * into v_existing$s$,
 $s$if p_idempotency_key is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_member.id::text||':'||p_idempotency_key,0));
    select * into v_existing$s$);
select pg_temp.replace_supply_fragment('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $s$if v_product.stock is null or v_product.stock < (v_line->>'units')::int then
      raise exception 'INSUFFICIENT_STOCK:%', v_product.id;
    end if;
    update public.products set stock = stock - (v_line->>'units')::int where id = v_product.id;$s$,
 $s$if not exists(select from public.product_supply_policies where product_id=v_product.id and option_key='') then
    if v_product.stock is null or v_product.stock < (v_line->>'units')::int then
      raise exception 'INSUFFICIENT_STOCK:%', v_product.id;
    end if;
    update public.products set stock = stock - (v_line->>'units')::int where id = v_product.id;
    end if;$s$);
select pg_temp.replace_supply_fragment('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $s$v_set:=v_set||jsonb_build_object$s$, $s$v_set:=(v_set-'sourcePrice')||jsonb_build_object$s$);
select pg_temp.replace_supply_fragment('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $s$'stock', coalesce(v_product.stock, 0)$s$, $s$'supplyStatus',public.product_supply_status(v_product.id)$s$);
select pg_temp.replace_supply_fragment('public.convert_commercial_rfq(uuid,jsonb)',
 $s$if p.stock is null or p.stock<units then raise exception 'RFQ_INSUFFICIENT_STOCK';end if;
  update public.products set stock=stock-units where id=p.id;$s$,
 $s$if not exists(select from public.product_supply_policies where product_id=p.id and option_key='') then
   if p.stock is null or p.stock<units then raise exception 'RFQ_INSUFFICIENT_STOCK';end if;
   update public.products set stock=stock-units where id=p.id;
  end if;$s$);
select pg_temp.replace_supply_fragment('public.cancel_unpaid_order(text,text)',
 $s$update public.products
      set stock = stock + v_units
      where id = (v_item.product_snapshot->>'id')::int;$s$,
 $s$perform public._release_supply_line(v_item.id,(v_item.product_snapshot->>'id')::bigint,v_units);$s$);
select pg_temp.replace_supply_fragment('public.expire_unpaid_orders(integer)',
 $s$update public.products
        set stock = stock + v_units
        where id = (v_item.product_snapshot->>'id')::int;$s$,
 $s$perform public._release_supply_line(v_item.id,(v_item.product_snapshot->>'id')::bigint,v_units);$s$);
select pg_temp.replace_supply_fragment('public.apply_paypal_webhook_event(jsonb,jsonb)',
 $s$update public.products set stock=stock+units where id=(item.product_snapshot->>'id')::int;$s$,
 $s$perform public._release_supply_line(item.id,(item.product_snapshot->>'id')::bigint,units);$s$);
select pg_temp.replace_supply_fragment('public.smily_set_test_enabled(bigint,boolean)',
 $s$select stock into v_stock from public.products where id=p_product_id;$s$,
 $s$select case when pol.product_id is null then coalesce(p.stock,0)
   when pol.availability='physical' and pol.valid_until>now() then pol.available_units else 0 end into v_stock
   from public.products p left join lateral(select * from public.product_supply_policies where product_id=p.id and option_key in ('','SMILY_TEST_6') order by option_key desc limit 1) pol on true
   where p.id=p_product_id;$s$);
select pg_temp.replace_supply_fragment('public._price_order(jsonb,jsonb)',
 $s$select stock into v_stock from public.products where id=v_rule.product_id;$s$,
 $s$select coalesce((choices->(v_line->>'set_option_id')->>'limit')::integer,(choices->''->>'limit')::integer,p.stock) into v_stock
    from public.products p cross join lateral (select public._supply_choices(p.id) choices) c where p.id=v_rule.product_id;$s$);
revoke all on function public._record_supply_line(),public._release_supply_line(bigint,bigint,integer),public._supply_choices(bigint),public.admin_set_supply_policy(bigint,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.admin_set_supply_policy(bigint,text,bigint,jsonb) to authenticated;
commit;
