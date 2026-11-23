-- Neutral, opt-in supply evidence. No product stock/price/supplier assignment is changed.
-- Actual quantity/contract/document truth requires staff source verification.
begin;
create table public.supply_condition_records (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in('availability','offer','purchase_rule')),
 product_id bigint not null references public.products(id),set_option_id text not null default '' check(length(set_option_id)<=64),
 source_key text not null check(length(source_key) between 1 and 100),supplier_id uuid references public.suppliers(id),
 revision integer not null check(revision>0),status text not null check(status in('draft','confirmed','paused')),
 data jsonb not null check(jsonb_typeof(data)='object'),checked_at timestamptz,valid_until timestamptz,
 evidence_reference text,actor_id uuid not null references public.members(id),created_at timestamptz not null default now(),
 unique(kind,product_id,set_option_id,source_key,revision)
);
create table public.supply_condition_heads (
 kind text not null check(kind in('availability','offer','purchase_rule')),product_id bigint not null references public.products(id),set_option_id text not null default '',source_key text not null,
 revision integer not null default 0,current_record_id uuid references public.supply_condition_records(id),
 primary key(kind,product_id,set_option_id,source_key)
);
create table public.supply_condition_requests (
 actor_id uuid not null references public.members(id),request_key uuid not null,payload jsonb not null,result jsonb not null,
 created_at timestamptz not null default now(),primary key(actor_id,request_key)
);
create table public.supply_condition_revocations (
 record_id uuid primary key references public.supply_condition_records(id),actor_id uuid not null references public.members(id),reason text not null check(length(trim(reason)) between 3 and 2000),created_at timestamptz not null default now()
);
create table public.supply_condition_events (
 id bigint generated always as identity primary key,record_id uuid references public.supply_condition_records(id),quotation_id uuid references public.commercial_quotations(id),actor_id uuid not null references public.members(id),action text not null,created_at timestamptz not null default now()
);
create index supply_records_product_idx on public.supply_condition_records(product_id,set_option_id,created_at desc);
alter table public.supply_condition_records enable row level security;
alter table public.supply_condition_heads enable row level security;
alter table public.supply_condition_requests enable row level security;
alter table public.supply_condition_revocations enable row level security;
alter table public.supply_condition_events enable row level security;
revoke all on public.supply_condition_records,public.supply_condition_heads,public.supply_condition_requests,public.supply_condition_revocations,public.supply_condition_events from public,anon,authenticated;
grant select on public.supply_condition_records,public.supply_condition_heads,public.supply_condition_revocations,public.supply_condition_events to authenticated;
create policy supply_records_admin_read on public.supply_condition_records for select to authenticated using(public.is_admin());
create policy supply_heads_admin_read on public.supply_condition_heads for select to authenticated using(public.is_admin());
create policy supply_revocations_admin_read on public.supply_condition_revocations for select to authenticated using(public.is_admin());
create policy supply_events_admin_read on public.supply_condition_events for select to authenticated using(public.is_admin());
create or replace function public.guard_supply_record_immutable() returns trigger language plpgsql as $$begin raise exception 'SUPPLY_RECORD_IMMUTABLE';end$$;
create trigger supply_records_immutable before update or delete on public.supply_condition_records for each row execute function public.guard_supply_record_immutable();
create trigger supply_requests_immutable before update or delete on public.supply_condition_requests for each row execute function public.guard_supply_record_immutable();
create trigger supply_events_immutable before update or delete on public.supply_condition_events for each row execute function public.guard_supply_record_immutable();
create trigger supply_revocations_immutable before update or delete on public.supply_condition_revocations for each row execute function public.guard_supply_record_immutable();
revoke all on function public.guard_supply_record_immutable() from public,anon,authenticated;

create or replace function public._check_supply_condition(p_product_id bigint,p_set_option_id text,p_quantity integer,p_evidence_id uuid,p_offer_id uuid,p_apply_purchase_rules boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare p public.products%rowtype;e public.supply_condition_records%rowtype;o public.supply_condition_records%rowtype;r public.supply_condition_records%rowtype;
 opt jsonb;units integer:=1;pieces bigint;errors text[]:=array[]::text[];snap jsonb;sid text:=coalesce(p_set_option_id,'');
begin
 if p_quantity is null or p_quantity not between 1 and 10000 then raise exception 'SUPPLY_INVALID_QUANTITY';end if;
 select * into p from public.products where id=p_product_id;
 if p.id is null or p.status<>'active' then raise exception 'SUPPLY_PRODUCT_UNAVAILABLE';end if;
 if sid<>'' then select value into opt from jsonb_array_elements(coalesce(p.set_options,'[]')) where value->>'id'=sid;
  if opt is null then raise exception 'SUPPLY_OPTION_UNAVAILABLE';end if;units:=coalesce((opt->>'unitsPerSet')::integer,0);end if;
 if units<=0 then raise exception 'SUPPLY_INVALID_UNITS';end if;pieces:=p_quantity::bigint*units;
 select * into e from public.supply_condition_records where id=p_evidence_id and kind='availability' and product_id=p.id and set_option_id=sid for share;
 if e.id is null then return jsonb_build_object('valid',false,'blockers',jsonb_build_array('AVAILABILITY_UNKNOWN'),'snapshot',jsonb_build_object('basis','unknown','requested_order_units',p_quantity,'requested_base_units',pieces,'units_per_order_unit',units,'purchase_rules_applied',p_apply_purchase_rules));end if;
 perform 1 from public.supply_condition_heads where kind=e.kind and product_id=e.product_id and set_option_id=e.set_option_id and source_key=e.source_key for share;
 if e.supplier_id is not null then perform 1 from public.suppliers where id=e.supplier_id for share;end if;
 if e.status<>'confirmed' then errors:=array_append(errors,'AVAILABILITY_UNCONFIRMED');end if;
 if e.checked_at is null or e.checked_at>now() or e.valid_until is null or e.valid_until<=now() then errors:=array_append(errors,'AVAILABILITY_EXPIRED_OR_TIME_UNKNOWN');end if;
 if not exists(select 1 from public.supply_condition_heads h where h.current_record_id=e.id) then errors:=array_append(errors,'AVAILABILITY_REVISION_CHANGED');end if;
 if exists(select 1 from public.supply_condition_revocations x where x.record_id=e.id) then errors:=array_append(errors,'AVAILABILITY_REVOKED');end if;
 if e.supplier_id is not null and not exists(select 1 from public.suppliers s where s.id=e.supplier_id and s.status<>'paused') then errors:=array_append(errors,'SUPPLIER_PAUSED');end if;
 if e.data->>'basis'='unknown' or e.data->'available_quantity'='null'::jsonb or e.data->>'available_quantity' is null then errors:=array_append(errors,'AVAILABLE_QUANTITY_UNKNOWN');
 elsif (e.data->>'available_quantity')::bigint<pieces then errors:=array_append(errors,'SUPPLY_QUANTITY_EXCEEDED');end if;
 if (e.data->>'units_per_order_unit')::integer is distinct from units then errors:=array_append(errors,'SUPPLY_PACK_CHANGED');end if;
 select x.* into r from public.supply_condition_heads h join public.supply_condition_records x on x.id=h.current_record_id where h.kind='purchase_rule' and h.product_id=p.id and h.set_option_id=sid and h.source_key='purchase' for share of h,x;
 if p_apply_purchase_rules then
  if r.id is null or r.status<>'confirmed' then errors:=array_append(errors,'PURCHASE_RULE_UNKNOWN');
  elsif r.checked_at is null or r.checked_at>now() or r.valid_until is null or r.valid_until<=now() or exists(select 1 from public.supply_condition_revocations v where v.record_id=r.id) then errors:=array_append(errors,'PURCHASE_RULE_EXPIRED_OR_REVOKED');
  else
   if p_quantity<(r.data->>'minimum_order_units')::integer then errors:=array_append(errors,'MINIMUM_ORDER_NOT_MET');end if;
   if p_quantity%(r.data->>'order_multiple')::integer<>0 then errors:=array_append(errors,'ORDER_MULTIPLE_NOT_MET');end if;
   if r.data->>'case_pack_base_units' is not null and pieces%(r.data->>'case_pack_base_units')::bigint<>0 then errors:=array_append(errors,'CASE_PACK_NOT_MET');end if;
   if (r.data->>'units_per_order_unit')::integer is distinct from units then errors:=array_append(errors,'PURCHASE_RULE_PACK_CHANGED');end if;
  end if;
 end if;
 if p_offer_id is not null then
  select * into o from public.supply_condition_records where id=p_offer_id and kind='offer' and product_id=p.id and set_option_id=sid for share;
  if o.id is not null then perform 1 from public.supply_condition_heads where kind=o.kind and product_id=o.product_id and set_option_id=o.set_option_id and source_key=o.source_key for share;perform 1 from public.suppliers where id=o.supplier_id for share;end if;
  if o.id is null or o.status<>'confirmed' then errors:=array_append(errors,'SUPPLY_OFFER_UNCONFIRMED');
  elsif o.checked_at is null or o.checked_at>now() or o.valid_until is null or o.valid_until<=now() or exists(select 1 from public.supply_condition_revocations v where v.record_id=o.id) or not exists(select 1 from public.supply_condition_heads h where h.current_record_id=o.id) then errors:=array_append(errors,'SUPPLY_OFFER_EXPIRED_OR_CHANGED');
  elsif not exists(select 1 from public.suppliers s where s.id=o.supplier_id and s.status<>'paused') then errors:=array_append(errors,'SUPPLIER_PAUSED');
  end if;
  if o.id is not null and e.supplier_id is distinct from o.supplier_id then errors:=array_append(errors,'SUPPLY_SOURCE_MISMATCH');end if;
 end if;
 snap:=jsonb_build_object('evidence_id',e.id,'evidence_revision',e.revision,'basis',e.data->>'basis','available_quantity',e.data->'available_quantity','observed_quantity',e.data->'observed_quantity','reserved_quantity',e.data->'reserved_quantity','incoming_quantity',e.data->'incoming_quantity',
  'checked_at',e.checked_at,'valid_until',e.valid_until,'units_per_order_unit',units,'requested_order_units',p_quantity,'requested_base_units',pieces,'purchase_rules_applied',p_apply_purchase_rules,
  'rule_id',r.id,'rule_revision',r.revision,'minimum_order_units',r.data->'minimum_order_units','order_multiple',r.data->'order_multiple','case_pack_base_units',r.data->'case_pack_base_units','offer_id',o.id,'offer_revision',o.revision,'public_note',e.data->>'public_note');
 return jsonb_build_object('valid',cardinality(errors)=0,'blockers',to_jsonb(errors),'snapshot',snap);
end$$;
revoke all on function public._check_supply_condition(bigint,text,integer,uuid,uuid,boolean) from public,anon,authenticated;
create or replace function public.check_supply_condition(p_product_id bigint,p_set_option_id text,p_quantity integer,p_evidence_id uuid,p_offer_id uuid default null,p_apply_purchase_rules boolean default true)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not exists(select 1 from public.members where auth_id=auth.uid() and(status='approved' or is_admin)) then raise exception 'SUPPLY_MEMBER_NOT_APPROVED' using errcode='42501';end if;
 return public._check_supply_condition(p_product_id,p_set_option_id,p_quantity,p_evidence_id,p_offer_id,p_apply_purchase_rules);
end$$;
revoke all on function public.check_supply_condition(bigint,text,integer,uuid,uuid,boolean) from public,anon;
grant execute on function public.check_supply_condition(bigint,text,integer,uuid,uuid,boolean) to authenticated;

create or replace function public.supply_evidence_api(p_body jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor public.members%rowtype;p public.products%rowtype;rec public.supply_condition_records%rowtype;head public.supply_condition_heads%rowtype;
 action text:=p_body->>'action';v_kind text;pid bigint;sid text;source text;supplier uuid;key uuid;payload jsonb;old_request public.supply_condition_requests%rowtype;d jsonb;v_status text;checked timestamptz;expires timestamptz;reference text;result jsonb;v text;n numeric;opt jsonb;units integer:=1;k text;
 q public.commercial_quotations%rowtype;rfq public.commercial_rfqs%rowtype;line jsonb;updated_lines jsonb:='[]';check_result jsonb;matched boolean:=false;
begin
 select * into actor from public.members where auth_id=auth.uid();
 if actor.id is null or(actor.status<>'approved' and not actor.is_admin) then raise exception 'SUPPLY_MEMBER_NOT_APPROVED' using errcode='42501';end if;
 if p_body is null or octet_length(p_body::text)>100000 then raise exception 'SUPPLY_INVALID_BODY';end if;
 if action='check' then return public._check_supply_condition((p_body->>'product_id')::bigint,p_body->>'set_option_id',(p_body->>'quantity')::integer,(p_body->>'evidence_id')::uuid,nullif(p_body->>'offer_id','')::uuid,true);end if;
 if action='snapshot' then
  pid:=(p_body->>'product_id')::bigint;sid:=coalesce(p_body->>'set_option_id','');select * into p from public.products where id=pid;
  if p.id is null or(p.status<>'active' and not actor.is_admin) then raise exception 'SUPPLY_PRODUCT_UNAVAILABLE';end if;
  result:=jsonb_build_object('product',jsonb_build_object('id',p.id,'name',p.name,'status',p.status,'set_options',coalesce((select jsonb_agg(jsonb_build_object('id',x->>'id','unitsPerSet',x->'unitsPerSet','description',x->>'description')) from jsonb_array_elements(coalesce(p.set_options,'[]')) x),'[]')),
   'availability',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'revision',r.revision,'status',r.status,'basis',r.data->>'basis','available_quantity',r.data->'available_quantity','observed_quantity',r.data->'observed_quantity','reserved_quantity',r.data->'reserved_quantity','incoming_quantity',r.data->'incoming_quantity','units_per_order_unit',r.data->'units_per_order_unit','checked_at',r.checked_at,'valid_until',r.valid_until,'expired',r.valid_until is null or r.valid_until<=now(),'revoked',exists(select 1 from public.supply_condition_revocations z where z.record_id=r.id),'public_note',r.data->>'public_note')) from public.supply_condition_heads h join public.supply_condition_records r on r.id=h.current_record_id where h.kind='availability' and h.product_id=pid and h.set_option_id=sid),'[]'),
   'purchase_rule',coalesce((select jsonb_build_object('id',r.id,'revision',r.revision,'status',r.status,'minimum_order_units',r.data->'minimum_order_units','order_multiple',r.data->'order_multiple','case_pack_base_units',r.data->'case_pack_base_units','units_per_order_unit',r.data->'units_per_order_unit','checked_at',r.checked_at,'valid_until',r.valid_until,'expired',r.valid_until is null or r.valid_until<=now(),'revoked',exists(select 1 from public.supply_condition_revocations z where z.record_id=r.id)) from public.supply_condition_heads h join public.supply_condition_records r on r.id=h.current_record_id where h.kind='purchase_rule' and h.product_id=pid and h.set_option_id=sid and h.source_key='purchase'),jsonb_build_object('status','unknown')));
  if actor.is_admin and coalesce((p_body->>'admin')::boolean,false) then
   result:=result||jsonb_build_object('records',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (select z.*,exists(select 1 from public.supply_condition_heads h where h.current_record_id=z.id) as is_current from public.supply_condition_records z where z.product_id=pid and z.set_option_id=sid and (exists(select 1 from public.supply_condition_heads h where h.current_record_id=z.id) or z.id in(select recent.id from public.supply_condition_records recent where recent.product_id=pid and recent.set_option_id=sid order by recent.created_at desc limit 50)))r),'[]'),
   'suppliers',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'status',status,'is_internal',is_internal) order by name) from public.suppliers),'[]'));
  elsif coalesce((p_body->>'admin')::boolean,false) then raise exception 'SUPPLY_ADMIN_REQUIRED' using errcode='42501';end if;
  return result;
 end if;
 if not actor.is_admin then raise exception 'SUPPLY_ADMIN_REQUIRED' using errcode='42501';end if;
 key:=(p_body->>'key')::uuid;if key is null then raise exception 'SUPPLY_KEY_REQUIRED';end if;
 payload:=p_body-'key';perform pg_advisory_xact_lock(hashtextextended(actor.id::text||key::text,0));
 select * into old_request from public.supply_condition_requests where actor_id=actor.id and request_key=key;
 if old_request.request_key is not null then if old_request.payload<>payload then raise exception 'SUPPLY_IDEMPOTENCY_CONFLICT';end if;return old_request.result||jsonb_build_object('reused',true);end if;
 if action='revoke' then
  select * into rec from public.supply_condition_records where id=(p_body->>'record_id')::uuid for update;
  if rec.id is null then raise exception 'SUPPLY_RECORD_NOT_FOUND';end if;
  if length(trim(coalesce(p_body->>'reason','')))<3 then raise exception 'SUPPLY_REASON_REQUIRED';end if;
  insert into public.supply_condition_revocations(record_id,actor_id,reason) values(rec.id,actor.id,left(trim(p_body->>'reason'),2000));
  insert into public.supply_condition_events(record_id,actor_id,action) values(rec.id,actor.id,'revoked');result:=jsonb_build_object('record_id',rec.id,'revoked',true);
 elsif action='bind_quotation' then
  select * into q from public.commercial_quotations where id=(p_body->>'quotation_id')::uuid for update;
  if q.id is null or q.status<>'draft' then raise exception 'SUPPLY_QUOTATION_IMMUTABLE';end if;
  if q.revision is distinct from (p_body->>'expected_revision')::integer then raise exception 'SUPPLY_QUOTATION_CONFLICT';end if;
  pid:=(p_body->>'product_id')::bigint;sid:=coalesce(p_body->>'set_option_id','');
  for line in select value from jsonb_array_elements(q.lines) loop
   if (line->>'product_id')::bigint=pid and coalesce(line->>'set_option_id','')=sid then
    check_result:=public._check_supply_condition(pid,sid,(line->>'quantity')::integer,(p_body->>'evidence_id')::uuid,nullif(p_body->>'offer_id','')::uuid,true);
    if check_result->>'valid' is distinct from 'true' then raise exception 'SUPPLY_CONDITION_REVIEW_REQUIRED:%',check_result->'blockers';end if;
    if (check_result#>>'{snapshot,units_per_order_unit}')::integer is distinct from (line->>'units_per_set')::integer then raise exception 'SUPPLY_PACK_CHANGED';end if;
    updated_lines:=updated_lines||jsonb_build_array(line||jsonb_build_object('supply_condition',check_result->'snapshot'));matched:=true;
   else updated_lines:=updated_lines||jsonb_build_array(line);end if;
  end loop;
  if not matched then raise exception 'SUPPLY_QUOTATION_LINE_NOT_FOUND';end if;
  update public.commercial_quotations set lines=updated_lines where id=q.id;
  insert into public.supply_condition_events(quotation_id,actor_id,action) values(q.id,actor.id,'bound');result:=jsonb_build_object('quotation_id',q.id,'revision',q.revision,'bound',true);
 elsif action in('save_availability','save_offer','save_rule') then
  v_kind:=case action when 'save_availability' then 'availability' when 'save_offer' then 'offer' else 'purchase_rule' end;
  pid:=(p_body->>'product_id')::bigint;sid:=coalesce(p_body->>'set_option_id','');select * into p from public.products where id=pid;
  if p.id is null then raise exception 'SUPPLY_PRODUCT_UNAVAILABLE';end if;
  if sid<>'' then select value into opt from jsonb_array_elements(coalesce(p.set_options,'[]')) where value->>'id'=sid;
   if opt is null then raise exception 'SUPPLY_OPTION_UNAVAILABLE';end if;units:=coalesce((opt->>'unitsPerSet')::integer,0);end if;
  if units<=0 then raise exception 'SUPPLY_INVALID_UNITS';end if;
  supplier:=case when v_kind='purchase_rule' then null else nullif(p_body->>'supplier_id','')::uuid end;
  if supplier is not null and not exists(select 1 from public.suppliers where id=supplier) then raise exception 'SUPPLY_SUPPLIER_NOT_FOUND';end if;
  source:=case v_kind when 'offer' then supplier::text when 'purchase_rule' then 'purchase' else trim(p_body->>'source_key') end;
  if source is null or length(source) not between 1 and 100 then raise exception 'SUPPLY_SOURCE_REQUIRED';end if;
  v_status:=p_body->>'status';if v_status not in('draft','confirmed','paused') or v_status is null then raise exception 'SUPPLY_INVALID_STATUS';end if;
  checked:=nullif(p_body->>'checked_at','')::timestamptz;expires:=nullif(p_body->>'valid_until','')::timestamptz;reference:=nullif(trim(p_body->>'evidence_reference'),'');d:=coalesce(p_body->'data','{}');
  if jsonb_typeof(d)<>'object' then raise exception 'SUPPLY_INVALID_DATA';end if;
  if checked>now() or(expires is not null and checked is not null and expires<=checked) then raise exception 'SUPPLY_INVALID_TIME';end if;
  if v_status='confirmed' and(checked is null or expires is null or length(coalesce(reference,''))<3 or upper(reference) in('UNKNOWN','PENDING','N/A')) then raise exception 'SUPPLY_EVIDENCE_PENDING';end if;
  if v_kind='availability' then
   if d->>'basis' is null or d->>'basis' not in('unknown','physical','supplier','incoming') then raise exception 'SUPPLY_BASIS_REQUIRED';end if;
   foreach k in array array['available_quantity','observed_quantity','reserved_quantity','incoming_quantity'] loop
    v:=d->>k;if v is not null and(v !~ '^[0-9]+$' or length(v)>9) then raise exception 'SUPPLY_INVALID_QUANTITY';end if;
   end loop;
   if d->>'basis'='unknown' and d->>'available_quantity' is not null then raise exception 'SUPPLY_UNKNOWN_CANNOT_PROMISE';end if;
   if d->>'basis'='supplier' and supplier is null then raise exception 'SUPPLY_SOURCE_REQUIRED';end if;
   if v_status='confirmed' and(d->>'basis'='unknown' or d->>'available_quantity' is null or(d->>'basis'='physical' and d->>'observed_quantity' is null)) then raise exception 'SUPPLY_EVIDENCE_PENDING';end if;
   if d->>'basis'='physical' and d->>'observed_quantity' is not null and d->>'available_quantity' is not null and (d->>'available_quantity')::bigint>(d->>'observed_quantity')::bigint then raise exception 'SUPPLY_PHYSICAL_QUANTITY_CONFLICT';end if;
   d:=jsonb_build_object('basis',d->>'basis','available_quantity',nullif(d->>'available_quantity','')::bigint,'observed_quantity',nullif(d->>'observed_quantity','')::bigint,'reserved_quantity',nullif(d->>'reserved_quantity','')::bigint,'incoming_quantity',nullif(d->>'incoming_quantity','')::bigint,'units_per_order_unit',units,'public_note',left(coalesce(d->>'public_note',''),1000));
  elsif v_kind='purchase_rule' then
   foreach k in array array['minimum_order_units','order_multiple','case_pack_base_units'] loop
    v:=d->>k;if v is not null and(v !~ '^[1-9][0-9]*$' or length(v)>7) then raise exception 'SUPPLY_INVALID_PURCHASE_RULE';end if;
   end loop;
   if v_status='confirmed' and(d->>'minimum_order_units' is null or d->>'order_multiple' is null) then raise exception 'SUPPLY_PURCHASE_RULE_PENDING';end if;
   d:=jsonb_build_object('minimum_order_units',nullif(d->>'minimum_order_units','')::integer,'order_multiple',nullif(d->>'order_multiple','')::integer,'case_pack_base_units',nullif(d->>'case_pack_base_units','')::integer,'units_per_order_unit',units);
  else
   if supplier is null then raise exception 'SUPPLY_SOURCE_REQUIRED';end if;
   if v_status='confirmed' and exists(select 1 from public.suppliers where id=supplier and status='paused') then raise exception 'SUPPLIER_PAUSED';end if;
   if d->>'unit_cost' is not null then n:=(d->>'unit_cost')::numeric;if n<0 or n>100000000 or n<>round(n,4) then raise exception 'SUPPLY_INVALID_COST';end if;end if;
   if d->>'currency' is not null and d->>'currency' !~ '^[A-Z]{3}$' then raise exception 'SUPPLY_INVALID_CURRENCY';end if;
   if d->>'units_per_purchase' is not null and(d->>'units_per_purchase' !~ '^[1-9][0-9]*$' or length(d->>'units_per_purchase')>7) then raise exception 'SUPPLY_INVALID_UNITS';end if;
   if v_status='confirmed' and(d->>'unit_cost' is null or d->>'currency' is null or d->>'units_per_purchase' is null) then raise exception 'SUPPLY_OFFER_PENDING';end if;
   d:=jsonb_build_object('unit_cost',nullif(d->>'unit_cost','')::numeric,'currency',d->>'currency','units_per_purchase',nullif(d->>'units_per_purchase','')::integer,'lead_time_note',nullif(left(trim(d->>'lead_time_note'),2000),''));
  end if;
  insert into public.supply_condition_heads(kind,product_id,set_option_id,source_key) values(v_kind,pid,sid,source) on conflict do nothing;
  select * into head from public.supply_condition_heads where supply_condition_heads.kind=v_kind and product_id=pid and set_option_id=sid and source_key=source for update;
  if head.revision is distinct from (p_body->>'expected_revision')::integer then raise exception 'SUPPLY_REVISION_CONFLICT';end if;
  insert into public.supply_condition_records(kind,product_id,set_option_id,source_key,supplier_id,revision,status,data,checked_at,valid_until,evidence_reference,actor_id)
  values(v_kind,pid,sid,source,supplier,head.revision+1,v_status,d,checked,expires,left(reference,4000),actor.id) returning * into rec;
  update public.supply_condition_heads set revision=rec.revision,current_record_id=rec.id where supply_condition_heads.kind=v_kind and product_id=pid and set_option_id=sid and source_key=source;
  insert into public.supply_condition_events(record_id,actor_id,action) values(rec.id,actor.id,action);result:=jsonb_build_object('record_id',rec.id,'revision',rec.revision);
 else raise exception 'SUPPLY_INVALID_ACTION';end if;
 insert into public.supply_condition_requests(actor_id,request_key,payload,result) values(actor.id,key,payload,result);return result;
end$$;
revoke all on function public.supply_evidence_api(jsonb) from public,anon;
grant execute on function public.supply_evidence_api(jsonb) to authenticated;

-- Only explicitly bound new RFQ lines opt in. Legacy manual-reviewed RFQ/direct checkout is unchanged.
create or replace function public.guard_bound_supply_condition() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare lines jsonb;line jsonb;c jsonb;result jsonb;
begin
 if tg_table_name='commercial_quotations' then
  if new.status is not distinct from old.status or new.status not in('issued','accepted') then return new;end if;lines:=new.lines;
 else lines:=new.rfq_acceptance->'lines';end if;
 for line in select value from jsonb_array_elements(coalesce(lines,'[]')) loop
  c:=line->'supply_condition';if c is null then continue;end if;
  result:=public._check_supply_condition((line->>'product_id')::bigint,line->>'set_option_id',(line->>'quantity')::integer,(c->>'evidence_id')::uuid,nullif(c->>'offer_id','')::uuid,true);
  if result->>'valid' is distinct from 'true' then raise exception 'SUPPLY_CONDITION_REVIEW_REQUIRED:%',result->'blockers';end if;
  if result->'snapshot' is distinct from c then raise exception 'SUPPLY_CONDITION_REVISION_CHANGED';end if;
 end loop;
 return new;
end$$;
create trigger quotation_bound_supply before update on public.commercial_quotations for each row execute function public.guard_bound_supply_condition();
create trigger order_bound_supply before insert on public.orders for each row execute function public.guard_bound_supply_condition();
revoke all on function public.guard_bound_supply_condition() from public,anon,authenticated;
commit;
