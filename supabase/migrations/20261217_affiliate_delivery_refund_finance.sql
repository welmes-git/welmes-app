begin;

alter table public.affiliate_program_settings
  add column commission_return_hold_days integer check (commission_return_hold_days between 0 and 180);
create table public.affiliate_refund_reviews (
  id uuid primary key default gen_random_uuid(),
  refund_id text not null references public.paypal_refunds(refund_id) on delete restrict,
  order_id text not null references public.orders(id) on delete restrict,
  order_line_id bigint not null references public.affiliate_order_lines(id) on delete restrict,
  refunded_product_minor bigint not null check (refunded_product_minor > 0),
  evidence_reference text not null check (length(trim(evidence_reference)) between 3 and 2000),
  allocation_basis text not null check (allocation_basis in ('provider_item_detail','admin_verified_invoice','return_receipt')),
  status text not null default 'submitted' check (status in ('submitted','approved','rejected')),
  submitted_by uuid not null,
  submitted_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_reason text,
  unique(refund_id,order_line_id),
  check (status <> 'approved' or (reviewed_by is not null and reviewed_at is not null))
);
alter table public.affiliate_refund_reviews enable row level security;
revoke all on public.affiliate_refund_reviews from public,anon,authenticated;

create index affiliate_refund_review_queue_idx on public.affiliate_refund_reviews(status,submitted_at);
create index affiliate_confirmed_ledger_line_idx on public.affiliate_commission_ledger(order_line_id,created_at desc)
  where transaction_type='confirmation';

create or replace function public.affiliate_set_return_hold_days(p_days integer,p_reason text)
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid();
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if p_days not between 0 and 180 or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then
    raise exception 'INVALID_RETURN_HOLD_POLICY' using errcode='22023';
  end if;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  select actor,'commission_return_hold_updated','program_settings','true',trim(p_reason),
    jsonb_build_object('commission_return_hold_days',commission_return_hold_days),
    jsonb_build_object('commission_return_hold_days',p_days)
  from public.affiliate_program_settings where id;
  update public.affiliate_program_settings set commission_return_hold_days=p_days,updated_at=now(),updated_by=actor where id;
  return p_days;
end;
$$;
revoke all on function public.affiliate_set_return_hold_days(integer,text) from public,anon;
grant execute on function public.affiliate_set_return_hold_days(integer,text) to authenticated;

create or replace function public.affiliate_enqueue_due_confirmations()
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare hold_days integer; queued integer;
begin
  select commission_return_hold_days into hold_days from public.affiliate_program_settings where id;
  if hold_days is null then return 0; end if;
  insert into public.affiliate_outbox(event_key,event_type,aggregate_id,payload)
  select 'affiliate-confirm-line:'||ol.id,'affiliate_commission_confirmation_due',ol.id::text,
    jsonb_build_object('order_line_id',ol.id,'attribution_id',ol.attribution_id)
  from public.affiliate_order_lines ol
  join public.affiliate_order_attributions a on a.id=ol.attribution_id
  join public.orders o on o.id=a.order_id and o.payment_status='paid' and o.status<>'cancelled'
    and not coalesce(o.payment_review_required,false) and coalesce(o.dispute_status,'') not in ('open','lost')
  join public.order_items oi on oi.id=ol.order_item_id
  where ol.currency='JPY' and ol.hold_reason is null
    and not exists(select 1 from public.affiliate_commission_ledger c where c.order_line_id=ol.id and c.transaction_type='confirmation')
    and (select coalesce(sum(sl.purchase_quantity),0)
         from public.order_shipment_lines sl join public.order_shipments s on s.id=sl.shipment_id
         where sl.order_item_id=oi.id)=oi.quantity
    and (select count(*) from public.order_shipment_lines sl join public.order_shipments s on s.id=sl.shipment_id
         where sl.order_item_id=oi.id)=
        (select count(*) from public.order_shipment_lines sl join public.order_shipments s on s.id=sl.shipment_id
         join lateral (select e.status,e.event_at from public.order_shipment_events e where e.shipment_id=s.id
           order by e.event_at desc,e.created_at desc limit 1) latest on true
         where sl.order_item_id=oi.id and latest.status='delivered')
    and not exists(select 1 from public.order_return_lines rl join public.order_shipment_lines sl on sl.id=rl.shipment_line_id
      join public.order_return_cases rc on rc.id=rl.return_id
      where sl.order_item_id=oi.id and not exists(select 1 from public.order_return_events re where re.return_id=rc.id and re.kind='closed'))
    and (select max(latest.event_at) from public.order_shipment_lines sl
      join public.order_shipments s on s.id=sl.shipment_id
      join lateral (select e.status,e.event_at from public.order_shipment_events e where e.shipment_id=s.id
        order by e.event_at desc,e.created_at desc limit 1) latest on true
      where sl.order_item_id=oi.id and latest.status='delivered') + make_interval(days=>hold_days) <= now()
  on conflict(event_key) do nothing;
  get diagnostics queued=row_count;
  return queued;
end;
$$;
revoke all on function public.affiliate_enqueue_due_confirmations() from public,anon,authenticated;
grant execute on function public.affiliate_enqueue_due_confirmations() to service_role;

create or replace function public.claim_affiliate_outbox(p_limit integer default 25)
returns setof public.affiliate_outbox
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if p_limit < 1 or p_limit > 100 then raise exception 'INVALID_AFFILIATE_OUTBOX_LIMIT' using errcode='22023'; end if;
  perform public.affiliate_enqueue_due_confirmations();
  return query
  with due as (
    select o.id from public.affiliate_outbox o
    where ((o.status in ('pending','failed') and o.available_at<=now())
       or (o.status='processing' and o.locked_at<now()-interval '5 minutes'))
    order by o.available_at,o.id limit p_limit for update skip locked
  )
  update public.affiliate_outbox o set status='processing',attempts=o.attempts+1,locked_at=now()
  from due where o.id=due.id returning o.*;
end;
$$;
revoke all on function public.claim_affiliate_outbox(integer) from public,anon,authenticated;
grant execute on function public.claim_affiliate_outbox(integer) to service_role;

create or replace function public.finish_affiliate_outbox(p_id bigint)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  event_row public.affiliate_outbox%rowtype;
  event_order_id text;
  line_row public.affiliate_order_lines%rowtype;
  paid_amount bigint;
  processed_count integer:=0;
  failure text;
begin
  select * into event_row from public.affiliate_outbox where id=p_id for update;
  if not found then return jsonb_build_object('ok',false,'code','EVENT_NOT_FOUND'); end if;
  if event_row.status<>'processing' then return jsonb_build_object('ok',event_row.status='processed','duplicate',true,'status',event_row.status); end if;
  begin
    if event_row.event_type='affiliate_order_paid' then
      event_order_id:=event_row.payload->>'order_id';
      if not exists(select 1 from public.orders o where o.id=event_order_id and o.payment_status='paid') then raise exception 'PAYMENT_STATE_NOT_SETTLED'; end if;
      insert into public.affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason)
      select a.partner_id,ol.id,'accrual','pending',floor(ol.eligible_net_minor::numeric*ol.direct_rate_bps/10000)::bigint,'JPY',
        'affiliate-accrual:'||ol.id::text,'verified_order_payment_recovery','Idempotent recovery of verified paid-order accrual'
      from public.affiliate_order_attributions a join public.affiliate_order_lines ol on ol.attribution_id=a.id
      where a.order_id=event_order_id and ol.currency='JPY' and ol.hold_reason is null
        and floor(ol.eligible_net_minor::numeric*ol.direct_rate_bps/10000)>0
      on conflict(idempotency_key) do nothing;
      if exists(select 1 from public.affiliate_order_attributions a join public.affiliate_order_lines ol on ol.attribution_id=a.id
        where a.order_id=event_order_id and ol.hold_reason is null and ol.currency='JPY'
          and floor(ol.eligible_net_minor::numeric*ol.direct_rate_bps/10000)>0
          and not exists(select 1 from public.affiliate_commission_ledger l where l.order_line_id=ol.id
            and l.transaction_type='accrual' and l.idempotency_key='affiliate-accrual:'||ol.id::text)) then
        raise exception 'COMMISSION_ACCRUAL_MISSING';
      end if;
    elsif event_row.event_type='affiliate_commission_confirmation_due' then
      select * into line_row from public.affiliate_order_lines where id=(event_row.payload->>'order_line_id')::bigint for update;
      if line_row.id is null then raise exception 'COMMISSION_LINE_NOT_FOUND'; end if;
      if exists(select 1 from public.affiliate_commission_ledger c where c.order_line_id=line_row.id and c.transaction_type='confirmation') then
        update public.affiliate_outbox set status='processed',processed_at=now(),locked_at=null,last_error=null where id=p_id;
        return jsonb_build_object('ok',true,'duplicate',true);
      end if;
      select o.id into event_order_id from public.affiliate_order_attributions a join public.orders o on o.id=a.order_id
        where a.id=line_row.attribution_id and o.payment_status='paid'
          and not coalesce(o.payment_review_required,false) and coalesce(o.dispute_status,'') not in ('open','lost');
      if event_order_id is null then raise exception 'PAYMENT_STATE_NOT_SETTLED'; end if;
      if (select commission_return_hold_days from public.affiliate_program_settings where id) is null then raise exception 'RETURN_HOLD_POLICY_NOT_APPROVED'; end if;
      if not exists(select 1 from public.order_items oi where oi.id=line_row.order_item_id
        and (select coalesce(sum(sl.purchase_quantity),0) from public.order_shipment_lines sl where sl.order_item_id=oi.id)=oi.quantity
        and not exists(select 1 from public.order_shipment_lines sl join public.order_shipments s on s.id=sl.shipment_id
          where sl.order_item_id=oi.id and (select e.status from public.order_shipment_events e where e.shipment_id=s.id order by e.event_at desc,e.created_at desc limit 1) is distinct from 'delivered')
        and not exists(select 1 from public.order_return_lines rl join public.order_shipment_lines sl on sl.id=rl.shipment_line_id
          join public.order_return_cases rc on rc.id=rl.return_id where sl.order_item_id=oi.id
          and not exists(select 1 from public.order_return_events re where re.return_id=rc.id and re.kind='closed'))
        and (select max(e.event_at) from public.order_shipment_lines sl join public.order_shipments s on s.id=sl.shipment_id
          join lateral(select ev.event_at,ev.status from public.order_shipment_events ev where ev.shipment_id=s.id order by ev.event_at desc,ev.created_at desc limit 1)e on true
          where sl.order_item_id=oi.id and e.status='delivered') + make_interval(days=>(select commission_return_hold_days from public.affiliate_program_settings where id)) <= now()) then
        raise exception 'DELIVERY_OR_RETURN_HOLD_PENDING';
      end if;
      select amount_minor into paid_amount from public.affiliate_commission_ledger
        where order_line_id=line_row.id and transaction_type='accrual' and idempotency_key='affiliate-accrual:'||line_row.id::text;
      if paid_amount is null then raise exception 'COMMISSION_ACCRUAL_MISSING'; end if;
      insert into public.affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason)
      select a.partner_id,line_row.id,'confirmation','confirmed',paid_amount,'JPY','affiliate-confirmation:'||line_row.id::text,
        event_row.event_key,'Delivery and approved return-hold conditions satisfied'
      from public.affiliate_order_attributions a where a.id=line_row.attribution_id
      on conflict(idempotency_key) do nothing;
    elsif event_row.event_type='affiliate_refund_review' then
      event_order_id:=event_row.payload->>'order_id';
      insert into public.affiliate_risk_flags(partner_id,order_id,severity,reason_code,evidence,source_event)
      select a.partner_id,event_order_id,'high','refund_requires_product_allocation',
        jsonb_build_object('refund_id',event_row.payload->>'refund_id','currency',event_row.payload->>'currency'),event_row.event_key
      from public.affiliate_order_attributions a where a.order_id=event_order_id
      on conflict(source_event) where source_event is not null do nothing;
      get diagnostics processed_count=row_count;
      if processed_count=0 and not exists(select 1 from public.affiliate_risk_flags f where f.source_event=event_row.event_key) then raise exception 'ATTRIBUTION_NOT_FOUND'; end if;
    elsif event_row.event_type='affiliate_dispute_review' then
      event_order_id:=event_row.payload->>'order_id';
      insert into public.affiliate_risk_flags(partner_id,order_id,severity,reason_code,evidence,source_event)
      select a.partner_id,event_order_id,'critical','payment_dispute_review',
        jsonb_build_object('dispute_id',event_row.payload->>'dispute_id','status',event_row.payload->>'status'),event_row.event_key
      from public.affiliate_order_attributions a where a.order_id=event_order_id
      on conflict(source_event) where source_event is not null do nothing;
      get diagnostics processed_count=row_count;
      if processed_count=0 and not exists(select 1 from public.affiliate_risk_flags f where f.source_event=event_row.event_key) then raise exception 'ATTRIBUTION_NOT_FOUND'; end if;
    else raise exception 'UNSUPPORTED_AFFILIATE_EVENT';
    end if;
    update public.affiliate_outbox set status='processed',processed_at=now(),locked_at=null,last_error=null where id=p_id;
    return jsonb_build_object('ok',true,'event_id',p_id,'event_type',event_row.event_type);
  exception when others then
    failure:=left(sqlerrm,300);
    update public.affiliate_outbox set status='failed',locked_at=null,last_error=failure,
      available_at=now()+make_interval(secs=>least(86400,5*(2^least(attempts,14))::integer)) where id=p_id;
    return jsonb_build_object('ok',false,'event_id',p_id,'code',failure,'attempts',event_row.attempts);
  end;
end;
$$;
revoke all on function public.finish_affiliate_outbox(bigint) from public,anon,authenticated;
grant execute on function public.finish_affiliate_outbox(bigint) to service_role;

create or replace function public.record_affiliate_dispute_review()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if tg_op='INSERT' or old.status is distinct from new.status or old.event_id is distinct from new.event_id then
    insert into public.affiliate_outbox(event_key,event_type,aggregate_id,payload,last_error)
    select 'affiliate-dispute:'||new.dispute_id||':'||new.event_id,'affiliate_dispute_review',new.order_id,
      jsonb_build_object('order_id',new.order_id,'dispute_id',new.dispute_id,'status',new.status),
      'Chargeback amount is not itemized by product; affiliate balance remains held for review'
    where exists(select 1 from public.affiliate_order_attributions a where a.order_id=new.order_id)
    on conflict(event_key) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.record_affiliate_dispute_review() from public,anon,authenticated;
create trigger affiliate_dispute_requires_finance_review after insert or update of status,event_id on public.paypal_disputes
  for each row execute function public.record_affiliate_dispute_review();

create or replace function public.submit_affiliate_refund_allocation(
  p_refund_id text,p_order_line_id bigint,p_refunded_product_minor bigint,p_evidence_reference text,p_allocation_basis text
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); refund_row public.paypal_refunds%rowtype; line_row public.affiliate_order_lines%rowtype; review_id uuid; existing_review_id uuid; allocated_refund bigint;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  select * into refund_row from public.paypal_refunds where refund_id=p_refund_id and status='COMPLETED' for update;
  select ol.* into line_row from public.affiliate_order_lines ol join public.affiliate_order_attributions a on a.id=ol.attribution_id
    where ol.id=p_order_line_id and a.order_id=refund_row.order_id for share of ol;
  if refund_row.refund_id is null or line_row.id is null or refund_row.currency<>'JPY'
    or p_refunded_product_minor<=0 or length(trim(coalesce(p_evidence_reference,''))) not between 3 and 2000
    or p_allocation_basis not in ('provider_item_detail','admin_verified_invoice','return_receipt') then raise exception 'INVALID_REFUND_ALLOCATION'; end if;
  if p_refunded_product_minor > line_row.eligible_net_minor - coalesce((select sum(r.refunded_product_minor) from public.affiliate_refund_reviews r
    where r.order_line_id=line_row.id and r.status='approved'),0) then raise exception 'REFUND_ALLOCATION_EXCEEDS_ELIGIBLE_LINE'; end if;
  select id into existing_review_id from public.affiliate_refund_reviews where refund_id=p_refund_id and order_line_id=p_order_line_id for update;
  select coalesce(sum(r.refunded_product_minor),0)::bigint into allocated_refund from public.affiliate_refund_reviews r
    where r.refund_id=p_refund_id and r.status in ('submitted','approved') and r.id is distinct from existing_review_id;
  if allocated_refund+p_refunded_product_minor>floor(refund_row.amount)::bigint then raise exception 'REFUND_ALLOCATION_EXCEEDS_PROVIDER_REFUND'; end if;
  insert into public.affiliate_refund_reviews(refund_id,order_id,order_line_id,refunded_product_minor,evidence_reference,allocation_basis,submitted_by)
  values(p_refund_id,refund_row.order_id,p_order_line_id,p_refunded_product_minor,trim(p_evidence_reference),p_allocation_basis,actor)
  on conflict(refund_id,order_line_id) do update set evidence_reference=excluded.evidence_reference,refunded_product_minor=excluded.refunded_product_minor,
    allocation_basis=excluded.allocation_basis,submitted_by=excluded.submitted_by,submitted_at=now(),status='submitted',reviewed_by=null,reviewed_at=null
  where affiliate_refund_reviews.status<>'approved'
  returning id into review_id;
  if review_id is null then raise exception 'REFUND_ALLOCATION_ALREADY_APPROVED'; end if;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
  values(actor,'refund_allocation_submitted','refund_review',review_id::text,'Evidence-backed product principal allocation submitted',
    jsonb_build_object('refund_id',p_refund_id,'order_line_id',p_order_line_id,'amount_minor',p_refunded_product_minor,'basis',p_allocation_basis));
  return review_id;
end;
$$;
revoke all on function public.submit_affiliate_refund_allocation(text,bigint,bigint,text,text) from public,anon;
grant execute on function public.submit_affiliate_refund_allocation(text,bigint,bigint,text,text) to authenticated;

create or replace function public.approve_affiliate_refund_allocation(p_review_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); review_row public.affiliate_refund_reviews%rowtype; line_row public.affiliate_order_lines%rowtype; partner uuid; target_amount bigint; current_amount bigint; delta bigint; cumulative_refund bigint;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'REVIEW_REASON_REQUIRED'; end if;
  select * into review_row from public.affiliate_refund_reviews where id=p_review_id for update;
  if review_row.id is null then raise exception 'REFUND_REVIEW_NOT_FOUND'; end if;
  if review_row.status='approved' then return jsonb_build_object('ok',true,'duplicate',true); end if;
  if review_row.status<>'submitted' or review_row.submitted_by=actor then raise exception 'REFUND_REVIEW_REQUIRES_SECOND_ADMIN'; end if;
  select * into line_row from public.affiliate_order_lines where id=review_row.order_line_id for update;
  select partner_id into partner from public.affiliate_order_attributions where id=line_row.attribution_id;
  perform 1 from public.affiliate_accounts where id=partner for update;
  select coalesce(sum(r.refunded_product_minor),0) into cumulative_refund from public.affiliate_refund_reviews r
    where r.order_line_id=line_row.id and r.status='approved';
  cumulative_refund:=cumulative_refund+review_row.refunded_product_minor;
  if cumulative_refund>line_row.eligible_net_minor then raise exception 'REFUND_ALLOCATION_EXCEEDS_ELIGIBLE_LINE'; end if;
  target_amount:=floor((line_row.eligible_net_minor-cumulative_refund)::numeric*line_row.direct_rate_bps/10000)::bigint;
  select coalesce(sum(amount_minor),0) into current_amount from public.affiliate_commission_ledger
    where order_line_id=line_row.id and transaction_type in ('accrual','adjustment','reversal');
  delta:=target_amount-current_amount;
  update public.affiliate_refund_reviews set status='approved',reviewed_by=actor,reviewed_at=now(),review_reason=trim(p_reason) where id=review_row.id;
  if delta<>0 then
    insert into public.affiliate_commission_ledger(partner_id,order_line_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,actor_id)
    values(partner,line_row.id,'adjustment',case when target_amount=0 then 'reversed' else 'confirmed' end,delta,'JPY',
      'affiliate-refund-adjustment:'||review_row.refund_id||':'||line_row.id,'verified_product_refund','Approved product principal refund adjustment: '||trim(p_reason),actor)
    on conflict(idempotency_key) do nothing;
  end if;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'refund_allocation_approved','refund_review',review_row.id::text,trim(p_reason),
    jsonb_build_object('status',review_row.status,'current_net_commission_minor',current_amount),
    jsonb_build_object('status','approved','cumulative_refund_minor',cumulative_refund,'target_commission_minor',target_amount,'adjustment_minor',delta));
  return jsonb_build_object('ok',true,'duplicate',false,'target_commission_minor',target_amount,'adjustment_minor',delta);
end;
$$;
revoke all on function public.approve_affiliate_refund_allocation(uuid,text) from public,anon;
grant execute on function public.approve_affiliate_refund_allocation(uuid,text) to authenticated;

commit;
