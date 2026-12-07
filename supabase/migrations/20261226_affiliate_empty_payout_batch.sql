begin;

create or replace function public.admin_create_affiliate_payout_batch(p_period_start date,p_idempotency_key text,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor uuid:=auth.uid();
  v_period_end date;
  batch public.affiliate_payout_batches%rowtype;
  request_row public.affiliate_payout_requests%rowtype;
  balance bigint;
  total bigint:=0;
  item_count integer:=0;
  batch_id uuid;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if p_period_start is null or p_period_start<>date_trunc('month',p_period_start)::date
    or p_period_start>=date_trunc('month',now() at time zone 'Asia/Tokyo')::date
    or length(trim(coalesce(p_idempotency_key,''))) not between 16 and 128
    or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_PAYOUT_BATCH'; end if;
  v_period_end:=(p_period_start+interval '1 month - 1 day')::date;
  perform pg_advisory_xact_lock(hashtextextended('affiliate-payout-batch:'||p_period_start::text,0));
  select * into batch from public.affiliate_payout_batches where idempotency_key=p_idempotency_key for update;
  if batch.id is null then
    select * into batch from public.affiliate_payout_batches
      where period_start=p_period_start and period_end=v_period_end and currency='JPY' for update;
  end if;
  if batch.id is null then
    insert into public.affiliate_payout_batches(period_start,period_end,currency,status,idempotency_key,created_by,reason)
    values(p_period_start,v_period_end,'JPY','draft',p_idempotency_key,actor,trim(p_reason)) returning id into batch_id;
  elsif batch.period_start <> p_period_start then
    raise exception 'PAYOUT_BATCH_KEY_PERIOD_CONFLICT';
  elsif batch.status='draft' and batch.total_minor=0 and not exists (
    select 1 from public.affiliate_payout_batch_items i where i.batch_id=batch.id
  ) then
    batch_id:=batch.id;
  else
    return jsonb_build_object('batch_id',batch.id,'status',batch.status,'total_minor',batch.total_minor,'reused',true);
  end if;
  for request_row in
    select r.* from public.affiliate_payout_requests r
    join public.affiliate_accounts a on a.id=r.partner_id and a.status='active'
    where r.period_start=p_period_start and r.period_end=v_period_end and r.status in ('requested','under_review')
    order by r.partner_id for update of r
  loop
    perform 1 from public.affiliate_accounts where id=request_row.partner_id for update;
    if exists(select 1 from public.affiliate_risk_flags f where f.partner_id=request_row.partner_id
      and f.review_status in ('open','under_review','appealed') and f.severity in ('high','critical'))
      or exists(select 1 from public.affiliate_order_attributions a join public.orders o on o.id=a.order_id
        where a.partner_id=request_row.partner_id and (coalesce(o.payment_review_required,false) or o.dispute_status in ('open','lost'))) then
      update public.affiliate_payout_requests set status='under_review',reason='Open risk, refund or payment review' where id=request_row.id;
      continue;
    end if;
    balance:=(public.affiliate_partner_balance(request_row.partner_id)->>'available_minor')::bigint;
    if balance<(select minimum_payout_minor from public.affiliate_program_settings where id) then
      update public.affiliate_payout_requests set status='cancelled',reason='Available confirmed balance is below the minimum' where id=request_row.id;
      continue;
    end if;
    insert into public.affiliate_payout_batch_items(batch_id,payout_request_id,partner_id,amount_minor,currency)
    values(batch_id,request_row.id,request_row.partner_id,balance,'JPY');
    insert into public.affiliate_commission_ledger(partner_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,actor_id)
    values(request_row.partner_id,'payout_reservation','confirmed',-balance,'JPY','affiliate-payout-reserve:'||request_row.id::text,
      'affiliate_payout_batch','Reserved for monthly batch '||batch_id::text,actor);
    update public.affiliate_payout_requests set amount_minor=balance,status='under_review',reason=null where id=request_row.id;
    total:=total+balance;item_count:=item_count+1;
  end loop;
  if item_count=0 then raise exception 'NO_ELIGIBLE_PAYOUT_REQUESTS'; end if;
  update public.affiliate_payout_batches set total_minor=total where id=batch_id;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
  values(actor,case when batch.id is null then 'payout_batch_created' else 'payout_batch_reserved' end,'payout_batch',batch_id::text,trim(p_reason),jsonb_build_object('period_start',p_period_start,'total_minor',total,'item_count',item_count));
  return jsonb_build_object('batch_id',batch_id,'status','draft','total_minor',total,'item_count',item_count,'reused',false);
end;
$$;
revoke all on function public.admin_create_affiliate_payout_batch(date,text,text) from public,anon;
grant execute on function public.admin_create_affiliate_payout_batch(date,text,text) to authenticated;

create or replace function public.admin_approve_affiliate_payout_batch(p_batch_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); batch public.affiliate_payout_batches%rowtype; item record; available bigint;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'APPROVAL_REASON_REQUIRED'; end if;
  select * into batch from public.affiliate_payout_batches where id=p_batch_id for update;
  if batch.id is null then raise exception 'PAYOUT_BATCH_NOT_FOUND'; end if;
  if batch.status='approved' then return jsonb_build_object('ok',true,'duplicate',true); end if;
  if batch.status<>'draft' or batch.created_by=actor then raise exception 'PAYOUT_APPROVAL_REQUIRES_SECOND_ADMIN'; end if;
  if batch.total_minor<=0 or not exists (
    select 1 from public.affiliate_payout_batch_items i where i.batch_id=batch.id
  ) then raise exception 'EMPTY_PAYOUT_BATCH'; end if;
  for item in select i.*,r.status request_status from public.affiliate_payout_batch_items i
    join public.affiliate_payout_requests r on r.id=i.payout_request_id where i.batch_id=batch.id order by i.partner_id for update of r loop
    perform 1 from public.affiliate_accounts where id=item.partner_id and status='active' for update;
    if not found then raise exception 'PARTNER_NOT_ACTIVE'; end if;
    if item.request_status<>'under_review' then raise exception 'PAYOUT_REQUEST_STATE_CONFLICT'; end if;
    if exists(select 1 from public.affiliate_risk_flags f where f.partner_id=item.partner_id and f.review_status in ('open','under_review','appealed') and f.severity in ('high','critical'))
      or exists(select 1 from public.affiliate_order_attributions a join public.orders o on o.id=a.order_id
        where a.partner_id=item.partner_id and (coalesce(o.payment_review_required,false) or o.dispute_status in ('open','lost'))) then
      raise exception 'PAYOUT_REVIEW_HOLD';
    end if;
    available:=(public.affiliate_partner_balance(item.partner_id)->>'net_balance_minor')::bigint;
    if available<0 then raise exception 'PAYOUT_BALANCE_NEGATIVE'; end if;
  end loop;
  update public.affiliate_payout_batches set status='approved',approved_by=actor,approved_at=now(),reason=trim(p_reason) where id=batch.id;
  update public.affiliate_payout_requests r set status='approved',reviewed_by=actor,reviewed_at=now()
  from public.affiliate_payout_batch_items i where i.batch_id=batch.id and i.payout_request_id=r.id;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'payout_batch_approved','payout_batch',batch.id::text,trim(p_reason),jsonb_build_object('status',batch.status),jsonb_build_object('status','approved','total_minor',batch.total_minor));
  return jsonb_build_object('ok',true,'duplicate',false,'status','approved');
end;
$$;
revoke all on function public.admin_approve_affiliate_payout_batch(uuid,text) from public,anon;
grant execute on function public.admin_approve_affiliate_payout_batch(uuid,text) to authenticated;

commit;
