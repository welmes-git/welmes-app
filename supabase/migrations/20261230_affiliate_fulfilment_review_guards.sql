-- Closing a financial review permits fulfilment to resume. It never confirms
-- delivery or commission; those retain their separate evidence/hold checks.
begin;

create or replace function public.admin_close_fulfilment_review(
  p_order_id text, p_disposition text, p_reason text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor uuid := auth.uid();
  o public.orders%rowtype;
  attributed boolean;
  v_evidence jsonb;
begin
  if actor is null or not public.is_admin() then
    raise exception 'ADMIN_REQUIRED' using errcode='42501';
  end if;
  if p_disposition is null or p_disposition not in ('delivery_confirmed','full_refund_verified','partial_refund_verified') then
    raise exception 'INVALID_DISPOSITION';
  end if;
  if length(trim(coalesce(p_reason,''))) not between 3 and 2000 then
    raise exception 'REVIEW_REASON_REQUIRED';
  end if;
  select * into o from public.orders where id=p_order_id for update;
  if o.id is null then raise exception 'ORDER_NOT_FOUND'; end if;
  if not coalesce(o.payment_review_required,false) then
    return jsonb_build_object('ok',true,'status','already_closed','duplicate',true);
  end if;
  if coalesce(o.dispute_status,'') in ('open','lost') or o.legacy_dispute_review_required or o.payment_capture_inflight then
    raise exception 'PAYMENT_REVIEW_UNRESOLVED';
  end if;
  if coalesce(o.paid_amount,0)<=0 or coalesce(o.refunded_amount,0)<0 or coalesce(o.refunded_amount,0)>o.paid_amount then
    raise exception 'REVIEW_PAYMENT_AMOUNT_INVALID';
  end if;
  if (p_disposition='delivery_confirmed' and (coalesce(o.refunded_amount,0)<>0 or o.payment_status<>'paid' or o.status='cancelled'))
    or (p_disposition='full_refund_verified' and (coalesce(o.refunded_amount,0)<>o.paid_amount or o.payment_status<>'refunded'))
    or (p_disposition='partial_refund_verified' and (coalesce(o.refunded_amount,0)<=0 or o.refunded_amount>=o.paid_amount or o.payment_status<>'paid' or o.status='cancelled')) then
    raise exception 'DISPOSITION_PAYMENT_MISMATCH';
  end if;
  if exists(select 1 from public.order_return_cases r where r.order_id=o.id
    and not exists(select 1 from public.order_return_events e where e.return_id=r.id and e.kind='closed')) then
    raise exception 'FULFILMENT_RETURN_REVIEW_REQUIRED';
  end if;
  if p_disposition='delivery_confirmed' and (
    not exists(select 1 from public.order_items i where i.order_id=o.id)
    or exists(select 1 from public.order_items i where i.order_id=o.id and (
      (select coalesce(sum(l.purchase_quantity),0) from public.order_shipment_lines l where l.order_item_id=i.id)<>i.quantity
      or exists(select 1 from public.order_shipment_lines l where l.order_item_id=i.id and
        (select e.status from public.order_shipment_events e where e.shipment_id=l.shipment_id order by e.event_at desc,e.created_at desc limit 1) is distinct from 'delivered')
    ))
  ) then raise exception 'FULFILMENT_DELIVERY_EVIDENCE_REQUIRED'; end if;
  if p_disposition='partial_refund_verified' and o.status<>'cancelled' and (
    not exists(select 1 from public.order_items i where i.order_id=o.id)
    or exists(select 1 from public.order_items i where i.order_id=o.id and (
      (select coalesce(sum(l.purchase_quantity),0) from public.order_shipment_lines l where l.order_item_id=i.id)<>i.quantity
      or exists(select 1 from public.order_shipment_lines l where l.order_item_id=i.id and
        (select e.status from public.order_shipment_events e where e.shipment_id=l.shipment_id order by e.event_at desc,e.created_at desc limit 1) is distinct from 'delivered')
    ))
  ) then raise exception 'FULFILMENT_DELIVERY_EVIDENCE_REQUIRED'; end if;
  if p_disposition='full_refund_verified' and exists(
    select 1 from public.order_shipment_lines l join public.order_shipments s on s.id=l.shipment_id
    where s.order_id=o.id and (select coalesce(sum(public.fulfilment_return_received(r.id)),0)
      from public.order_return_lines r join public.order_return_cases c on c.id=r.return_id
      where r.shipment_line_id=l.id and exists(select 1 from public.order_return_events e where e.return_id=c.id and e.kind='closed'))<l.purchase_quantity
  ) then raise exception 'FULFILMENT_RETURN_REVIEW_REQUIRED'; end if;

  if coalesce(o.refunded_amount,0)>0 and (
    o.refund_currency is distinct from o.paid_currency or
    (o.payment_provider='paypal' and (select coalesce(sum(r.amount),0) from public.paypal_refunds r
      where r.order_id=o.id and r.status='COMPLETED' and r.currency=o.refund_currency)<>o.refunded_amount)
  ) then raise exception 'REFUND_EVIDENCE_MISMATCH'; end if;
  attributed := exists(select 1 from public.affiliate_order_attributions a where a.order_id=o.id);
  if attributed and coalesce(o.refunded_amount,0)>0 then
    if exists(select 1 from public.paypal_refunds r where r.order_id=o.id and r.status='COMPLETED'
      and not exists(select 1 from public.affiliate_refund_reviews v where v.refund_id=r.refund_id
        and v.order_id=o.id and v.status='approved' and v.reviewed_by is distinct from v.submitted_by and v.reviewed_by is not null))
      or exists(select 1 from public.affiliate_refund_reviews v where v.order_id=o.id and v.status='submitted') then
      raise exception 'REFUND_ALLOCATION_REVIEW_PENDING';
    end if;
    if exists(
      select 1 from public.affiliate_order_lines l join public.affiliate_order_attributions a on a.id=l.attribution_id
      where a.order_id=o.id and l.hold_reason is null and (
        (select coalesce(sum(c.amount_minor),0) from public.affiliate_commission_ledger c
          where c.order_line_id=l.id and c.transaction_type in ('accrual','adjustment','reversal'))
        <> floor(greatest(0,l.eligible_net_minor-(select coalesce(sum(v.refunded_product_minor),0)
          from public.affiliate_refund_reviews v where v.order_line_id=l.id and v.status='approved'))::numeric*l.direct_rate_bps/10000)::bigint
        or (p_disposition='full_refund_verified' and
          (select coalesce(sum(c.amount_minor),0) from public.affiliate_commission_ledger c
            where c.order_line_id=l.id and c.transaction_type in ('accrual','adjustment','reversal'))<>0)
      )
    ) then raise exception 'COMMISSION_REFUND_RECONCILIATION_REQUIRED'; end if;
  end if;
  v_evidence := jsonb_build_object('order_id',o.id,'disposition',p_disposition,
    'refunded_amount',o.refunded_amount,'paid_amount',o.paid_amount,'payment_status',o.payment_status,
    'status',o.status,'attributed',attributed,
    'shipment_count',(select count(*) from public.order_shipments s where s.order_id=o.id));
  update public.orders set payment_review_required=false,payment_error=null where id=o.id;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'fulfilment_review_closed','order',o.id,trim(p_reason),
    jsonb_build_object('payment_review_required',true,'payment_error',o.payment_error),
    jsonb_build_object('payment_review_required',false,'disposition',p_disposition,'evidence',v_evidence));
  return jsonb_build_object('ok',true,'order_id',o.id,'disposition',p_disposition,'evidence',v_evidence);
end;
$$;
revoke all on function public.admin_close_fulfilment_review(text,text,text) from public,anon;
grant execute on function public.admin_close_fulfilment_review(text,text,text) to authenticated;
commit;
