begin;

alter table public.affiliate_outbox add column locked_at timestamptz;
alter table public.affiliate_risk_flags add column source_event text;
create unique index affiliate_risk_source_event_unique
  on public.affiliate_risk_flags(source_event) where source_event is not null;

create or replace function public.claim_affiliate_outbox(p_limit integer default 25)
returns setof public.affiliate_outbox
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_limit < 1 or p_limit > 100 then
    raise exception 'INVALID_AFFILIATE_OUTBOX_LIMIT' using errcode = '22023';
  end if;
  return query
  with due as (
    select o.id
    from public.affiliate_outbox o
    where ((o.status in ('pending','failed') and o.available_at <= now())
       or (o.status = 'processing' and o.locked_at < now() - interval '5 minutes'))
    order by o.available_at, o.id
    limit p_limit
    for update skip locked
  )
  update public.affiliate_outbox o
  set status = 'processing', attempts = o.attempts + 1, locked_at = now()
  from due
  where o.id = due.id
  returning o.*;
end;
$$;

create or replace function public.finish_affiliate_outbox(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  event_row public.affiliate_outbox%rowtype;
  event_order_id text;
  processed_count integer := 0;
  failure text;
begin
  select * into event_row from public.affiliate_outbox where id = p_id for update;
  if not found then return jsonb_build_object('ok',false,'code','EVENT_NOT_FOUND'); end if;
  if event_row.status <> 'processing' then
    return jsonb_build_object('ok',event_row.status='processed','duplicate',true,'status',event_row.status);
  end if;

  begin
    if event_row.event_type = 'affiliate_order_paid' then
      event_order_id := event_row.payload->>'order_id';
      if not exists(select 1 from public.orders o where o.id = event_order_id and o.payment_status = 'paid') then
        raise exception 'PAYMENT_STATE_NOT_SETTLED';
      end if;
      if exists(
        select 1 from public.affiliate_order_attributions a
        join public.affiliate_order_lines ol on ol.attribution_id=a.id
        where a.order_id=event_order_id and ol.hold_reason is null and ol.currency='JPY'
          and floor(ol.eligible_net_minor::numeric*ol.direct_rate_bps/10000)>0
          and not exists(select 1 from public.affiliate_commission_ledger l
            where l.order_line_id=ol.id and l.transaction_type='accrual'
              and l.idempotency_key='affiliate-accrual:'||ol.id::text)
      ) then
        raise exception 'COMMISSION_ACCRUAL_MISSING';
      end if;
    elsif event_row.event_type = 'affiliate_refund_review' then
      event_order_id := event_row.payload->>'order_id';
      insert into public.affiliate_risk_flags(partner_id,order_id,severity,reason_code,evidence,source_event)
      select a.partner_id,event_order_id,'high','refund_requires_product_allocation',
        jsonb_build_object('refund_id',event_row.payload->>'refund_id','currency',event_row.payload->>'currency'),
        event_row.event_key
      from public.affiliate_order_attributions a
      where a.order_id = event_order_id
      on conflict(source_event) where source_event is not null do nothing;
      get diagnostics processed_count = row_count;
      if processed_count = 0 and not exists(
        select 1 from public.affiliate_risk_flags f where f.source_event=event_row.event_key
      ) then
        raise exception 'ATTRIBUTION_NOT_FOUND';
      end if;
    else
      raise exception 'UNSUPPORTED_AFFILIATE_EVENT';
    end if;

    update public.affiliate_outbox
    set status='processed',processed_at=now(),locked_at=null,last_error=null
    where id=p_id;
    return jsonb_build_object('ok',true,'event_id',p_id,'event_type',event_row.event_type);
  exception when others then
    failure := left(sqlerrm,300);
    update public.affiliate_outbox
    set status='failed',locked_at=null,last_error=failure,
        available_at=now()+make_interval(secs=>least(86400,5*(2^least(attempts,14))::integer))
    where id=p_id;
    return jsonb_build_object('ok',false,'event_id',p_id,'code',failure,'attempts',event_row.attempts);
  end;
end;
$$;

revoke all on function public.claim_affiliate_outbox(integer) from public, anon, authenticated;
revoke all on function public.finish_affiliate_outbox(bigint) from public, anon, authenticated;
grant execute on function public.claim_affiliate_outbox(integer) to service_role;
grant execute on function public.finish_affiliate_outbox(bigint) to service_role;

commit;
