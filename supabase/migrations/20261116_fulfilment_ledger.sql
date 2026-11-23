-- Local implementation only. No carrier request, customer notification, refund
-- or physical-stock adjustment is performed by this migration or these RPCs.
begin;
alter table public.orders add column fulfilment_revision bigint not null default 0 check(fulfilment_revision>=0);
create table public.order_shipments(
 id uuid primary key default gen_random_uuid(),order_id text not null references public.orders(id),
 sequence bigint not null,carrier text not null check(length(trim(carrier)) between 1 and 80),
 tracking_number text not null check(length(trim(tracking_number)) between 1 and 120),
 transport_mode text not null check(transport_mode in('air','sea','courier','road','rail','other')),
 shipped_at timestamptz not null,checks jsonb not null,actor_id uuid not null,created_at timestamptz not null default now(),
 unique(order_id,sequence),unique(order_id,carrier,tracking_number)
);
create table public.order_shipment_lines(
 id uuid primary key default gen_random_uuid(),shipment_id uuid not null references public.order_shipments(id),
 order_item_id bigint not null references public.order_items(id),purchase_quantity integer not null check(purchase_quantity>0),
 units_per_purchase integer not null check(units_per_purchase>0),base_units bigint not null check(base_units>0),
 product_snapshot jsonb not null,supply_evidence_id uuid not null,supply_condition_snapshot jsonb not null,
 procurement_id uuid,allocation_reference text not null check(length(trim(allocation_reference)) between 3 and 2000),
 unique(shipment_id,order_item_id),check(base_units=purchase_quantity::bigint*units_per_purchase)
);
create index order_shipment_lines_item on public.order_shipment_lines(order_item_id);
create index order_shipment_lines_evidence on public.order_shipment_lines(supply_evidence_id);
create table public.order_shipment_events(
 id uuid primary key default gen_random_uuid(),shipment_id uuid not null references public.order_shipments(id),
 status text not null check(status in('in_transit','delivered','delivery_exception')),event_at timestamptz not null,
 evidence_reference text not null check(length(trim(evidence_reference)) between 3 and 2000),
 actor_id uuid not null,created_at timestamptz not null default now()
);
create index order_shipment_events_latest on public.order_shipment_events(shipment_id,event_at desc,created_at desc);
create table public.order_return_cases(
 id uuid primary key default gen_random_uuid(),order_id text not null references public.orders(id),
 request_reason text not null check(length(trim(request_reason)) between 3 and 2000),
 actor_id uuid not null,created_at timestamptz not null default now()
);
create table public.order_return_lines(
 id uuid primary key default gen_random_uuid(),return_id uuid not null references public.order_return_cases(id),
 shipment_line_id uuid not null references public.order_shipment_lines(id),
 requested_purchase_quantity integer not null check(requested_purchase_quantity>0),unique(return_id,shipment_line_id)
);
create table public.order_return_events(
 id uuid primary key default gen_random_uuid(),return_id uuid not null references public.order_return_cases(id),
 kind text not null check(kind in('physical_receipt','closed')),lines jsonb not null,
 evidence_reference text not null check(length(trim(evidence_reference)) between 3 and 2000),
 occurred_at timestamptz not null,actor_id uuid not null,created_at timestamptz not null default now()
);
create table public.fulfilment_requests(
 order_id text not null references public.orders(id),request_key uuid not null,actor_id uuid not null,
 payload jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(order_id,request_key)
);
create or replace function public.guard_fulfilment_record() returns trigger language plpgsql as $$
begin
 if tg_op<>'INSERT' then raise exception 'FULFILMENT_RECORD_IMMUTABLE';end if;
 if current_user not in('postgres','supabase_admin') then raise exception 'FULFILMENT_RPC_REQUIRED' using errcode='42501';end if;
 return new;
end$$;
DO $$declare rel text;begin
 foreach rel in array array['order_shipments','order_shipment_lines','order_shipment_events','order_return_cases','order_return_lines','order_return_events','fulfilment_requests'] loop
  execute format('alter table public.%I enable row level security',rel);
  execute format('revoke all on public.%I from public,anon,authenticated',rel);
  execute format('grant select on public.%I to authenticated',rel);
  execute format('create policy %I on public.%I for select to authenticated using(public.is_admin())',rel||'_admin_read',rel);
  execute format('create trigger %I before insert or update or delete on public.%I for each row execute function public.guard_fulfilment_record()',rel||'_immutable',rel);
 end loop;
end$$;
revoke all on function public.guard_fulfilment_record() from public,anon,authenticated;

-- Physical receipt does not mean quality acceptance, saleable inventory or a refund.
create or replace function public.fulfilment_return_received(p_return_line_id uuid) returns bigint
language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce(sum((x->>'quantity')::bigint),0) from public.order_return_events e
 cross join lateral jsonb_array_elements(e.lines) x
 where e.kind='physical_receipt' and x->>'return_line_id'=p_return_line_id::text
$$;
revoke all on function public.fulfilment_return_received(uuid) from public,anon,authenticated;

create or replace function public.order_fulfilment_api(p_body jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare actor public.members%rowtype;o public.orders%rowtype;item public.order_items%rowtype;
 action text:=p_body->>'action';admin boolean;oid text:=p_body->>'order_id';payload jsonb;key uuid;
 saved public.fulfilment_requests%rowtype;line jsonb;lines jsonb;checks jsonb;condition jsonb;ref text;
 shipment public.order_shipments%rowtype;sl public.order_shipment_lines%rowtype;rc public.order_return_cases%rowtype;rl public.order_return_lines%rowtype;
 previous_event public.order_shipment_events%rowtype;sid uuid;rid uuid;eid uuid;qty integer;ups integer;pieces bigint;used bigint;available numeric;
 already bigint;pending bigint;v_total bigint;sent bigint;new_revision bigint;result jsonb;occurred timestamptz;event_status text;po public.purchase_orders%rowtype;po_received bigint;
begin
 select * into actor from public.members where auth_id=auth.uid();
 admin:=public.is_admin();
 if actor.id is null then raise exception 'FULFILMENT_UNAUTHORIZED' using errcode='42501';end if;
 if p_body is null or jsonb_typeof(p_body)<>'object' or octet_length(p_body::text)>150000 or length(coalesce(oid,'')) not between 1 and 100 then raise exception 'FULFILMENT_INVALID_INPUT';end if;
 select * into o from public.orders where id=oid for update;
 if o.id is null or (not admin and o.member_id is distinct from actor.id) then raise exception 'FULFILMENT_ORDER_NOT_FOUND';end if;
 if action='snapshot' then
  select jsonb_build_object('order_id',o.id,'revision',o.fulfilment_revision,'order_status',o.status,'payment_status',o.payment_status,
   'review_required',coalesce(o.payment_review_required,false),'legacy_shipment',o.status in('shipped','completed') and not exists(select 1 from public.order_shipments where order_id=o.id),
   'legacy_tracking',case when o.status in('shipped','completed') and not exists(select 1 from public.order_shipments where order_id=o.id) then jsonb_build_object('carrier',o.tracking_carrier,'number',o.tracking_number,'shipped_at',o.tracking_shipped_at) else null end,
   'items',coalesce((select jsonb_agg(jsonb_build_object('id',oi.id,'product_id',(oi.product_snapshot->>'id')::bigint,
      'name',coalesce(oi.product_snapshot->>'nameEn',oi.product_snapshot->>'name'),'quantity',oi.quantity,
      'set_option_id',oi.set_option->>'id','units_per_purchase',greatest(coalesce((oi.set_option->>'unitsPerSet')::integer,1),1),
      'shipped_quantity',(select coalesce(sum(l.purchase_quantity),0) from public.order_shipment_lines l where l.order_item_id=oi.id)) order by oi.id) from public.order_items oi where oi.order_id=o.id),'[]'),
   'shipments',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'sequence',s.sequence,'carrier',s.carrier,'tracking_number',s.tracking_number,'transport_mode',s.transport_mode,'shipped_at',s.shipped_at,
      'checks',case when admin then s.checks else null end,
      'lines',(select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'order_item_id',l.order_item_id,'purchase_quantity',l.purchase_quantity,'units_per_purchase',l.units_per_purchase,'base_units',l.base_units,'product_snapshot',l.product_snapshot) order by l.order_item_id),'[]') from public.order_shipment_lines l where l.shipment_id=s.id),
      'events',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'status',e.status,'event_at',e.event_at,'evidence_reference',case when admin then e.evidence_reference else null end) order by e.event_at,e.created_at),'[]') from public.order_shipment_events e where e.shipment_id=s.id)) order by s.sequence) from public.order_shipments s where s.order_id=o.id),'[]'),
   'returns',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'reason',r.request_reason,'created_at',r.created_at,'closed',exists(select 1 from public.order_return_events e where e.return_id=r.id and e.kind='closed'),
      'lines',(select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'shipment_line_id',l.shipment_line_id,'requested_quantity',l.requested_purchase_quantity,'received_quantity',public.fulfilment_return_received(l.id))),'[]') from public.order_return_lines l where l.return_id=r.id),
      'events',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'lines',e.lines,'occurred_at',e.occurred_at,'evidence_reference',case when admin then e.evidence_reference else null end) order by e.created_at),'[]') from public.order_return_events e where e.return_id=r.id)) order by r.created_at) from public.order_return_cases r where r.order_id=o.id),'[]')) into result;
  return result;
 end if;
 if coalesce(action,'') not in('ship','delivery','return_request','return_receive','return_close') then raise exception 'FULFILMENT_INVALID_ACTION';end if;
 if action<>'return_request' and not admin then raise exception 'FULFILMENT_ADMIN_REQUIRED' using errcode='42501';end if;
 key:=(p_body->>'request_key')::uuid;if key is null then raise exception 'FULFILMENT_REQUEST_KEY_REQUIRED';end if;
 payload:=p_body-'request_key';
 select * into saved from public.fulfilment_requests where order_id=o.id and request_key=key;
 if saved.request_key is not null then
  if saved.actor_id<>actor.id or saved.payload<>payload then raise exception 'FULFILMENT_IDEMPOTENCY_CONFLICT';end if;
  return saved.result||jsonb_build_object('reused',true);
 end if;
 if coalesce(p_body->>'expected_revision','') !~ '^[0-9]+$' or (p_body->>'expected_revision')::bigint<>o.fulfilment_revision then raise exception 'FULFILMENT_REVISION_CONFLICT';end if;
 new_revision:=o.fulfilment_revision+1;
 if action='ship' then
  if o.payment_status is distinct from 'paid' or o.status not in('pending','processing') then raise exception 'FULFILMENT_PAYMENT_OR_STATE_REQUIRED';end if;
  if coalesce(o.payment_review_required,false) or o.dispute_status in('open','lost') then raise exception 'FULFILMENT_REVIEW_REQUIRED';end if;
  if nullif(trim(p_body->>'carrier'),'') is null or length(p_body->>'carrier')>80 or nullif(trim(p_body->>'tracking_number'),'') is null or length(p_body->>'tracking_number')>120 or coalesce(p_body->>'transport_mode','') not in('air','sea','courier','road','rail','other') then raise exception 'FULFILMENT_TRACKING_REQUIRED';end if;
  occurred:=(p_body->>'shipped_at')::timestamptz;
  if occurred is null or occurred>now() or occurred<o.created_at then raise exception 'FULFILMENT_INVALID_TIMESTAMP';end if;
  checks:=p_body->'checks';
  foreach ref in array array['allocation','export_review','packing'] loop
   if checks#>>array[ref,'confirmed'] is distinct from 'true' or length(trim(coalesce(checks#>>array[ref,'reference'],''))) not between 3 and 2000 or upper(trim(checks#>>array[ref,'reference'])) in('UNKNOWN','PENDING','N/A') then raise exception 'FULFILMENT_EVIDENCE_REQUIRED:%',ref;end if;
  end loop;
  if to_regprocedure('public.assert_product_review_for_order(text,text,text)') is not null then
   execute 'select public.assert_product_review_for_order($1,$2,$3)' using o.id,p_body->>'transport_mode',trim(p_body->>'carrier');
  end if;
  lines:=p_body->'lines';if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 200 or (select count(distinct x->>'order_item_id') from jsonb_array_elements(lines)x)<>jsonb_array_length(lines) then raise exception 'FULFILMENT_LINE_MISMATCH';end if;
  -- All shipments lock their parent order, then evidence ids in a stable order.
  for ref in select distinct (x->>'supply_evidence_id')::uuid::text from jsonb_array_elements(lines)x order by 1 loop
   if ref is null then raise exception 'FULFILMENT_SUPPLY_EVIDENCE_REQUIRED';end if;
   perform pg_advisory_xact_lock(hashtextextended('fulfilment-evidence:'||ref,0));
  end loop;
  insert into public.order_shipments(order_id,sequence,carrier,tracking_number,transport_mode,shipped_at,checks,actor_id)
   values(o.id,new_revision,trim(p_body->>'carrier'),trim(p_body->>'tracking_number'),p_body->>'transport_mode',occurred,checks,actor.id) returning id into sid;
  for line in select value from jsonb_array_elements(lines) order by (value->>'order_item_id')::bigint loop
   select * into item from public.order_items where id=(line->>'order_item_id')::bigint and order_id=o.id for update;
   if item.id is null or coalesce(line->>'quantity','') !~ '^[0-9]+$' then raise exception 'FULFILMENT_LINE_MISMATCH';end if;
   qty:=(line->>'quantity')::integer;ups:=coalesce((item.set_option->>'unitsPerSet')::integer,1);if ups<1 then raise exception 'FULFILMENT_ORIGINAL_UNIT_INVALID';end if;pieces:=qty::bigint*ups;
   select coalesce(sum(purchase_quantity),0) into already from public.order_shipment_lines where order_item_id=item.id;
   if qty<=0 or qty>item.quantity-already then raise exception 'FULFILMENT_EXCEEDS_ORDER';end if;
   if length(trim(coalesce(line->>'allocation_reference',''))) not between 3 and 2000 or upper(trim(line->>'allocation_reference')) in('UNKNOWN','PENDING','N/A') then raise exception 'FULFILMENT_ALLOCATION_REQUIRED';end if;
   condition:=public.check_supply_condition((item.product_snapshot->>'id')::bigint,item.set_option->>'id',qty,(line->>'supply_evidence_id')::uuid,nullif(line->>'offer_id','')::uuid,false);
   if condition->>'valid' is distinct from 'true' or condition#>>'{snapshot,basis}' is distinct from 'physical' or (condition#>>'{snapshot,units_per_order_unit}')::integer is distinct from ups then raise exception 'FULFILMENT_PHYSICAL_CONDITION_REQUIRED';end if;
   available:=(condition#>>'{snapshot,available_quantity}')::numeric;
   select coalesce(sum(base_units),0) into used from public.order_shipment_lines where supply_evidence_id=(line->>'supply_evidence_id')::uuid;
   if available is null or used+pieces>available then raise exception 'FULFILMENT_EVIDENCE_CAPACITY_EXCEEDED';end if;
   if nullif(line->>'procurement_id','') is not null then
    select * into po from public.purchase_orders where id=(line->>'procurement_id')::uuid and order_id=o.id for update;
    if po.id is null or po.status in('draft','sent','cancelled') or exists(select 1 from public.suppliers s where s.id=po.supplier_id and s.status='paused') then raise exception 'FULFILMENT_PROCUREMENT_UNCONFIRMED';end if;
    select coalesce(sum(qty_received),0) into po_received from public.purchase_order_items where purchase_order_id=po.id and product_id=(item.product_snapshot->>'id')::bigint;
    select coalesce(sum(base_units),0) into used from public.order_shipment_lines where procurement_id=po.id and (product_snapshot->>'id')::bigint=(item.product_snapshot->>'id')::bigint;
    if used+pieces>po_received then raise exception 'FULFILMENT_PROCUREMENT_QUANTITY_EXCEEDED';end if;
   end if;
   insert into public.order_shipment_lines(shipment_id,order_item_id,purchase_quantity,units_per_purchase,base_units,product_snapshot,supply_evidence_id,supply_condition_snapshot,procurement_id,allocation_reference)
    values(sid,item.id,qty,ups,pieces,jsonb_build_object('id',item.product_snapshot->'id','name',coalesce(item.product_snapshot->>'nameEn',item.product_snapshot->>'name'),'brand',item.product_snapshot->>'brand'),(line->>'supply_evidence_id')::uuid,condition->'snapshot',nullif(line->>'procurement_id','')::uuid,trim(line->>'allocation_reference'));
  end loop;
  select coalesce(sum(quantity),0) into v_total from public.order_items where order_id=o.id;
  select coalesce(sum(l.purchase_quantity),0) into sent from public.order_shipment_lines l join public.order_shipments s on s.id=l.shipment_id where s.order_id=o.id;
  update public.orders set fulfilment_revision=new_revision,status=case when sent=v_total then 'shipped' else 'processing' end,
   tracking_carrier=trim(p_body->>'carrier'),tracking_number=trim(p_body->>'tracking_number'),tracking_shipped_at=occurred where id=o.id;
  insert into public.admin_order_events(order_id,actor_id,previous_status,next_status,tracking_carrier,tracking_number) values(o.id,auth.uid(),o.status,case when sent=v_total then 'shipped' else 'processing' end,p_body->>'carrier',p_body->>'tracking_number');
  result:=jsonb_build_object('shipment_id',sid,'revision',new_revision,'remaining_purchase_quantity',v_total-sent);
 elsif action='delivery' then
  select * into shipment from public.order_shipments where id=(p_body->>'shipment_id')::uuid and order_id=o.id;
  if shipment.id is null then raise exception 'FULFILMENT_SHIPMENT_NOT_FOUND';end if;
  occurred:=(p_body->>'event_at')::timestamptz;event_status:=p_body->>'status';
  select * into previous_event from public.order_shipment_events where shipment_id=shipment.id order by event_at desc,created_at desc limit 1;
  if event_status not in('in_transit','delivered','delivery_exception') or occurred is null or occurred>now() or occurred<shipment.shipped_at or occurred<previous_event.event_at or previous_event.status='delivered' then raise exception 'FULFILMENT_DELIVERY_STATE_CONFLICT';end if;
  insert into public.order_shipment_events(shipment_id,status,event_at,evidence_reference,actor_id) values(shipment.id,event_status,occurred,trim(p_body->>'evidence_reference'),actor.id) returning id into eid;
  result:=jsonb_build_object('event_id',eid,'revision',new_revision);
 elsif action='return_request' then
  lines:=p_body->'lines';if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 200 or (select count(distinct x->>'shipment_line_id') from jsonb_array_elements(lines)x)<>jsonb_array_length(lines) then raise exception 'FULFILMENT_RETURN_LINE_MISMATCH';end if;
  insert into public.order_return_cases(order_id,request_reason,actor_id) values(o.id,trim(p_body->>'reason'),actor.id) returning id into rid;
  for line in select value from jsonb_array_elements(lines) loop
   select l.* into sl from public.order_shipment_lines l join public.order_shipments s on s.id=l.shipment_id where l.id=(line->>'shipment_line_id')::uuid and s.order_id=o.id;
   if sl.id is null or coalesce(line->>'quantity','') !~ '^[0-9]+$' then raise exception 'FULFILMENT_RETURN_LINE_MISMATCH';end if;
   qty:=(line->>'quantity')::integer;
   select coalesce(sum(public.fulfilment_return_received(l.id)),0),coalesce(sum(case when not exists(select 1 from public.order_return_events e where e.return_id=l.return_id and e.kind='closed') then l.requested_purchase_quantity-public.fulfilment_return_received(l.id) else 0 end),0) into already,pending from public.order_return_lines l where l.shipment_line_id=sl.id;
   if qty<=0 or qty>sl.purchase_quantity-already-pending then raise exception 'FULFILMENT_RETURN_EXCEEDS_SHIPPED';end if;
   insert into public.order_return_lines(return_id,shipment_line_id,requested_purchase_quantity) values(rid,sl.id,qty);
  end loop;
  result:=jsonb_build_object('return_id',rid,'revision',new_revision);
 else
  select * into rc from public.order_return_cases where id=(p_body->>'return_id')::uuid and order_id=o.id;
  if rc.id is null or exists(select 1 from public.order_return_events where return_id=rc.id and kind='closed') then raise exception 'FULFILMENT_RETURN_STATE_CONFLICT';end if;
  occurred:=(p_body->>'occurred_at')::timestamptz;
  if occurred is null or occurred>now() or (action='return_close' and occurred<rc.created_at) or (action='return_receive' and occurred<(select min(s.shipped_at) from public.order_return_lines l join public.order_shipment_lines logged_line on logged_line.id=l.shipment_line_id join public.order_shipments s on s.id=logged_line.shipment_id where l.return_id=rc.id)) then raise exception 'FULFILMENT_INVALID_TIMESTAMP';end if;
  lines:='[]';
  if action='return_receive' then
   lines:=p_body->'lines';if jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 200 or (select count(distinct x->>'return_line_id') from jsonb_array_elements(lines)x)<>jsonb_array_length(lines) then raise exception 'FULFILMENT_RETURN_LINE_MISMATCH';end if;
   for line in select value from jsonb_array_elements(lines) loop
    select * into rl from public.order_return_lines where id=(line->>'return_line_id')::uuid and return_id=rc.id;
    if rl.id is null or coalesce(line->>'quantity','') !~ '^[0-9]+$' then raise exception 'FULFILMENT_RETURN_LINE_MISMATCH';end if;
    qty:=(line->>'quantity')::integer;already:=public.fulfilment_return_received(rl.id);
    if qty<=0 or already+qty>rl.requested_purchase_quantity then raise exception 'FULFILMENT_RETURN_EXCEEDS_REQUESTED';end if;
   end loop;
  end if;
  insert into public.order_return_events(return_id,kind,lines,evidence_reference,occurred_at,actor_id) values(rc.id,case when action='return_receive' then 'physical_receipt' else 'closed' end,lines,trim(p_body->>'evidence_reference'),occurred,actor.id) returning id into eid;
  result:=jsonb_build_object('event_id',eid,'revision',new_revision);
 end if;
 if action<>'ship' then update public.orders set fulfilment_revision=new_revision where id=o.id;end if;
 insert into public.fulfilment_requests(order_id,request_key,actor_id,payload,result) values(o.id,key,actor.id,payload,result);
 return result||jsonb_build_object('reused',false);
end$$;
revoke all on function public.order_fulfilment_api(jsonb) from public,anon;
grant execute on function public.order_fulfilment_api(jsonb) to authenticated;

-- A legacy scalar tracking field cannot override package facts or mark a partial
-- ledger fully shipped. Legacy shipped orders without a ledger remain unchanged.
create or replace function public.guard_fulfilment_order_state() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare ordered bigint;dispatched bigint;
begin
 if new.fulfilment_revision is distinct from old.fulfilment_revision and current_user not in('postgres','supabase_admin') then raise exception 'FULFILMENT_RPC_REQUIRED';end if;
 if exists(select 1 from public.order_shipments where order_id=old.id) then
  select coalesce(sum(quantity),0) into ordered from public.order_items where order_id=old.id;
  select coalesce(sum(l.purchase_quantity),0) into dispatched from public.order_shipment_lines l join public.order_shipments s on s.id=l.shipment_id where s.order_id=old.id;
  if new.status in('shipped','completed') and dispatched<>ordered then raise exception 'FULFILMENT_PARTIAL_ORDER';end if;
  if new.status='completed' and exists(select 1 from public.order_shipments s where s.order_id=old.id and coalesce((select e.status from public.order_shipment_events e where e.shipment_id=s.id order by e.event_at desc,e.created_at desc limit 1),'')<>'delivered') then raise exception 'FULFILMENT_DELIVERY_CONFIRMATION_REQUIRED';end if;
  if (new.tracking_carrier,new.tracking_number) is distinct from(old.tracking_carrier,old.tracking_number) and not exists(select 1 from public.order_shipments where order_id=old.id and carrier=new.tracking_carrier and tracking_number=new.tracking_number) then raise exception 'FULFILMENT_TRACKING_LEDGER_REQUIRED';end if;
 end if;
 return new;
end$$;
create trigger guard_fulfilment_order_state before update on public.orders for each row execute function public.guard_fulfilment_order_state();
revoke all on function public.guard_fulfilment_order_state() from public,anon,authenticated;
create or replace function public.guard_fulfilled_order_line() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if tg_op='INSERT' then
  if exists(select 1 from public.order_shipments where order_id=new.order_id) then raise exception 'FULFILMENT_ORDER_LINE_IMMUTABLE';end if;
  return new;
 end if;
 if exists(select 1 from public.order_shipments where order_id=old.order_id) then
  if tg_op='DELETE' then raise exception 'FULFILMENT_ORDER_LINE_IMMUTABLE';end if;
  if row(new.order_id,new.quantity,new.set_option,new.product_snapshot) is distinct from row(old.order_id,old.quantity,old.set_option,old.product_snapshot) then raise exception 'FULFILMENT_ORDER_LINE_IMMUTABLE';end if;
 end if;
 if tg_op='UPDATE' and new.order_id is distinct from old.order_id and exists(select 1 from public.order_shipments where order_id=new.order_id) then raise exception 'FULFILMENT_ORDER_LINE_IMMUTABLE';end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end$$;
create trigger guard_fulfilled_order_line before insert or update or delete on public.order_items for each row execute function public.guard_fulfilled_order_line();
revoke all on function public.guard_fulfilled_order_line() from public,anon,authenticated;

-- Preserve the existing atomic provider inbox/refund/dispute implementation.
-- Fail the migration rather than silently patching an unfamiliar deployment.
DO $$declare source text;old_block text;new_block text;old_status text;begin
 source:=pg_get_functiondef('public.apply_paypal_webhook_event(jsonb,jsonb)'::regprocedure);
 old_block:='units:=item.quantity*greatest(coalesce((item.set_option->>''unitsPerSet'')::int,1),1);';
 new_block:='units:=greatest(item.quantity-coalesce((select sum(l.purchase_quantity) from public.order_shipment_lines l where l.order_item_id=item.id),0),0)*greatest(coalesce((item.set_option->>''unitsPerSet'')::int,1),1);';
 old_status:='status=case when status in (''pending'',''processing'') then ''cancelled'' else status end';
 if position(old_block in source)=0 or position(old_status in source)=0 then raise exception 'FULFILMENT_PAYMENT_FUNCTION_REVIEW_REQUIRED';end if;
 source:=replace(source,old_block,new_block);
 source:=replace(source,old_status,'status=case when status in (''pending'',''processing'') and not exists(select 1 from public.order_shipments s where s.order_id=o.id) then ''cancelled'' else status end');
 execute source;
end$$;
commit;
