begin;
-- Install empty. Only a reviewed staff batch may change existing catalog rows.
create table public.catalog_normalization_runs (
 request_id uuid primary key, actor uuid not null, created_at timestamptz not null default now(),
 preview jsonb not null, applied_ids bigint[] not null
);
alter table public.catalog_normalization_runs enable row level security;
revoke all on public.catalog_normalization_runs from public,anon,authenticated;
grant select on public.catalog_normalization_runs to authenticated;
create policy staff_read on public.catalog_normalization_runs for select to authenticated using ((select public.is_admin()));
alter table public.procurement_enrollments alter column supplier_id drop not null,
 add column normalization_run uuid references public.catalog_normalization_runs,
 add column prior_stock integer,
 add check(supplier_id is not null or (normalization_run is not null and prior_stock is not null));
alter table public.procurement_tasks alter column supplier_id drop not null;
alter table public.orders add column sourcing_payment_state text check(sourcing_payment_state in ('held','released'));

create function public._catalog_normalization_rows(ids bigint[]) returns table(id bigint,stock integer,reason text,fingerprint text,minimum_pack numeric)
language sql stable security definer set search_path=public,pg_temp as $plan$
-- BEGIN read-only catalog classification
 with candidates as materialized (
  select p.* from public.products p where p.id=any(ids)
 ), open_items as (
  select distinct i.product_snapshot->>'id' pid from public.order_items i join public.orders o on o.id=i.order_id
  where o.status is null or o.status not in ('completed','cancelled') or o.payment_capture_inflight or o.payment_review_required or o.dispute_status='open'
 ), open_quotes as (
  select distinct line->>'product_id' pid from public.commercial_quotations q cross join lateral jsonb_array_elements(q.lines) line
  where q.status in ('issued','accepted') and q.expires_at>now() and not exists(select from public.orders o where o.rfq_quotation_id=q.id)
 )
 select p.id,p.stock,case
 when p.stock is distinct from 50 then 'not_50'
 when exists(select from public.smily_price_rules s where s.product_id=p.id)
   or p.jan='4595434919012' then 'named_program'
 when exists(select from public.product_supply_policies policy where policy.product_id=p.id and policy.availability='physical')
   or exists(select from public.supply_condition_heads h join public.supply_condition_records e on e.id=h.current_record_id
     where h.product_id=p.id and e.kind='availability' and e.data->>'basis'='physical') then 'physical_evidence'
 when exists(select from public.product_supply_policies policy where policy.product_id=p.id) then 'individual_policy'
 when exists(select from public.product_supply ps where ps.product_id=p.id) then 'supplier_link'
 when p.status is distinct from 'active' or coalesce('quote-only'=any(p.tags),false)
   or exists(select from public.supply_condition_heads h join public.supply_condition_records e on e.id=h.current_record_id
      where h.product_id=p.id and (e.status='paused' or (e.status='confirmed' and e.kind='availability' and e.valid_until>now() and e.data->>'available_quantity'='0')))
   or (select ch.change_type from public.sd_product_changes ch where ch.product_id=p.id and ch.change_type in ('sold_out','restock','not_trading','missing')
       order by ch.created_at desc,ch.id desc limit 1) in ('sold_out','not_trading','missing') then 'unavailable'
 when exists(select from open_items o where o.pid=p.id::text) or exists(select from open_quotes q where q.pid=p.id::text)
   or exists(select from public.purchase_order_items i join public.purchase_orders po on po.id=i.purchase_order_id where i.product_id=p.id and po.status not in ('received','cancelled'))
   or exists(select from public.order_supply_allocations a where a.product_id=p.id and a.released_units is null)
   then 'open_commitment'
 when p.set_options is not null and jsonb_typeof(p.set_options)<>'array' then 'invalid_options'
 when (coalesce(jsonb_array_length(p.set_options),0)=0 and coalesce(p.wholesale_price,0)<=0)
   or exists(select from jsonb_array_elements(p.set_options) opt where nullif(btrim(opt->>'id'),'') is null
    or coalesce(opt->>'unitsPerSet','') !~ '^[1-9][0-9]{0,8}$' or case when jsonb_typeof(opt->'wholesalePrice')='number' then (opt->>'wholesalePrice')::numeric<=0 else true end)
   or exists(select from jsonb_array_elements(p.set_options) opt group by opt->>'id' having count(*)>1) then 'invalid_options'
 else 'eligible' end,
 md5(jsonb_build_array(p.id,p.stock,p.updated_at,p.brand,p.jan,p.status,p.tags,p.set_options,p.original_price,p.wholesale_price,p.discount)::text),
 coalesce((select min(case when opt->>'unitsPerSet' ~ '^[1-9][0-9]{0,8}$' then (opt->>'unitsPerSet')::numeric end)
   from jsonb_array_elements(case when jsonb_typeof(p.set_options)='array' then p.set_options else '[]' end) opt),1)
 from candidates p order by p.id
-- END read-only catalog classification
$plan$;
revoke all on function public._catalog_normalization_rows(bigint[]) from public,anon,authenticated;

-- Keyset page for review, exact ID set and rule revision for application, durable receipt for transport retries.
create function public.admin_normalize_catalog(p_after bigint default 0,p_preview jsonb default null,p_key uuid default null,p_size integer default 500)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare ids bigint[]; selected bigint[]; cfg public.procurement_rules; plan jsonb; run public.catalog_normalization_runs;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if (p_preview is null)<>(p_key is null) or p_after is null or p_after<0 or p_size is null or p_size not between 1 and 500 then raise exception 'INVALID_PREVIEW';end if;
 perform pg_advisory_xact_lock(739125601);
 select * into cfg from public.procurement_rules where supplier_id is null and brand='' for share;
 if cfg.id is null then raise exception 'GLOBAL_RULE_REQUIRED';end if;
 if p_preview is null then
  select array_agg(id order by id) into ids from (select id from public.products where id>p_after and stock=50 order by id limit p_size) page;
 else
  select * into run from public.catalog_normalization_runs where request_id=p_key;
  if found then
   if run.preview is distinct from p_preview then raise exception 'REQUEST_CONFLICT';end if;
   return jsonb_build_object('applied',cardinality(run.applied_ids),'current',(select count(*) from public.procurement_enrollments where normalization_run=p_key),'key',p_key,'replayed',true);
  end if;
  if jsonb_typeof(p_preview->'rows') is distinct from 'array' or jsonb_array_length(p_preview->'rows') not between 1 and 500 then raise exception 'INVALID_PREVIEW';end if;
  select array_agg((x->>'id')::bigint order by (x->>'id')::bigint) into ids from jsonb_array_elements(p_preview->'rows') x;
  perform id from public.products where id=any(ids) order by id for update;
 end if;
 select jsonb_build_object('rule',cfg.id,'revision',cfg.revision,'policy',cfg.order_policy,'limit',cfg.online_limit,'days',cfg.review_days,
  'rows',coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('customer_status',case when r.reason<>'eligible' then null
     when cfg.order_policy='blocked' then 'temporary' when cfg.order_policy='conditional' and cfg.online_limit>=r.minimum_pack then 'order' else 'request' end) order by r.id),'[]'::jsonb)),
  coalesce(array_agg(r.id order by r.id) filter(where r.reason='eligible'),'{}'::bigint[]) into plan,selected from public._catalog_normalization_rows(ids) r;
 if p_preview is null then return plan;end if;
 if plan is distinct from p_preview then raise exception 'STALE_PREVIEW';end if;
 insert into public.catalog_normalization_runs(request_id,actor,preview,applied_ids) values(p_key,auth.uid(),plan,selected);
 insert into public.product_supply_policies(product_id,supply_type,availability,order_policy,evidence)
  select id,'unknown','unknown','request','Owner-approved legacy catalog normalization' from unnest(selected) as target(id);
 insert into public.procurement_enrollments(product_id,supplier_id,policy_revision,normalization_run,prior_stock)
  select p.id,null,1,p_key,p.stock from public.products p where p.id=any(selected);
 update public.products set stock=null where id=any(selected);
 return jsonb_build_object('applied',cardinality(selected),'current',cardinality(selected),'key',p_key,'replayed',false);
end$$;

-- Only unused, untouched anchors can revert. Restore the archived legacy value in the same transaction.
create function public.admin_rollback_catalog(p_key uuid) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare e public.procurement_enrollments; restored integer:=0; held bigint[]:='{}';
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 perform pg_advisory_xact_lock(739125601);
 if not exists(select from public.catalog_normalization_runs where request_id=p_key) then raise exception 'RUN_NOT_FOUND';end if;
 for e in select en.* from public.procurement_enrollments en join public.products p on p.id=en.product_id
   where en.normalization_run=p_key order by p.id for update of p,en loop
  begin
   perform public.admin_revert_unused_supply(e.product_id,'',e.policy_revision);
   restored:=restored+1;
  exception when raise_exception then
   if sqlerrm<>'RECONCILIATION_REQUIRED' then raise;end if;
   held:=array_append(held,e.product_id);
  end;
 end loop;
 insert into public.procurement_events(action,details) values('catalog_rollback',jsonb_build_object('key',p_key,'restored',restored,'protected',held));
 return jsonb_build_object('restored',restored,'protected',held);
end$$;

create function pg_temp.catalog_patch(sig regprocedure, needle text, replacement text) returns void language plpgsql as $$
declare src text:=pg_get_functiondef(sig);
begin
 if array_length(string_to_array(src,needle),1)<>2 then raise exception 'CATALOG_SOURCE_DRIFT: %',sig;end if;
 execute replace(src,needle,replacement);
end$$;

select pg_temp.catalog_patch('public.admin_revert_unused_supply(bigint,text,bigint)',
 'declare prev public.product_supply_policies;', 'declare prev public.product_supply_policies; legacy_stock integer;');
select pg_temp.catalog_patch('public.admin_revert_unused_supply(bigint,text,bigint)',
 'delete from public.product_supply_policies', $replace$
 if exists(select from public.procurement_enrollments where product_id=pid and normalization_run is not null and opt='') then
  if prev.revision<>1 or (select stock is not null from public.products where id=pid)
    or exists(select from public.product_supply where product_id=pid)
    or exists(select from public.product_supply_policies where product_id=pid and option_key<>'')
    or exists(select from public.order_supply_allocations where product_id=pid)
    or exists(select from public.purchase_order_items i join public.purchase_orders po on po.id=i.purchase_order_id where i.product_id=pid and po.status not in ('received','cancelled'))
    or exists(select from public.commercial_quotations q cross join lateral jsonb_array_elements(q.lines) line where line->>'product_id'=pid::text and q.status in ('issued','accepted') and q.expires_at>now())
    or exists(select from public.sd_product_changes ch where ch.product_id=pid and ch.change_type in ('sold_out','not_trading','missing') and ch.created_at>=(select created_at from public.catalog_normalization_runs where request_id=(select normalization_run from public.procurement_enrollments where product_id=pid)))
    or exists(select from public.products p where p.id=pid and (p.status is distinct from 'active' or 'quote-only'=any(p.tags)))
    or exists(select from public.supply_condition_heads h join public.supply_condition_records s on s.id=h.current_record_id
      where h.product_id=pid and s.kind='availability' and s.status='confirmed' and s.valid_until>now() and s.data->>'available_quantity'='0')
    or public._procurement_manual_review(pid)
    or exists(select from public.procurement_enrollments e where e.product_id=pid and e.policy_revision<>prev.revision)
    then raise exception 'RECONCILIATION_REQUIRED';end if;
  select prior_stock into legacy_stock from public.procurement_enrollments where product_id=pid;
 end if;
 delete from public.product_supply_policies$replace$);
select pg_temp.catalog_patch('public.admin_revert_unused_supply(bigint,text,bigint)',
 'insert into public.product_supply_history', 'if legacy_stock is not null then update public.products set stock=legacy_stock where id=pid;end if;
 insert into public.product_supply_history');
create function public._keep_legacy_stock_unknown() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if exists(select from public.procurement_enrollments where product_id=new.id and normalization_run is not null) then
   raise exception 'USE_VERIFIED_SUPPLY_POLICY';
 end if;
 return new;
end$$;
revoke all on function public._keep_legacy_stock_unknown() from public,anon,authenticated;
create trigger guard_normalized_stock before update of stock on public.products for each row
 when (new.stock is not null and new.stock is distinct from old.stock) execute function public._keep_legacy_stock_unknown();

select pg_temp.catalog_patch('public._effective_supply(public.product_supply_policies)',
 'select r.* into selected', $replace$
 if link.supplier_id is null then
  select * into selected from public._procurement_rule(null,null);
  p.order_policy:=coalesce(selected.order_policy,'request');p.online_limit:=selected.online_limit;
  return p;
 end if;
 select r.* into selected$replace$);
-- A shared conditional pool can only offer online ordering if a whole unoverridden pack fits.
select pg_temp.catalog_patch('public._supply_choices(bigint)',
 $old$when order_policy='conditional' then 'order'$old$, $new$when order_policy='conditional' then case
  when exists(select from public.procurement_enrollments e where e.product_id=pid and e.normalization_run is not null)
  and exists(select from public.products p where p.id=pid and jsonb_typeof(p.set_options)='array' and jsonb_array_length(p.set_options)>0)
  and not exists(select from public.products p cross join lateral jsonb_array_elements(p.set_options) opt
    where p.id=pid and (opt->>'id'=effective.option_key or (effective.option_key='' and not exists(
      select from public.product_supply_policies separate where separate.product_id=pid and separate.option_key=opt->>'id')))
    and case when opt->>'unitsPerSet' ~ '^[1-9][0-9]{0,8}$' then (opt->>'unitsPerSet')::numeric<=effective.online_limit else false end)
  then 'request' else 'order' end$new$);
-- Count normalized rows when previewing a global rule edit.
select pg_temp.catalog_patch('public.admin_procurement_rule(uuid,text,integer,text,integer,bigint,boolean,text,integer)',
 $old$join public.product_supply ps on ps.product_id=e.product_id and ps.supplier_id=e.supplier_id
 join public.suppliers s on s.id=e.supplier_id and s.status<>'paused'
 where$old$,
 $new$left join public.product_supply ps on ps.product_id=e.product_id and ps.supplier_id=e.supplier_id
 left join public.suppliers s on s.id=ps.supplier_id and s.status<>'paused'
 where (e.supplier_id is null or s.id is not null) and$new$);
-- NULL is an unresolved source only; a positive award must cite a real linked supplier and its confirmation.
select pg_temp.catalog_patch('public._new_procurement_task()',
 'if not exists(select from public.product_supply ps','if e.supplier_id is not null and not exists(select from public.product_supply ps');
select pg_temp.catalog_patch('public._new_procurement_task()', 'select brand into b', 'select coalesce(brand,'''') into b');
select pg_temp.catalog_patch('public.admin_allocate_procurement(bigint,bigint,text,bigint,bigint,text,text,text)',
 'if additional<0 then',$new$if task.supplier_id is null and additional>0 then
  select s.id into task.supplier_id from public.product_supply ps join public.suppliers s on s.id=ps.supplier_id
    where ps.product_id=a.product_id and not s.is_internal and s.status<>'paused' for share of ps,s;
  if not found then raise exception 'VERIFIED_SUPPLIER_LINK_REQUIRED';end if;
  update public.procurement_tasks set supplier_id=task.supplier_id where item_id=item;
 end if;
 if additional<0 then
  update public.orders o set sourcing_payment_state='held',payment_due_at=null from public.order_items i
    where i.id=item and i.order_id=o.id and o.sourcing_payment_state='released' and o.payment_status='unpaid' and coalesce(o.paid_amount,0)=0;
 $new$);
select pg_temp.catalog_patch('public.admin_procurement_work(bigint)','join public.suppliers s on s.id=t.supplier_id','left join public.suppliers s on s.id=t.supplier_id');
select pg_temp.catalog_patch('public.admin_procurement_work(bigint)','i.order_id,o.payment_status,d.choice','i.order_id,o.payment_status,o.sourcing_payment_state,d.choice');

create function public._requires_sourcing_confirmation(items jsonb) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from jsonb_array_elements(items) line join public.procurement_enrollments e on e.product_id=(line->>'product_id')::bigint
  join lateral (select p.availability from public.product_supply_policies p where p.product_id=e.product_id
    and p.option_key in ('',coalesce(line->>'set_option_id','')) order by p.option_key desc limit 1) chosen on true
  where e.normalization_run is not null and chosen.availability<>'physical')
$$;
revoke all on function public._requires_sourcing_confirmation(jsonb) from public,anon,authenticated;
select pg_temp.catalog_patch('public.quote_order(jsonb,jsonb)', 'return priced||jsonb_build_object(', 'return priced||jsonb_build_object(''confirm_before_payment'',public._requires_sourcing_confirmation(priced->''lines''),');
select pg_temp.catalog_patch('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $old$if v_member.status <> 'approved' then$old$, $new$if v_member.status is distinct from 'approved' then$new$);
select pg_temp.catalog_patch('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $old$if p_payment_method not in ('bank_transfer','paypal')$old$, $new$if p_payment_method is null or p_payment_method not in ('bank_transfer','paypal','supply_request')$new$);
select pg_temp.catalog_patch('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 'if v_existing.id is not null then', $new$if v_existing.id is not null then
   if (v_existing.sourcing_payment_state is not null) is distinct from (p_payment_method='supply_request') then raise exception 'SUPPLY_PAYMENT_POLICY_CHANGED';end if;$new$);
select pg_temp.catalog_patch('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 'v_price := public._price_order(p_items, p_shipping);',$new$v_price := public._price_order(p_items, p_shipping);
 if public._requires_sourcing_confirmation(v_price->'lines') is distinct from (p_payment_method='supply_request') then raise exception 'SUPPLY_PAYMENT_POLICY_CHANGED';end if;$new$);
select pg_temp.catalog_patch('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 'payment_method, payment_status, payment_provider, idempotency_key, payment_due_at,',
 'sourcing_payment_state, payment_method, payment_status, payment_provider, idempotency_key, payment_due_at,');
select pg_temp.catalog_patch('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $old$p_payment_method, 'unpaid',$old$, $new$case when p_payment_method='supply_request' then 'held' end, case when p_payment_method='supply_request' then 'bank_transfer' else p_payment_method end, 'unpaid',$new$);
select pg_temp.catalog_patch('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $old$'payment_due_at',  v_due_at,$old$,$new$'sourcing_payment_state',case when p_payment_method='supply_request' then 'held' end,'payment_due_at',  v_due_at,$new$);
select pg_temp.catalog_patch('public.place_order(jsonb,jsonb,text,text,text,text,numeric,text)',
 $old$'payment_due_at', v_existing.payment_due_at,$old$,$new$'sourcing_payment_state',v_existing.sourcing_payment_state,'payment_due_at', v_existing.payment_due_at,$new$);

-- Release is a staff decision after full availability at the original terms. Partial terms use the existing consent/quotation flow.
create function public._sourcing_ready(oid text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from public.order_items i join public.procurement_tasks t on t.item_id=i.id where i.order_id=oid)
 and not exists(select from public.order_items i join public.order_supply_allocations a on a.order_item_id=i.id
   where i.order_id=oid and (a.state<>'confirmed' or a.confirmed_units<>a.units or a.released_units is not null
   or exists(select from public.procurement_decisions d where d.item_id=i.id and d.choice in ('cancel','quote'))))
$$;
create function public.admin_release_sourcing_payment(oid text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.orders;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 select * into strict o from public.orders where id=oid for update;
 if o.sourcing_payment_state='released' then return;end if;
 if o.sourcing_payment_state is distinct from 'held' or o.status<>'pending' or o.payment_status<>'unpaid' or not public._sourcing_ready(oid) then raise exception 'SUPPLY_NOT_CONFIRMED';end if;
 update public.orders set sourcing_payment_state='released',payment_due_at=now()+interval '7 days' where id=oid;
 insert into public.procurement_events(action,details) values('sourcing_payment_release',jsonb_build_object('order',oid));
end$$;
create function public._guard_sourcing_payment() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if old.sourcing_payment_state is not null then
  if new.sourcing_payment_state is null or (new.sourcing_payment_state='held' and (new.payment_due_at is not null or new.payment_status='paid' or coalesce(new.paid_amount,0)>0))
    or (new.sourcing_payment_state='released' and (old.sourcing_payment_state='held' or new.payment_status='paid' and old.payment_status<>'paid' or coalesce(new.paid_amount,0)>coalesce(old.paid_amount,0)) and not public._sourcing_ready(old.id))
    then raise exception 'SUPPLY_NOT_CONFIRMED';end if;
 end if;
 return new;
end$$;
create trigger guard_catalog_payment before update on public.orders for each row when(old.sourcing_payment_state is not null) execute function public._guard_sourcing_payment();
revoke all on function public.admin_normalize_catalog(bigint,jsonb,uuid,integer),public.admin_rollback_catalog(uuid),public._sourcing_ready(text),public.admin_release_sourcing_payment(text),public._guard_sourcing_payment() from public,anon,authenticated;
grant execute on function public.admin_normalize_catalog(bigint,jsonb,uuid,integer),public.admin_rollback_catalog(uuid),public.admin_release_sourcing_payment(text) to authenticated;
-- Older installations also have permissive owner policies. Apply the same approval gate across all cart paths.
create policy cart_approved_owner_guard on public.cart_items as restrictive for all to authenticated
 using(exists(select from public.members m where m.id=member_id and m.auth_id=auth.uid() and (m.status='approved' or m.is_admin)))
 with check(exists(select from public.members m where m.id=member_id and m.auth_id=auth.uid() and (m.status='approved' or m.is_admin)));
-- Overlay only current supply for products already in this member's cart. Historical prices and packs stay intact.
create function public.member_cart_supply() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce(jsonb_object_agg(pid,public._supply_choices(pid)),'{}') from (
   select distinct c.product_id pid from public.cart_items c join public.members m on m.id=c.member_id
   where m.auth_id=auth.uid() and m.status='approved'
   and exists(select from public.product_supply_policies p where p.product_id=c.product_id)
 ) own_items
$$;
revoke all on function public.member_cart_supply() from public,anon,authenticated;
grant execute on function public.member_cart_supply() to authenticated;
commit;
