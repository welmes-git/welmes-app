-- A late worker must consume independently approved refund decisions without
-- reopening a resolved financial hold. No financial entries are overwritten.
begin;
create or replace function public.affiliate_refund_allocation_reconciled(p_refund_id text)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(
  select 1 from public.paypal_refunds r where r.refund_id=p_refund_id and r.status='COMPLETED' and r.currency='JPY'
   and exists(select 1 from public.affiliate_refund_reviews v where v.refund_id=r.refund_id and v.order_id=r.order_id
     and v.status='approved' and v.reviewed_by is not null and v.reviewed_by<>v.submitted_by)
   and not exists(select 1 from public.affiliate_refund_reviews v where v.refund_id=r.refund_id and v.status<>'approved')
   and not exists(
    select 1 from public.affiliate_order_lines l join public.affiliate_order_attributions a on a.id=l.attribution_id
    where a.order_id=r.order_id and l.hold_reason is null and
     (select coalesce(sum(c.amount_minor),0) from public.affiliate_commission_ledger c
       where c.order_line_id=l.id and c.transaction_type in ('accrual','adjustment','reversal'))<>
     floor(greatest(0,l.eligible_net_minor-(select coalesce(sum(v.refunded_product_minor),0)
       from public.affiliate_refund_reviews v where v.order_line_id=l.id and v.status='approved'))::numeric*l.direct_rate_bps/10000)::bigint
   )
 );
$$;
revoke all on function public.affiliate_refund_allocation_reconciled(text) from public,anon,authenticated;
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
      if exists(select 1 from public.orders o where o.id=event_order_id and o.payment_status='refunded')
        and exists(select 1 from public.paypal_refunds r where r.order_id=event_order_id and r.status='COMPLETED')
        and not exists(select 1 from public.paypal_refunds r where r.order_id=event_order_id and r.status='COMPLETED'
          and not public.affiliate_refund_allocation_reconciled(r.refund_id)) then
        update public.affiliate_outbox set status='processed',processed_at=now(),locked_at=null,last_error=null where id=p_id;
        return jsonb_build_object('ok',true,'event_id',p_id,'superseded_by_verified_refund',true);
      end if;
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
      if public.affiliate_refund_allocation_reconciled(event_row.payload->>'refund_id') then
        update public.affiliate_outbox set status='processed',processed_at=now(),locked_at=null,last_error=null where id=p_id;
        return jsonb_build_object('ok',true,'event_id',p_id,'allocation_already_reconciled',true);
      end if;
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


commit;
