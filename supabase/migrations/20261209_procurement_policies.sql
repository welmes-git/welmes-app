begin;
-- No production supplier, SKU, or operating limit is enrolled by installing this schema.
alter table public.products alter column stock drop default;
alter table public.product_supply alter column cost_price drop not null;
alter table public.suppliers alter column payment_terms set default '未確認';
-- Unpriced mappings are usable for confirmation. Issuing a purchase order requires reviewed cost.
do $$declare src text:=pg_get_functiondef('public.generate_purchase_orders(text)'::regprocedure);
 needle text:='if order_status is null then';
begin
 if array_length(string_to_array(src,needle),1)<>2 then raise exception 'PURCHASE_ORDER_SCHEMA_DRIFT';end if;
 execute replace(src,needle,$fragment$if exists(select from public.order_items i join public.product_supply ps on ps.product_id=(i.product_snapshot->>'id')::bigint
  join public.suppliers s on s.id=ps.supplier_id where i.order_id=p_order_id and not s.is_internal and ps.cost_price is null) then raise exception 'SUPPLIER_COST_REQUIRED';end if;
 $fragment$||needle);
end$$;
create function public.admin_link_procurement_products(sid uuid, ids bigint[]) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare pid bigint;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if sid is null or ids is null or cardinality(ids) not between 1 and 6000 or array_position(ids,null) is not null then raise exception 'INVALID_SELECTION';end if;
 for pid in select distinct unnest(ids) order by 1 loop
  perform id from public.products where id=pid for update;
  insert into public.product_supply(product_id,supplier_id,cost_price) values(pid,sid,null)
  on conflict(product_id) do update set supplier_id=excluded.supplier_id,cost_price=null,updated_at=now()
    where product_supply.supplier_id<>excluded.supplier_id;
 end loop;
end$$;
revoke all on function public.admin_link_procurement_products(uuid,bigint[]) from public,anon,authenticated;
grant execute on function public.admin_link_procurement_products(uuid,bigint[]) to authenticated;

create table public.procurement_rules (
 id bigint generated always as identity primary key,
 supplier_id uuid references public.suppliers,
 brand text not null default '',
 online_limit integer not null check (online_limit > 0),
 order_policy text not null check (order_policy in ('conditional','request','quote','approval','blocked')),
 review_days integer not null check (review_days between 1 and 30),
 refresh_days integer check(refresh_days between 1 and 365),
 revision bigint not null default 1,
 check (supplier_id is not null or brand=''),
 unique nulls not distinct (supplier_id,brand)
);
create table public.procurement_enrollments (
 product_id bigint primary key,
 option_key text not null default '' check (option_key=''),
 supplier_id uuid not null references public.suppliers,
 policy_revision bigint not null,
 foreign key (product_id,option_key) references public.product_supply_policies on delete cascade
);
create index procurement_enrollments_supplier on public.procurement_enrollments(supplier_id,product_id);
create table public.procurement_events (
 id bigint generated always as identity primary key, created_at timestamptz not null default now(),
 actor uuid default auth.uid(), action text not null, details jsonb not null
);
do $$declare t text;begin
 foreach t in array array['procurement_rules','procurement_enrollments','procurement_events'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy staff_read on public.%I for select to authenticated using ((select public.is_admin()))',t);
 end loop;
end$$;

create function public._procurement_rule(sid uuid, product_brand text) returns setof public.procurement_rules
language sql stable security definer set search_path=public,pg_temp as $$
 select * from public.procurement_rules r where (r.supplier_id is null or r.supplier_id=sid)
 and (r.brand='' or r.brand=product_brand) order by (r.supplier_id is not null) desc,(r.brand<>'') desc limit 1
$$;

create function public._effective_supply(p public.product_supply_policies) returns public.product_supply_policies
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare link public.procurement_enrollments; selected public.procurement_rules;
begin
 if p.option_key<>'' then return p; end if;
 select * into link from public.procurement_enrollments where product_id=p.product_id and policy_revision=p.revision;
 if not found then return p; end if;
 select r.* into selected from public.product_supply ps join public.suppliers s on s.id=ps.supplier_id
 join public.products item on item.id=ps.product_id cross join lateral public._procurement_rule(s.id,item.brand) r
 where ps.product_id=p.product_id and s.id=link.supplier_id and not s.is_internal and s.status<>'paused';
 p.order_policy:=coalesce(selected.order_policy,'request');
 p.online_limit:=selected.online_limit;
 return p;
end$$;

create function public._procurement_sku_cap(pid bigint) returns integer language sql stable security definer set search_path=public,pg_temp as $$
 select eff.online_limit from public.procurement_enrollments e join public.product_supply_policies pol on pol.product_id=e.product_id and pol.option_key=''
 cross join lateral public._effective_supply(pol) eff where e.product_id=pid and eff.order_policy='conditional'
 and exists(select from public.product_supply_policies opt where opt.product_id=pid and opt.option_key<>'')
$$;
revoke all on function public._procurement_sku_cap(bigint) from public,anon,authenticated;

do $$declare src text; old_fragment text;
begin
 src:=pg_get_functiondef('public._record_supply_line()'::regprocedure);
 old_fragment:='if not found then return new;end if;';
 if array_length(string_to_array(src,old_fragment),1)<>2 then raise exception 'ALLOCATION_SCHEMA_DRIFT';end if;
 src:=replace(src,old_fragment,old_fragment||' pol:=public._effective_supply(pol);');
 old_fragment:='physical:=pol.availability=';
 if array_length(string_to_array(src,old_fragment),1)<>2 then raise exception 'SKU_SUM_DRIFT';end if;
 execute replace(src,old_fragment,$frag$if not quoted and public._procurement_sku_cap(pid) < pieces+(
   select coalesce(sum(a.units),0) from public.order_supply_allocations a join public.order_items i on i.id=a.order_item_id where i.order_id=new.order_id and a.product_id=pid)
   then raise exception 'ONLINE_LIMIT_EXCEEDED';end if;
 $frag$||old_fragment);
 src:=pg_get_functiondef('public._supply_choices(bigint)'::regprocedure);
 old_fragment:='from public.product_supply_policies where product_id=pid';
 if array_length(string_to_array(src,old_fragment),1)<>2 then raise exception 'CATALOG_SCHEMA_DRIFT';end if;
 src:=replace(src,'else 0 end))','else 0 end)||jsonb_strip_nulls(jsonb_build_object(''skuLimit'',public._procurement_sku_cap(pid))))');
 execute replace(src,old_fragment,'from (select eff.* from public.product_supply_policies p cross join lateral public._effective_supply(p) eff where p.product_id=pid) effective');
 src:=pg_get_functiondef('public.add_cart_batch(uuid,jsonb)'::regprocedure);
 old_fragment:='select * from public.product_supply_policies where product_id=p.id and option_key in';
 if array_length(string_to_array(src,old_fragment),1)<>2 then raise exception 'CART_SUPPLY_SCHEMA_DRIFT';end if;
 src:=replace(src,old_fragment,'select eff.* from public.product_supply_policies anchor cross join lateral public._effective_supply(anchor) eff where anchor.product_id=p.id and eff.option_key in');
 old_fragment:='order by option_key desc limit 1) pol';
 src:=replace(src,old_fragment,'order by eff.option_key desc limit 1) pol');
 old_fragment:='select from lines group by';
 if array_length(string_to_array(src,old_fragment),1)<>2 then raise exception 'CART_SUM_DRIFT';end if;
 execute replace(src,old_fragment,'select from lines group by id having sum(quantity::bigint*pack)>public._procurement_sku_cap(id) union all select from lines group by');
 src:=pg_get_functiondef('public.admin_supply_queue(text,text,text,text,bigint)'::regprocedure);
 old_fragment:='left join public.product_supply_policies s on s.product_id=p.id and s.option_key=''''';
 if array_length(string_to_array(src,old_fragment),1)<>2 then raise exception 'STAFF_QUEUE_SCHEMA_DRIFT';end if;
 execute replace(src,old_fragment,'left join lateral (select eff.* from public.product_supply_policies anchor cross join lateral public._effective_supply(anchor) eff where anchor.product_id=p.id and anchor.option_key='''') s on true');
end$$;

create function public.admin_procurement_brands(sid uuid) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(grouped) order by brand),'[]') into result from
 (select p.brand,count(*) products from public.products p join public.product_supply ps on ps.product_id=p.id where ps.supplier_id=sid and nullif(trim(p.brand),'') is not null group by p.brand) grouped;
 return result;
end$$;
revoke all on function public.admin_procurement_brands(uuid) from public,anon,authenticated;
grant execute on function public.admin_procurement_brands(uuid) to authenticated;

-- Checkout also handles carts saved before enrollment. Return the current disclosure with the canonical price.
create or replace function public.quote_order(p_items jsonb,p_shipping jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare priced jsonb;
begin
 if not public.catalog_can_see_prices() then raise exception 'MEMBER_NOT_APPROVED';end if;
 priced:=public._price_order(p_items,p_shipping);
 return priced||jsonb_build_object('conditional_supply',exists(
  select from jsonb_array_elements(priced->'lines') l cross join lateral (
    select eff.order_policy from public.product_supply_policies pol cross join lateral public._effective_supply(pol) eff
    where pol.product_id=(l->>'product_id')::bigint and pol.option_key in ('',coalesce(l->>'set_option_id','')) order by pol.option_key desc limit 1
  ) policy where policy.order_policy='conditional'));
end$$;

-- Saving a rule changes the effective policy only for enrolled and still inherited rows.
create function public.admin_procurement_rule(sid uuid, brand_name text, cap integer, policy text, days integer, expected bigint, apply_change boolean, approved_preview text default null, refresh integer default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare prev public.procurement_rules; saved public.procurement_rules; affected integer; stamp text; b text:=btrim(brand_name);
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if b is null or length(b)>200 or (sid is null and b<>'') or cap is null or cap<1 or policy is null or policy not in ('conditional','request','quote','approval','blocked') or days is null or days not between 1 and 30 or refresh not between 1 and 365 then raise exception 'INVALID_RULE';end if;
 perform pg_advisory_xact_lock(739125601);
 select * into prev from public.procurement_rules where supplier_id is not distinct from sid and brand=b for update;
 if expected is distinct from coalesce(prev.revision,0) then raise exception 'STALE_RULE';end if;
 select count(*),md5(jsonb_build_array(sid,b,cap,policy,days,refresh,expected,coalesce(jsonb_agg(jsonb_build_array(e.product_id,pol.revision) order by e.product_id),'[]'))::text) into affected,stamp from public.procurement_enrollments e join public.products p on p.id=e.product_id
 join public.product_supply_policies pol on pol.product_id=e.product_id and pol.option_key='' and pol.revision=e.policy_revision
 join public.product_supply ps on ps.product_id=e.product_id and ps.supplier_id=e.supplier_id
 join public.suppliers s on s.id=e.supplier_id and s.status<>'paused'
 where (sid is null or e.supplier_id=sid) and (b='' or p.brand=b)
 and not exists(select from public.procurement_rules r where r.supplier_id=e.supplier_id and
 ((sid is null and (r.brand='' or r.brand=p.brand)) or (b='' and r.brand<>'' and r.brand=p.brand)));
 if apply_change then
  if approved_preview is distinct from stamp then raise exception 'STALE_PREVIEW';end if;
  insert into public.procurement_rules(supplier_id,brand,online_limit,order_policy,review_days,refresh_days) values(sid,b,cap,policy,days,refresh)
  on conflict(supplier_id,brand) do update set online_limit=excluded.online_limit,order_policy=excluded.order_policy,
   review_days=excluded.review_days,refresh_days=excluded.refresh_days,revision=procurement_rules.revision+1 returning * into saved;
  insert into public.procurement_events(action,details) values('rule',jsonb_build_object('before',to_jsonb(prev),'after',to_jsonb(saved),'affected',affected));
 end if;
 return jsonb_build_object('stamp',stamp,'affected',affected,'previous',to_jsonb(prev),'revision',coalesce(saved.revision,prev.revision,0));
end$$;

create function public._procurement_manual_review(pid bigint) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from public.supply_condition_heads h join public.supply_condition_records r on r.id=h.current_record_id
  where h.product_id=pid and h.kind='availability' and (r.data->>'basis'='physical' or r.status='paused'))
 or exists(select from public.smily_price_rules sr where sr.product_id=pid and sr.test_enabled)
$$;
revoke all on function public._procurement_manual_review(bigint) from public,anon,authenticated;

create function public._enroll_procurement(pid bigint, sid uuid, r public.procurement_rules, reason text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 -- The anchor has a safe fallback. The active limits come from the current rule.
 insert into public.product_supply_policies(product_id,supply_type,availability,order_policy,evidence)
 values(pid,'sourcing','unknown','request',reason);
 insert into public.procurement_enrollments(product_id,supplier_id,policy_revision) values(pid,sid,1);
 insert into public.procurement_events(action,details) values('enroll',jsonb_build_object('product',pid,'supplier',sid,'rule',r.id,'revision',r.revision,'reason',reason));
end$$;

create function public.admin_procurement_enroll(sid uuid, brand_name text, ids bigint[], approved_rows jsonb default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare item record; plan jsonb:='[]'; decision text; selected public.procurement_rules;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if ids is not null and (cardinality(ids) not between 1 and 500 or array_position(ids,null) is not null) then raise exception 'INVALID_SELECTION';end if;
 perform pg_advisory_xact_lock(739125601);
 for item in select p.id,p.brand,p.name,p.stock,p.updated_at,p.status,p.tags,s.status supplier_status,s.is_internal
   from public.product_supply ps join public.suppliers s on s.id=ps.supplier_id join public.products p on p.id=ps.product_id
   where ps.supplier_id=sid and (coalesce(brand_name,'')='' or p.brand=brand_name) and (ids is null or p.id=any(ids))
   order by p.id limit 501 for update of p,ps,s loop
  select * into selected from public._procurement_rule(sid,item.brand);
  decision:=case when exists(select from public.product_supply_policies where product_id=item.id) then 'protected'
   when public._procurement_manual_review(item.id) then 'review'
   when selected.id is null or item.is_internal or item.supplier_status='paused' or item.status<>'active' or 'quote-only'=any(item.tags) then 'review'
   else 'eligible' end;
  plan:=plan||jsonb_build_array(jsonb_build_object('id',item.id,'brand',item.brand,'name',item.name,'prior_stock',item.stock,
   'updated',item.updated_at,'decision',decision,'rule',selected.id,'revision',selected.revision,'cap',selected.online_limit,'policy',selected.order_policy,'scope',case when selected.id is null then null when selected.brand<>'' then 'brand' when selected.supplier_id is not null then 'supplier' else 'global' end,
   'effective',(select jsonb_build_object('cap',eff.online_limit,'policy',eff.order_policy,'scope',case when e.policy_revision=pol.revision then 'inherited' else 'product' end)
     from public.product_supply_policies pol cross join lateral public._effective_supply(pol) eff left join public.procurement_enrollments e on e.product_id=pol.product_id
     where pol.product_id=item.id and pol.option_key='')));
 end loop;
 if jsonb_array_length(plan)>500 then raise exception 'NARROW_SELECTION';end if;
 if ids is not null and jsonb_array_length(plan)<>cardinality(ids) then raise exception 'SUPPLIER_LINK_MISMATCH';end if;
 if approved_rows is not null then
  if approved_rows<>plan then raise exception 'STALE_PREVIEW';end if;
  for item in select (row->>'id')::bigint id,(row->>'rule')::bigint rule from jsonb_array_elements(plan) row where row->>'decision'='eligible' loop
   select * into strict selected from public.procurement_rules where id=item.rule;
   perform public._enroll_procurement(item.id,sid,selected,'Staff-approved external supplier enrollment');
  end loop;
 end if;
 return plan;
end$$;

-- A new cost/supplier link is explicit procurement evidence. Opt-in supplier/brand rules
-- are required for automatic enrollment and explicit stock or policies are protected.
create function public._inherit_new_supplier_link() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare p public.products; r public.procurement_rules;
begin
 select * into strict p from public.products where id=new.product_id for update;
 select * into r from public._procurement_rule(new.supplier_id,p.brand);
 if p.stock is null and p.status='active' and not coalesce('quote-only'=any(p.tags),false) and r.supplier_id=new.supplier_id
 and exists(select from public.suppliers where id=new.supplier_id and status<>'paused' and not is_internal)
 and not public._procurement_manual_review(p.id) and not exists(select from public.product_supply_policies where product_id=p.id) then
  perform public._enroll_procurement(p.id,new.supplier_id,r,'New verified supplier link and scoped rule');
 end if;
 return new;
end$$;
create function public._audit_procurement_supplier() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare before_row jsonb; after_row jsonb;
begin
 if tg_op<>'INSERT' then before_row:=to_jsonb(old);end if;
 if tg_op<>'DELETE' then after_row:=to_jsonb(new);end if;
 -- Keep the source identity and operating fields for audit. Bank credentials and contact details stay solely in the supplier record.
 if tg_table_name='suppliers' then
  select jsonb_object_agg(k,v) into before_row from jsonb_each(before_row) o(k,v) where k in ('id','name','status','notes');
  select jsonb_object_agg(k,v) into after_row from jsonb_each(after_row) o(k,v) where k in ('id','name','status','notes');
 end if;
 if before_row is distinct from after_row then insert into public.procurement_events(action,details) values(tg_table_name,jsonb_build_object('before',before_row,'after',after_row));end if;
 return null;
end$$;
revoke all on function public._audit_procurement_supplier() from public,anon,authenticated;
create trigger audit_procurement_supplier after insert or update or delete on public.suppliers for each row execute function public._audit_procurement_supplier();
create trigger audit_procurement_link after insert or update or delete on public.product_supply for each row execute function public._audit_procurement_supplier();
create trigger inherit_new_supplier_link after insert on public.product_supply for each row execute function public._inherit_new_supplier_link();

revoke all on function public._effective_supply(public.product_supply_policies),public._procurement_rule(uuid,text),
 public._enroll_procurement(bigint,uuid,public.procurement_rules,text),public._inherit_new_supplier_link(),
 public.admin_procurement_rule(uuid,text,integer,text,integer,bigint,boolean,text,integer),public.admin_procurement_enroll(uuid,text,bigint[],jsonb) from public,anon,authenticated;
grant execute on function public.admin_procurement_rule(uuid,text,integer,text,integer,bigint,boolean,text,integer),
 public.admin_procurement_enroll(uuid,text,bigint[],jsonb) to authenticated;
commit;
