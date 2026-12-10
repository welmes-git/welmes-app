-- Resume physical fulfilment after a verified partial refund, without clearing
-- the financial review hold or permitting commission confirmation/payout.
begin;
create or replace function public.partial_refund_fulfilment_ready(p_order_id text)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists(
    select 1 from public.orders o
    where (select public.is_admin()) and o.id=p_order_id and o.payment_status='paid' and o.status in ('pending','processing','shipped')
      and o.paid_amount>0 and o.refunded_amount>0 and o.refunded_amount<o.paid_amount
      and o.refund_currency=o.paid_currency and not o.payment_capture_inflight
      and not o.legacy_dispute_review_required and coalesce(o.dispute_status,'') not in ('open','lost')
      and o.payment_provider='paypal'
      and (select coalesce(sum(r.amount),0) from public.paypal_refunds r
        where r.order_id=o.id and r.status='COMPLETED' and r.currency=o.refund_currency)=o.refunded_amount
      and not exists(select 1 from public.order_return_cases c where c.order_id=o.id
        and not exists(select 1 from public.order_return_events e where e.return_id=c.id and e.kind='closed'))
      and (not exists(select 1 from public.affiliate_order_attributions a where a.order_id=o.id) or (
        not exists(select 1 from public.paypal_refunds r where r.order_id=o.id and r.status='COMPLETED'
          and not exists(select 1 from public.affiliate_refund_reviews v where v.order_id=o.id and v.refund_id=r.refund_id
            and v.status='approved' and v.reviewed_by is not null and v.reviewed_by<>v.submitted_by))
        and not exists(select 1 from public.affiliate_refund_reviews v where v.order_id=o.id and v.status='submitted')
        and not exists(select 1 from public.affiliate_order_lines l join public.affiliate_order_attributions a on a.id=l.attribution_id
          where a.order_id=o.id and l.hold_reason is null and
            (select coalesce(sum(c.amount_minor),0) from public.affiliate_commission_ledger c
              where c.order_line_id=l.id and c.transaction_type in ('accrual','adjustment','reversal'))<>
            floor(greatest(0,l.eligible_net_minor-(select coalesce(sum(v.refunded_product_minor),0)
              from public.affiliate_refund_reviews v where v.order_line_id=l.id and v.status='approved'))::numeric*l.direct_rate_bps/10000)::bigint)
      ))
  );
$$;
revoke all on function public.partial_refund_fulfilment_ready(text) from public,anon,authenticated;
-- The invoker payment trigger must be allowed to evaluate this predicate.
-- Non-admin callers always receive false, including for their own orders.
grant execute on function public.partial_refund_fulfilment_ready(text) to authenticated,service_role;

-- Retain the authoritative fulfilment RPC in full. Change only its blanket
-- review guard, and fail the install if the expected guard has drifted.
do $$
declare source text; old_guard text; new_guard text;
begin
  source:=pg_get_functiondef('public.order_fulfilment_api(jsonb)'::regprocedure);
  old_guard:='if coalesce(o.payment_review_required,false) or o.dispute_status in(''open'',''lost'') then';
  new_guard:='if (coalesce(o.payment_review_required,false) and not public.partial_refund_fulfilment_ready(o.id)) or o.dispute_status in (''open'',''lost'') then';
  if position(old_guard in source)=0 then raise exception 'FULFILMENT_REVIEW_GUARD_DRIFT'; end if;
  execute replace(source,old_guard,new_guard);

  source:=pg_get_functiondef('public.guard_payment_integrity()'::regprocedure);
  old_guard:='and (new.dispute_status in (''open'',''lost'') or new.payment_review_required) then';
  new_guard:='and (new.dispute_status in (''open'',''lost'') or (new.payment_review_required and not (
    case when current_user in (''postgres'',''supabase_admin'')
    and new.fulfilment_revision=old.fulfilment_revision+1
    and new.status in (''processing'',''shipped'')
    and row(new.payment_status,new.paid_amount,new.refunded_amount,new.refund_currency,new.dispute_status,new.payment_capture_inflight,new.legacy_dispute_review_required)
      is not distinct from row(old.payment_status,old.paid_amount,old.refunded_amount,old.refund_currency,old.dispute_status,old.payment_capture_inflight,old.legacy_dispute_review_required)
    then public.partial_refund_fulfilment_ready(old.id) else false end
  ))) then';
  if position(old_guard in source)=0 then raise exception 'PAYMENT_INTEGRITY_GUARD_DRIFT'; end if;
  execute replace(source,old_guard,new_guard);
end $$;
commit;
