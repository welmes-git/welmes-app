-- Fulfilment review closure for refunded orders
-- After refund allocation is approved and fulfilment is verified,
-- administrators close payment_review_required to unblock settlement.

begin;

-- RPC to close fulfilment review after verification
create or replace function public.admin_close_fulfilment_review(
  p_order_id text,
  p_disposition text,
  p_reason text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor uuid := auth.uid();
  o public.orders%rowtype;
  v_evidence jsonb;
begin
  -- Auth check
  if actor is null or not public.is_admin() then
    raise exception 'ADMIN_REQUIRED' using errcode='42501';
  end if;

  -- Validate disposition
  if p_disposition not in ('delivery_confirmed','full_refund_verified','partial_refund_verified') then
    raise exception 'INVALID_DISPOSITION';
  end if;

  -- Validate reason
  if length(trim(coalesce(p_reason,''))) not between 3 and 2000 then
    raise exception 'REVIEW_REASON_REQUIRED';
  end if;

  -- Lock order
  select * into o from public.orders where id=p_order_id for update;
  if o.id is null then raise exception 'ORDER_NOT_FOUND'; end if;

  -- Verify review is actually required
  if not coalesce(o.payment_review_required,false) then
    return jsonb_build_object('ok',true,'status','already_closed','duplicate',true);
  end if;

  -- Verify refund exists (this review is specifically for refunded orders)
  if coalesce(o.refunded_amount,0) = 0 then
    raise exception 'NO_REFUND_TO_REVIEW';
  end if;

  -- Clear review state
  update public.orders
  set payment_review_required=false,
      payment_error=null
  where id=o.id;

  -- Build evidence record
  v_evidence := jsonb_build_object(
    'order_id', o.id,
    'disposition', p_disposition,
    'refunded_amount', o.refunded_amount,
    'paid_amount', o.paid_amount,
    'payment_status', o.payment_status,
    'status', o.status
  );

  -- Audit log
  insert into public.affiliate_audit_log(
    actor_id,
    action,
    entity_type,
    entity_id,
    reason,
    prior_value,
    new_value
  ) values (
    actor,
    'fulfilment_review_closed',
    'order',
    o.id,
    trim(p_reason),
    jsonb_build_object('payment_review_required',true),
    jsonb_build_object('payment_review_required',false,'disposition',p_disposition)
  );

  return jsonb_build_object(
    'ok',true,
    'order_id',o.id,
    'disposition',p_disposition,
    'evidence',v_evidence
  );
end;
$$;

revoke all on function public.admin_close_fulfilment_review(text,text,text) from public,anon;
grant execute on function public.admin_close_fulfilment_review(text,text,text) to authenticated;

commit;
