begin;
-- Order-time identity and deadline survive supplier edits. Each stock confirmation reference is shared across orders.
create table public.procurement_tasks (
 item_id bigint primary key references public.order_supply_allocations(order_item_id),
 supplier_id uuid not null references public.suppliers, brand text not null,
 rule_id bigint not null references public.procurement_rules, rule_revision bigint not null, effective_cap integer,
 due_at timestamptz not null, review_revision bigint not null default 0,
 lead_note text, alternative_note text
);
create index procurement_reviews_by_item on public.order_supply_reviews(order_item_id,created_at);
create table public.procurement_confirmations (
 supplier_id uuid not null references public.suppliers, product_id bigint not null references public.products,
 reference text not null, capacity bigint not null check(capacity>=0), assigned bigint not null default 0 check(assigned between 0 and capacity),
 primary key(supplier_id,product_id,reference)
);
create table public.procurement_decisions (
 item_id bigint not null references public.procurement_tasks, review_revision bigint not null, actor uuid not null,
 confirmed_units bigint not null, choice text not null check(choice in ('quote','wait','cancel')),
 created_at timestamptz not null default now(),primary key(item_id,review_revision)
);
do $$declare t text;begin
 foreach t in array array['procurement_tasks','procurement_confirmations','procurement_decisions'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy staff_read on public.%I for select to authenticated using ((select public.is_admin()))',t);
 end loop;
end$$;
create table public.procurement_closures (closed_on date primary key);
alter table public.procurement_closures enable row level security;
revoke all on public.procurement_closures from public,anon,authenticated;
grant select on public.procurement_closures to authenticated;
create policy staff_read on public.procurement_closures for select to authenticated using ((select public.is_admin()));
create function public.admin_procurement_closure(day date, closed boolean) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if day is null or closed is null then raise exception 'INVALID_DATE';end if;
 if closed then insert into public.procurement_closures values(day) on conflict do nothing;
 else delete from public.procurement_closures where closed_on=day;end if;
 if found then insert into public.procurement_events(action,details) values('calendar',jsonb_build_object('date',day,'closed',closed));end if;
end$$;
create function public._procurement_deadline(start_at timestamptz, remaining integer) returns timestamptz language plpgsql stable security definer set search_path=public,pg_temp as $$
declare due timestamp:=timezone('Asia/Tokyo',start_at);
begin
 while remaining>0 loop
  due:=due+interval '1 day';
  if extract(isodow from due)<=5 and not exists(select from public.procurement_closures where closed_on=due::date) then remaining:=remaining-1;end if;
 end loop;
 return due at time zone 'Asia/Tokyo';
end$$;
revoke all on function public._procurement_deadline(timestamptz,integer),public.admin_procurement_closure(date,boolean) from public,anon,authenticated;
grant execute on function public.admin_procurement_closure(date,boolean) to authenticated;
create function public._new_procurement_task() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare e public.procurement_enrollments; b text; r public.procurement_rules;
begin
 if new.basis<>'external' then return new;end if;
 select * into e from public.procurement_enrollments where product_id=new.product_id;
 if not found then return new;end if;
 if not exists(select from public.product_supply ps join public.suppliers s on s.id=ps.supplier_id where ps.product_id=e.product_id
   and s.id=e.supplier_id and not s.is_internal and s.status<>'paused') then raise exception 'PROCUREMENT_SOURCE_REVIEW_REQUIRED';end if;
 select brand into b from public.products where id=e.product_id;
 select * into r from public._procurement_rule(e.supplier_id,b);
 if r.id is null then return new;end if;
 insert into public.procurement_tasks(item_id,supplier_id,brand,rule_id,rule_revision,effective_cap,due_at)
 values(new.order_item_id,e.supplier_id,b,r.id,r.revision,(select eff.online_limit from public.product_supply_policies pol cross join lateral public._effective_supply(pol) eff where pol.product_id=new.product_id and pol.option_key=new.option_key),public._procurement_deadline(now(),r.review_days));
 return new;
end$$;
create trigger new_procurement_task after insert on public.order_supply_allocations for each row execute function public._new_procurement_task();

alter function public.admin_review_order_supply(bigint,bigint,bigint,text) rename to _review_supply_quantity;
revoke all on function public._review_supply_quantity(bigint,bigint,bigint,text) from public,anon,authenticated;
create function public.admin_review_order_supply(p_item bigint,p_expected bigint,p_confirmed bigint,p_reference text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if exists(select from public.procurement_tasks where item_id=p_item) then raise exception 'USE_SUPPLIER_CONFIRMATION';end if;
 perform public._review_supply_quantity(p_item,p_expected,p_confirmed,p_reference);
end$$;

-- A positive review allocates additional units from one uniquely identified supplier confirmation.
-- A zero review with no previously allocated units records failure. Capacity cannot be silently revised.
create function public.admin_allocate_procurement(item bigint, expected bigint, reference text, capacity bigint, additional bigint, reason text, lead_info text, alternative text)
returns bigint language plpgsql security definer set search_path=public,pg_temp as $$
declare task public.procurement_tasks; a public.order_supply_allocations; ref text:=lower(btrim(reference));
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 perform o.id from public.orders o join public.order_items i on i.order_id=o.id where i.id=item for update of o;
 select * into strict task from public.procurement_tasks where item_id=item for update;
 select * into strict a from public.order_supply_allocations where order_item_id=item for update;
 if expected is distinct from task.review_revision then raise exception 'STALE_REVIEW';end if;
 if additional is null or capacity is null or capacity<0 or capacity<additional or (additional=0 and (a.confirmed_units>0 or capacity<>0))
 or length(coalesce(ref,'')) not between 1 and 140 or length(coalesce(lead_info,''))>300 or length(coalesce(alternative,''))>300 then raise exception 'INVALID_CONFIRMATION';end if;
 if additional<0 then
  -- Withdraw only this item's previous awards under this reference. Retired capacity stays consumed.
  if not exists(select from public.procurement_confirmations c where c.supplier_id=task.supplier_id and c.product_id=a.product_id and c.reference=ref and c.capacity=admin_allocate_procurement.capacity)
  or -additional>coalesce((select sum((details->>'additional')::bigint) from public.procurement_events where action='allocation' and details->>'item'=item::text and details->>'reference'=ref),0)
  then raise exception 'INVALID_WITHDRAWAL';end if;
 elsif additional>0 then
  insert into public.procurement_confirmations(supplier_id,product_id,reference,capacity) values(task.supplier_id,a.product_id,ref,capacity) on conflict do nothing;
  update public.procurement_confirmations c set assigned=c.assigned+additional
   where c.supplier_id=task.supplier_id and c.product_id=a.product_id and c.reference=ref
   and c.capacity=admin_allocate_procurement.capacity and additional<=c.capacity-c.assigned;
  if not found then raise exception 'CONFIRMATION_CAPACITY_CONFLICT';end if;
 end if;
 perform public._review_supply_quantity(item,a.confirmed_units,a.confirmed_units+additional,reason);
 update public.procurement_tasks set review_revision=review_revision+1,lead_note=nullif(trim(lead_info),''),alternative_note=nullif(trim(alternative),'') where item_id=item;
 insert into public.procurement_events(action,details) values('allocation',jsonb_build_object('item',item,'reference',ref,'capacity',capacity,'additional',additional,'revision',expected+1,'lead',lead_info,'alternative',alternative));
 return expected+1;
end$$;

create table public.procurement_requotes (
 order_id text primary key references public.orders, rfq_id uuid unique not null references public.commercial_rfqs,
 created_at timestamptz not null default now()
);
alter table public.procurement_requotes enable row level security;
revoke all on public.procurement_requotes from public,anon,authenticated;
grant select on public.procurement_requotes to authenticated;
create policy staff_read on public.procurement_requotes for select to authenticated using ((select public.is_admin()));
create function public._guard_replacement_order() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare original public.orders;
begin
 select o.* into original from public.orders o join public.procurement_requotes link on link.order_id=o.id
 join public.commercial_quotations q on q.rfq_id=link.rfq_id where q.id=new.rfq_quotation_id for update of o;
 if found and (original.status is distinct from 'cancelled' or coalesce(original.payment_status,'unknown') not in ('unpaid','refunded')
  or original.payment_capture_inflight or original.payment_review_required or original.legacy_dispute_review_required or original.dispute_status in ('open','lost') or
 exists(select from public.order_shipments where order_id=original.id)) then raise exception 'RECONCILE_ORIGINAL_ORDER';end if;
 return new;
end$$;
create trigger reconcile_replacement before insert on public.orders for each row when(new.rfq_quotation_id is not null) execute function public._guard_replacement_order();
revoke all on function public._guard_replacement_order() from public,anon,authenticated;

create function public.member_procurement_decision(item bigint, expected bigint, decision text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare task public.procurement_tasks; a public.order_supply_allocations; previous text; original public.orders; lines jsonb; reply jsonb;
begin
 if not exists(select from public.orders o join public.members m on m.id=o.member_id join public.order_items i on i.order_id=o.id
  where i.id=item and m.auth_id=auth.uid() and o.status in ('pending','processing') for update of o) then raise exception 'ORDER_UNAVAILABLE';end if;
 select * into strict task from public.procurement_tasks where item_id=item for update;
 select * into a from public.order_supply_allocations where order_item_id=item;
 if task.review_revision is distinct from expected or a.state not in ('partial','failed') or decision is null or decision not in ('quote','wait','cancel') then raise exception 'REVIEW_CHANGED';end if;
 select choice into previous from public.procurement_decisions where item_id=item and review_revision=expected;
 if exists(select from public.procurement_decisions where item_id=item and review_revision<>expected and choice in ('quote','cancel')) then raise exception 'DECISION_ALREADY_RECORDED';end if;
 if found and previous<>decision then raise exception 'DECISION_ALREADY_RECORDED';end if;
 if decision='quote' then
  select o.* into strict original from public.orders o join public.order_items i on i.order_id=o.id where i.id=item;
  if not exists(select from public.procurement_requotes where order_id=original.id) then
   select jsonb_agg(jsonb_build_object('product_id',pid,'set_option_id',opt,'quantity',qty) order by pid,opt) into lines from (
    select (i.product_snapshot->>'id')::bigint pid,i.set_option->>'id' opt,
    sum(case when a2.state in ('partial','failed') then a2.confirmed_units/greatest(1,(i.set_option->>'unitsPerSet')::int) else i.quantity end) qty
    from public.order_items i left join public.order_supply_allocations a2 on a2.order_item_id=i.id where i.order_id=original.id group by 1,2) packs where qty>0;
   if lines is not null then
    reply:=public.commercial_rfq_api(jsonb_build_object('action','request','key',gen_random_uuid(),'destination',
      coalesce(nullif(original.shipping_address->>'countryCode',''),original.ship_to_country),'note','Revised terms requested for '||original.id,'items',lines));
    insert into public.procurement_requotes(order_id,rfq_id) values(original.id,(reply->>'rfq_id')::uuid);
   end if;
  end if;
 end if;
 insert into public.procurement_decisions(item_id,review_revision,actor,confirmed_units,choice) values(item,expected,auth.uid(),a.confirmed_units,decision) on conflict do nothing;
end$$;

-- While the original order is short, financial adjustments use the existing accepted quotation flow.
-- Pending lines on a mixed order must not be silently left behind on the first shipment.
create function public._hold_incomplete_procurement_order() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform o.id from public.orders o join public.order_items i on i.order_id=o.id where i.id=new.order_item_id for update of o;
 if exists(select from public.order_items target join public.order_items sibling on sibling.order_id=target.order_id
  join public.procurement_tasks task on task.item_id=sibling.id join public.order_supply_allocations a on a.order_item_id=task.item_id
  where target.id=new.order_item_id and (a.state<>'confirmed' or exists(select from public.procurement_decisions d where d.item_id=sibling.id and d.choice in ('cancel','quote')))) then raise exception 'PROCUREMENT_ORDER_ON_HOLD';end if;
 return new;
end$$;
create trigger hold_incomplete_procurement before insert on public.order_shipment_lines for each row execute function public._hold_incomplete_procurement_order();

create index procurement_item_awards on public.procurement_events ((details->>'item'),(details->>'reference')) where action='allocation';
create unique index procurement_contact_once on public.procurement_events ((details->>'item'),(details->>'revision')) where action='contact';
create function public.admin_record_procurement_contact(item bigint, expected bigint, reference text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare t public.procurement_tasks;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 select * into strict t from public.procurement_tasks where item_id=item for update;
 if t.review_revision is distinct from expected or length(trim(coalesce(reference,''))) not between 3 and 300 then raise exception 'INVALID_CONTACT_RECORD';end if;
 insert into public.procurement_events(action,details) values('contact',jsonb_build_object('item',item,'revision',expected,'reference',trim(reference))) on conflict do nothing;
end$$;
revoke all on function public.admin_record_procurement_contact(bigint,bigint,text) from public,anon,authenticated;
grant execute on function public.admin_record_procurement_contact(bigint,bigint,text) to authenticated;

-- Keep the Phase 2 single-line editor on its own work. Pilot rows require shared capacity accounting.
do $$declare src text:=pg_get_functiondef('public.admin_pending_supply_lines(bigint)'::regprocedure); needle text:='where a.state in';
begin
 if array_length(string_to_array(src,needle),1)<>2 then raise exception 'PENDING_QUEUE_DRIFT';end if;
 execute replace(src,needle,'where not exists(select from public.procurement_tasks pt where pt.item_id=a.order_item_id) and a.state in');
end$$;
create function public.admin_procurement_work(after_id bigint default 0) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 with work as materialized (
  select t.item_id,t.supplier_id,s.name supplier,t.brand,t.due_at,t.review_revision,t.lead_note,t.alternative_note,a.product_id,a.units,a.confirmed_units,a.state,
   i.order_id,o.payment_status,d.choice,(select created_at from public.procurement_events ev where ev.action='contact' and ev.details->>'item'=t.item_id::text and ev.details->>'revision'=t.review_revision::text) contacted_at,(select choice from public.procurement_decisions where item_id=t.item_id and choice in ('cancel','quote') order by review_revision desc limit 1) hold_choice
  from public.procurement_tasks t join public.suppliers s on s.id=t.supplier_id join public.order_supply_allocations a on a.order_item_id=t.item_id
  join public.order_items i on i.id=t.item_id join public.orders o on o.id=i.order_id
  left join public.procurement_decisions d on d.item_id=t.item_id and d.review_revision=t.review_revision
  where o.status in ('pending','processing') and a.released_units is null
 ), groups as (
  select supplier_id,supplier,brand,product_id,count(distinct order_id) orders,sum(units) units,sum(confirmed_units) confirmed,
    sum(units-confirmed_units) remaining,min(due_at) due_at from work where state<>'confirmed' group by supplier_id,supplier,brand,product_id
 ), page as (select * from work where item_id>after_id order by item_id limit 50)
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(page) order by item_id) from page),'[]'),
 'groups',coalesce((select jsonb_agg(to_jsonb(g) order by due_at,product_id) from groups g),'[]'),
 'overdue',(select count(*) from work where state in ('pending','partial') and due_at<now()),
 'awaiting_customer',(select count(*) from work where state in ('partial','failed') and choice is null and hold_choice is null),
 'failed',(select count(*) from work where state='failed'),'payment_review',(select count(distinct order_id) from work where (state in ('partial','failed') and payment_status='paid') or (state='confirmed' and payment_status='unpaid')),
 'refresh_due',(select count(*) from public.procurement_enrollments e join public.products p on p.id=e.product_id join public.product_supply ps on ps.product_id=p.id and ps.supplier_id=e.supplier_id
 cross join lateral public._procurement_rule(e.supplier_id,p.brand) r where r.refresh_days is not null and not exists(
 select from public.supply_condition_heads h join public.supply_condition_records rec on rec.id=h.current_record_id
 where h.product_id=p.id and rec.supplier_id=e.supplier_id and rec.status='confirmed' and h.kind='availability' and rec.valid_until>now()
 and rec.checked_at>=now()-make_interval(days=>r.refresh_days) and not exists(select from public.supply_condition_revocations v where v.record_id=rec.id))),
 'rfqs',(select count(*) from public.commercial_rfqs where status in ('requested','under_review')),
 'last30',(select jsonb_build_object('orders',count(distinct o.id),'lines',count(*),
   'ever_full',count(*) filter(where history.full_at is not null),'ever_partial',count(*) filter(where history.partial),
   'ever_failed',count(*) filter(where history.failed),'cancelled',count(distinct o.id) filter(where o.status='cancelled'),
   'refund_after_failure',count(distinct o.id) filter(where o.refunded_amount>0 and history.failed),
   'hours_to_full',round(avg(extract(epoch from history.full_at-o.created_at)/3600)::numeric,1))
   from public.procurement_tasks t join public.order_items i on i.id=t.item_id join public.orders o on o.id=i.order_id
   join public.order_supply_allocations a on a.order_item_id=t.item_id left join lateral
    (select min(v.created_at) filter(where v.confirmed_units=a.units) full_at,bool_or(v.confirmed_units>0 and v.confirmed_units<a.units) partial,
     bool_or(v.confirmed_units=0) failed from public.order_supply_reviews v where v.order_item_id=t.item_id) history on true
   where o.created_at>=now()-interval '30 days' and o.rfq_quotation_id is null)) into result;
 return result;
end$$;

do $$declare src text:=pg_get_functiondef('public.member_order_page(text,text,date,date,timestamptz,text,integer)'::regprocedure);
 needle text:='''requested'',a.units)';
begin
 if array_length(string_to_array(src,needle),1)<>2 then raise exception 'ORDER_VIEW_DRIFT';end if;
 execute replace(src,needle,$fragment$'requested',a.units)||coalesce((select jsonb_build_object('item',t.item_id,'revision',t.review_revision,'rfq',(select link.rfq_id from public.procurement_requotes link where link.order_id=i.order_id),'choice',
  (select d.choice from public.procurement_decisions d where d.item_id=t.item_id and (d.review_revision=t.review_revision or d.choice in ('cancel','quote')) order by d.review_revision desc limit 1)) from public.procurement_tasks t where t.item_id=a.order_item_id),'{}'::jsonb)$fragment$);
end$$;
revoke all on function public._new_procurement_task(),public._hold_incomplete_procurement_order(),public.admin_review_order_supply(bigint,bigint,bigint,text),
 public.admin_allocate_procurement(bigint,bigint,text,bigint,bigint,text,text,text),
 public.member_procurement_decision(bigint,bigint,text), public.admin_procurement_work(bigint) from public,anon,authenticated;
grant execute on function public.admin_review_order_supply(bigint,bigint,bigint,text),public.admin_allocate_procurement(bigint,bigint,text,bigint,bigint,text,text,text),
 public.member_procurement_decision(bigint,bigint,text),public.admin_procurement_work(bigint) to authenticated;
commit;
