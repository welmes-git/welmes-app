-- Prepared locally on 2026-10-19; never applied to a connected database by the audit.
-- Requires secure_checkout + paypal_webhooks. Deploy this before the new API.
begin;
alter table public.orders
  add column if not exists paypal_order_id text,
  add column if not exists payment_capture_inflight boolean not null default false,
  add column if not exists payment_capture_started_at timestamptz,
  add column if not exists payment_review_required boolean not null default false,
  add column if not exists legacy_dispute_review_required boolean not null default false,
  add column if not exists refunded_amount numeric not null default 0,
  add column if not exists refund_currency text;
create unique index if not exists orders_paypal_order_id_unique on public.orders(paypal_order_id) where paypal_order_id is not null;
create unique index if not exists orders_paypal_capture_unique on public.orders(payment_reference) where payment_provider='paypal' and payment_reference is not null;
-- Preserve historical contradictions for investigation without allowing dispatch.
update public.orders set payment_review_required=true where payment_provider='paypal' and status='cancelled' and payment_status='paid';
-- Existing orders lack a dispute id/version ledger. Do not let a different new
-- dispute's resolution silently clear their historical hold.
update public.orders set payment_review_required=true,legacy_dispute_review_required=true
 where payment_provider='paypal' and dispute_status in ('open','lost','resolved');

create table if not exists public.paypal_refunds (
  refund_id text primary key, order_id text not null references public.orders(id),
  capture_id text not null, amount numeric not null check(amount>0), currency text not null,
  status text not null check(status in ('PENDING','COMPLETED','FAILED','CANCELLED')),
  provider_updated_at timestamptz, event_id text not null, created_at timestamptz not null default now()
);
create table if not exists public.paypal_disputes (
  dispute_id text primary key, order_id text not null references public.orders(id),
  status text not null check(status in ('open','resolved','lost','won')),
  provider_updated_at timestamptz not null, event_id text not null
);
create table if not exists public.payment_reconciliation_events (
 id bigint generated always as identity primary key,order_id text not null references public.orders(id),
 actor_id uuid not null,reason text not null,evidence jsonb not null,created_at timestamptz not null default now()
);
alter table public.paypal_refunds enable row level security;
alter table public.paypal_disputes enable row level security;
alter table public.payment_reconciliation_events enable row level security;
revoke all on public.paypal_refunds,public.paypal_disputes,public.payment_reconciliation_events from public,anon,authenticated;

-- Keep old API callers safe during rollout: guard table writes as well as RPCs.
create or replace function public.guard_payment_integrity()
returns trigger language plpgsql set search_path=public as $$
begin
  if current_user not in ('postgres','supabase_admin','service_role')
     and row(new.payment_status,new.payment_reference,new.paid_amount,new.paid_currency,new.paid_at,
       new.paypal_order_id,new.payment_capture_inflight,new.payment_review_required,new.legacy_dispute_review_required,
       new.refunded_amount,new.refund_currency,new.dispute_status)
       is distinct from row(old.payment_status,old.payment_reference,old.paid_amount,old.paid_currency,old.paid_at,
       old.paypal_order_id,old.payment_capture_inflight,old.payment_review_required,old.legacy_dispute_review_required,
       old.refunded_amount,old.refund_currency,old.dispute_status) then
    raise exception 'SETTLEMENT_SERVICE_REQUIRED' using errcode='42501';
  end if;
  if old.status='cancelled' and new.status is distinct from old.status and new.payment_status='paid' then
    raise exception 'PAYMENT_RECONCILIATION_REQUIRED';
  end if;
  if new.payment_status='paid' and old.payment_status is distinct from 'paid'
     and (old.status='cancelled' or old.payment_status='refunded') then
    raise exception 'PAYMENT_RECONCILIATION_REQUIRED';
  end if;
  if new.status='cancelled' and old.status is distinct from 'cancelled'
     and old.payment_capture_inflight and new.payment_status<>'refunded' then
    raise exception 'CAPTURE_OUTCOME_UNKNOWN';
  end if;
  if new.status='cancelled' and old.status is distinct from 'cancelled' and new.payment_status='paid' then
    raise exception 'PAID_ORDER_REQUIRES_REFUND_REVIEW';
  end if;
  if new.status is distinct from old.status and new.status in ('processing','shipped','completed')
     and (new.dispute_status in ('open','lost') or new.payment_review_required) then
    raise exception 'PAYMENT_REVIEW_REQUIRED';
  end if;
  return new;
end $$;
drop trigger if exists guard_payment_integrity on public.orders;
create trigger guard_payment_integrity before update on public.orders for each row execute function public.guard_payment_integrity();

create or replace function public.guard_order_item_supplier_cost()
returns trigger language plpgsql set search_path=public as $$
begin
  new.set_option := new.set_option - 'sourcePrice';
  return new;
end $$;
drop trigger if exists guard_order_item_supplier_cost on public.order_items;
create trigger guard_order_item_supplier_cost before insert or update of set_option on public.order_items for each row execute function public.guard_order_item_supplier_cost();
update public.order_items set set_option=set_option-'sourcePrice' where set_option ? 'sourcePrice';

create or replace function public.payment_integrity_version()
returns integer language sql security definer set search_path=public as $$select 1$$;

create or replace function public.bind_paypal_order(p_order_id text,p_paypal_order_id text)
returns void language plpgsql security definer set search_path=public as $$
declare o public.orders;
begin
 select * into o from public.orders where id=p_order_id for update;
 if o.id is null then raise exception 'ORDER_NOT_FOUND';end if;
 if o.payment_provider is distinct from 'paypal' then raise exception 'PAYPAL_PAYMENT_METHOD_REQUIRED';end if;
 if nullif(trim(p_paypal_order_id),'') is null then raise exception 'INVALID_PAYPAL_ORDER_ID';end if;
 if o.status='cancelled' or o.payment_status in ('paid','refunded') then raise exception 'PAYMENT_RECONCILIATION_REQUIRED';end if;
 if o.paypal_order_id is not null and o.paypal_order_id<>p_paypal_order_id then raise exception 'PAYPAL_ORDER_MISMATCH';end if;
 update public.orders set paypal_order_id=p_paypal_order_id where id=p_order_id;
end $$;

-- Acquiring this durable flag and checking cancellation share the order row lock.
-- Unknown outcomes keep the flag set until verified settlement/reconciliation.
create or replace function public.begin_paypal_capture(p_order_id text,p_paypal_order_id text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.orders;
begin
 select * into o from public.orders where id=p_order_id for update;
 if o.id is null then raise exception 'ORDER_NOT_FOUND';end if;
 if o.payment_provider is distinct from 'paypal' then raise exception 'PAYPAL_PAYMENT_METHOD_REQUIRED';end if;
 if o.status='cancelled' or o.payment_status='refunded' then raise exception 'PAYMENT_RECONCILIATION_REQUIRED';end if;
 if o.paypal_order_id is distinct from p_paypal_order_id then raise exception 'PAYPAL_ORDER_MISMATCH';end if;
 if o.payment_review_required then raise exception 'PAYMENT_RECONCILIATION_REQUIRED';end if;
 if o.payment_status='paid' then return jsonb_build_object('already_paid',true);end if;
 update public.orders set payment_capture_inflight=true,payment_capture_started_at=coalesce(payment_capture_started_at,now()) where id=p_order_id;
 return jsonb_build_object('already_paid',false,'requery_first',o.payment_capture_inflight,
  'retry_capture_allowed',o.payment_capture_started_at is null or o.payment_capture_started_at>now()-interval '6 hours');
end $$;

create or replace function public.review_paypal_payment(p_order_id text,p_reason text,p_reference text default null)
returns void language plpgsql security definer set search_path=public as $$
begin
 update public.orders set payment_review_required=true,payment_error=left(p_reason,500),
 payment_reference=coalesce(payment_reference,p_reference) where id=p_order_id;
end $$;

-- Old servers call this on every provider exception. They cannot distinguish a
-- response loss from a decline, so preserve a PayPal reservation during rollout.
create or replace function public.fail_order_payment(p_order_id text,p_reason text,p_reference text default null)
returns void language plpgsql security definer set search_path=public as $$
begin
 update public.orders set
  payment_status=case when payment_provider='paypal' then payment_status else 'failed' end,
  payment_error=left(coalesce(p_reason,'unknown'),500),
  payment_reference=coalesce(payment_reference,p_reference),
  payment_review_required=payment_review_required or coalesce(payment_provider='paypal',false),
  payment_capture_inflight=payment_capture_inflight or coalesce(payment_provider='paypal',false)
 where id=p_order_id and payment_status not in ('paid','refunded');
end $$;

create or replace function public.mark_order_paid(p_order_id text,p_reference text,p_amount numeric,p_currency text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.orders;
begin
 select * into o from public.orders where id=p_order_id for update;
 if o.id is null then raise exception 'ORDER_NOT_FOUND';end if;
 if o.status='cancelled' or o.payment_status='refunded' then raise exception 'PAYMENT_RECONCILIATION_REQUIRED';end if;
 if nullif(trim(p_reference),'') is null or p_amount is null or p_amount<=0 then raise exception 'INVALID_CAPTURE';end if;
 if o.payment_status='paid' then
  if o.payment_reference is distinct from p_reference then raise exception 'ALREADY_PAID_WITH_DIFFERENT_REFERENCE';end if;
  if o.paid_amount is distinct from p_amount or upper(o.paid_currency) is distinct from upper(p_currency) then raise exception 'CAPTURE_DETAILS_MISMATCH';end if;
  return jsonb_build_object('order_id',o.id,'status',o.status,'already_paid',true);
 end if;
 if o.charge_amount is null or p_amount<>o.charge_amount then raise exception 'AMOUNT_MISMATCH';end if;
 if o.charge_currency is null or upper(p_currency) is distinct from upper(o.charge_currency) then raise exception 'CURRENCY_MISMATCH';end if;
 if o.payment_review_required then raise exception 'PAYMENT_RECONCILIATION_REQUIRED';end if;
 update public.orders set payment_status='paid',payment_reference=p_reference,paid_amount=p_amount,
 paid_currency=upper(p_currency),paid_at=now(),payment_error=null,payment_capture_inflight=false,
 status=case when status='pending' then 'processing' else status end where id=p_order_id;
 return jsonb_build_object('order_id',o.id,'already_paid',false);
end $$;

-- Evidence must come from the server's authenticated PayPal GET, never the
-- browser. Cancellation/refunds and inconclusive disputes require a separate
-- stock/financial decision and cannot be released through this recovery path.
create or replace function public.reconcile_paypal_capture(p_order_id text,p_reference text,p_amount numeric,p_currency text,p_actor_id uuid,p_reason text,p_evidence jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare o public.orders;result jsonb;
begin
 select * into o from public.orders where id=p_order_id for update;
 if o.id is null then raise exception 'ORDER_NOT_FOUND';end if;
 if p_actor_id is null or nullif(trim(p_reason),'') is null or length(p_reason)>1000 then raise exception 'RECONCILIATION_EVIDENCE_REQUIRED';end if;
 perform 1 from public.members where auth_id=p_actor_id and is_admin for share;
 if not found then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if o.status='cancelled' or o.payment_status='refunded' or o.refunded_amount>0 or o.legacy_dispute_review_required or o.dispute_status in ('open','lost','resolved') then raise exception 'MANUAL_FULFILMENT_REVIEW_REQUIRED';end if;
 if o.paypal_order_id is null or p_evidence->>'paypal_order_id' is distinct from o.paypal_order_id
   or p_evidence->>'capture_id' is distinct from p_reference or p_evidence->>'custom_id' is distinct from o.id
   or p_evidence->>'capture_status' is distinct from 'COMPLETED' then raise exception 'RECONCILIATION_EVIDENCE_MISMATCH';end if;
 if p_amount is distinct from o.charge_amount or upper(p_currency) is distinct from upper(o.charge_currency) then raise exception 'RECONCILIATION_AMOUNT_MISMATCH';end if;
 update public.orders set payment_review_required=false,payment_capture_inflight=false,payment_error=null where id=o.id;
 result:=public.mark_order_paid(o.id,p_reference,p_amount,p_currency);
 insert into public.payment_reconciliation_events(order_id,actor_id,reason,evidence) values(o.id,p_actor_id,trim(p_reason),p_evidence);
 return result;
end $$;

-- The legacy refund RPC lacks currency, refund id and provider status. It cannot
-- prove even a full refund; keep its signature but fail closed for old callers.
create or replace function public.refund_order(p_reference text,p_amount numeric default null,p_reason text default null,p_order_id text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
begin raise exception 'ATOMIC_PAYPAL_WEBHOOK_REQUIRED';end $$;
create or replace function public.flag_order_dispute(p_reference text,p_status text,p_reason text default null,p_order_id text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
begin raise exception 'ATOMIC_PAYPAL_WEBHOOK_REQUIRED';end $$;

-- Signed event insertion, locks, provider ledger, order mutation and outcome
-- commit together. A failure rolls everything back and a redelivery can retry.
create or replace function public.apply_paypal_webhook_event(p_event jsonb,p_decision jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
 eid text:=p_event->>'id'; typ text:=p_event->>'event_type'; action text:=p_decision->>'action';
 ref text:=nullif(p_decision->>'reference',''); oid text:=nullif(p_decision->>'orderId','');
 existing public.paypal_webhook_events; o public.orders; d public.paypal_disputes; r public.paypal_refunds;
 v_outcome text; amount numeric; currency text; rid text; rstatus text; total_refunded numeric;
 did text; ds text; provider_time timestamptz; item public.order_items; units integer;
begin
 if nullif(eid,'') is null then raise exception 'MISSING_EVENT_ID';end if;
 insert into public.paypal_webhook_events(event_id,event_type,payload) values(eid,typ,p_event) on conflict(event_id) do nothing;
 select * into existing from public.paypal_webhook_events where event_id=eid for update;
 if existing.outcome is not null then return jsonb_build_object('duplicate',true,'outcome',existing.outcome);end if;
 if action='ignore' then
  v_outcome:=coalesce(p_decision->>'reason','ignored');
 else
  if action in ('capture','review') then
   select * into o from public.orders where (ref is not null and payment_reference=ref)
      or (nullif(p_decision->>'paypalOrderId','') is not null and paypal_order_id=p_decision->>'paypalOrderId') for update;
  else
   select * into o from public.orders where ref is not null and payment_reference=ref for update;
  end if;
  if o.id is null then raise exception 'PAYPAL_REFERENCE_NOT_MATCHED';end if;
  if oid is not null and oid<>o.id then raise exception 'PAYPAL_ORDER_MISMATCH';end if;
  update public.paypal_webhook_events set order_id=o.id where event_id=eid;
  if action='capture' then
   if o.status='cancelled' or o.payment_status='refunded' then
    perform public.review_paypal_payment(o.id,'Completed capture received after cancellation/refund',ref);
    v_outcome:='capture_requires_reconciliation';
   else
    perform public.mark_order_paid(o.id,ref,(p_decision->>'amount')::numeric,p_decision->>'currency');
    v_outcome:='paid';
   end if;
  elsif action='refund' then
   rid:=nullif(p_decision->>'refundId',''); amount:=(p_decision->>'amount')::numeric;
   currency:=upper(p_decision->>'currency'); rstatus:=upper(p_decision->>'refundStatus');
   if rid is null or amount is null or amount<=0 or rstatus is null or rstatus not in ('PENDING','COMPLETED','FAILED','CANCELLED') then raise exception 'INVALID_REFUND';end if;
   if o.paid_amount is null or currency is distinct from upper(o.paid_currency) then raise exception 'REFUND_CURRENCY_MISMATCH';end if;
   if amount<>round(amount,case when currency='JPY' then 0 else 2 end) then raise exception 'INVALID_REFUND_PRECISION';end if;
   select * into r from public.paypal_refunds where refund_id=rid for update;
   if r.refund_id is not null and (r.order_id<>o.id or r.capture_id<>ref or r.amount<>amount or r.currency<>currency) then raise exception 'REFUND_DETAILS_MISMATCH';end if;
   if r.status='COMPLETED' then v_outcome:='already_refunded';
   else
    insert into public.paypal_refunds(refund_id,order_id,capture_id,amount,currency,status,provider_updated_at,event_id)
     values(rid,o.id,ref,amount,currency,rstatus,nullif(p_decision->>'providerUpdatedAt','')::timestamptz,eid)
     on conflict(refund_id) do update set status=excluded.status,provider_updated_at=excluded.provider_updated_at,event_id=excluded.event_id;
    select coalesce(sum(f.amount),0) into total_refunded from public.paypal_refunds f where f.order_id=o.id and f.status='COMPLETED';
    if total_refunded>o.paid_amount then raise exception 'REFUND_EXCEEDS_CAPTURE';end if;
    update public.orders set refunded_amount=total_refunded,refund_currency=currency,
     payment_review_required=true,payment_error='PayPal refund requires fulfilment review' where id=o.id;
    if total_refunded=o.paid_amount and o.payment_status<>'refunded' then
     -- Existing full-refund reservation policy, now gated on a verified total.
     if o.status in ('pending','processing') then
      for item in select * from public.order_items where order_id=o.id loop
       units:=item.quantity*greatest(coalesce((item.set_option->>'unitsPerSet')::int,1),1);
       update public.products set stock=stock+units where id=(item.product_snapshot->>'id')::int;
      end loop;
     end if;
     update public.orders set payment_status='refunded',payment_capture_inflight=false,
      status=case when status in ('pending','processing') then 'cancelled' else status end where id=o.id;
     v_outcome:='refunded';
    elsif rstatus='COMPLETED' then v_outcome:='partially_refunded';
    else v_outcome:='refund_'||lower(rstatus);end if;
   end if;
  elsif action='dispute' then
   did:=nullif(p_decision->>'disputeId','');ds:=p_decision->>'disputeStatus';
   provider_time:=nullif(p_decision->>'providerUpdatedAt','')::timestamptz;
   if did is null or provider_time is null or ds is null or ds not in ('open','resolved','lost','won') then raise exception 'INVALID_DISPUTE';end if;
   select * into d from public.paypal_disputes where dispute_id=did for update;
   if d.dispute_id is not null and d.order_id<>o.id then raise exception 'DISPUTE_ORDER_MISMATCH';end if;
   if d.dispute_id is not null and provider_time=d.provider_updated_at and d.status<>'open' and ds<>'open' and ds<>d.status then
    perform public.review_paypal_payment(o.id,'Conflicting terminal dispute outcomes at the same provider time',null);
    v_outcome:='dispute_requires_reconciliation';
   elsif d.dispute_id is not null and (provider_time<d.provider_updated_at or (provider_time=d.provider_updated_at and (ds=d.status or ds='open' or d.status<>'open'))) then
    v_outcome:='stale_dispute_ignored';
   elsif d.dispute_id is not null and d.status<>'open' and ds='open' then
    perform public.review_paypal_payment(o.id,'Terminal dispute received a newer open event; provider reconciliation required',null);
    v_outcome:='dispute_requires_reconciliation';
   else
    insert into public.paypal_disputes(dispute_id,order_id,status,provider_updated_at,event_id) values(did,o.id,ds,provider_time,eid)
     on conflict(dispute_id) do update set status=excluded.status,provider_updated_at=excluded.provider_updated_at,event_id=excluded.event_id;
    select case when bool_or(status='open') then 'open' when bool_or(status='lost') then 'lost'
      when bool_or(status='resolved') then 'resolved' else 'won' end into ds from public.paypal_disputes where order_id=o.id;
    update public.orders set dispute_status=ds,dispute_reason=left(p_decision->>'reason',500),disputed_at=coalesce(disputed_at,now()) where id=o.id;
    if ds='resolved' then perform public.review_paypal_payment(o.id,'Dispute resolved without a conclusive outcome; reconciliation required',null);end if;
    v_outcome:='dispute_'||ds;
   end if;
  elsif action='review' then
   perform public.review_paypal_payment(o.id,p_decision->>'reason',ref);
   v_outcome:='payment_requires_reconciliation';
  else raise exception 'INVALID_WEBHOOK_ACTION';end if;
 end if;
 update public.paypal_webhook_events set outcome=v_outcome where event_id=eid;
 return jsonb_build_object('eventId',eid,'outcome',v_outcome,'orderId',o.id,'duplicate',false);
end $$;

revoke all on function public.guard_payment_integrity(),public.guard_order_item_supplier_cost() from public,anon,authenticated;
revoke all on function public.payment_integrity_version(),public.bind_paypal_order(text,text),public.begin_paypal_capture(text,text),public.review_paypal_payment(text,text,text),public.apply_paypal_webhook_event(jsonb,jsonb),public.reconcile_paypal_capture(text,text,numeric,text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.payment_integrity_version(),public.bind_paypal_order(text,text),public.begin_paypal_capture(text,text),public.review_paypal_payment(text,text,text),public.apply_paypal_webhook_event(jsonb,jsonb),public.reconcile_paypal_capture(text,text,numeric,text,uuid,text,jsonb) to service_role;
commit;
