begin;

alter table public.affiliate_payout_requests
  add column idempotency_key text;
alter table public.affiliate_payout_batches
  add column result_reported_by uuid;
alter table public.affiliate_payout_requests
  drop constraint affiliate_payout_requests_status_check;
alter table public.affiliate_payout_requests
  add constraint affiliate_payout_requests_status_check
  check (status in ('requested','under_review','approved','processing','paid','failed','cancelled','reconciliation_required'));
create unique index affiliate_payout_partner_request_key_unique
  on public.affiliate_payout_requests(partner_id,idempotency_key) where idempotency_key is not null;
create unique index affiliate_payout_one_request_per_partner_month
  on public.affiliate_payout_requests(partner_id,period_start,period_end);
create unique index affiliate_payout_one_batch_per_month
  on public.affiliate_payout_batches(period_start,period_end,currency);
create unique index affiliate_payout_period_partner_unique
  on public.affiliate_payout_batch_items(partner_id,batch_id);
create index affiliate_payout_items_batch_idx on public.affiliate_payout_batch_items(batch_id,partner_id);

create or replace function public.affiliate_partner_balance(p_partner_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  actor uuid:=auth.uid();
  earned bigint;
  reserved_delta bigint;
  confirmed bigint;
begin
  if actor is null or not exists(select 1 from public.affiliate_accounts a where a.id=p_partner_id and (a.auth_user_id=actor or public.is_admin())) then
    raise exception 'AFFILIATE_BALANCE_FORBIDDEN' using errcode='42501';
  end if;
  select coalesce(sum(lines.net_amount),0)::bigint into earned from (
    select ol.id,sum(l.amount_minor)::bigint net_amount
    from public.affiliate_order_lines ol
    join public.affiliate_order_attributions a on a.id=ol.attribution_id and a.partner_id=p_partner_id
    join public.affiliate_commission_ledger l on l.order_line_id=ol.id and l.transaction_type in ('accrual','adjustment','reversal')
    where exists(select 1 from public.affiliate_commission_ledger c where c.order_line_id=ol.id and c.transaction_type='confirmation')
    group by ol.id
  ) lines;
  select coalesce(sum(amount_minor),0)::bigint into reserved_delta
  from public.affiliate_commission_ledger where partner_id=p_partner_id
    and transaction_type in ('payout_reservation','payout_release','payout');
  select coalesce(sum(l.amount_minor),0)::bigint into confirmed
  from public.affiliate_commission_ledger l
  where l.partner_id=p_partner_id and l.transaction_type='confirmation';
  return jsonb_build_object('currency','JPY','available_minor',greatest(0,earned+reserved_delta),
    'net_balance_minor',earned+reserved_delta,'confirmed_net_minor',earned,'confirmed_gross_minor',confirmed,'reserved_minor',greatest(0,-reserved_delta),
    'paid_minor',greatest(0,-(select coalesce(sum(amount_minor),0) from public.affiliate_commission_ledger where partner_id=p_partner_id and transaction_type='payout')),
    'generated_at',now());
end;
$$;
revoke all on function public.affiliate_partner_balance(uuid) from public,anon;
grant execute on function public.affiliate_partner_balance(uuid) to authenticated;

create or replace function public.affiliate_request_payout(p_period_start date,p_idempotency_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); partner_row public.affiliate_accounts%rowtype; settings public.affiliate_program_settings%rowtype; period_end date; amount bigint; request_row public.affiliate_payout_requests%rowtype;
begin
  if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
  select * into partner_row from public.affiliate_accounts where auth_user_id=actor and status='active' for update;
  if partner_row.id is null then raise exception 'ACTIVE_PARTNER_REQUIRED' using errcode='42501'; end if;
  select * into settings from public.affiliate_program_settings where id;
  if not settings.payout_requests_enabled then raise exception 'PAYOUT_REQUESTS_CLOSED'; end if;
  if p_period_start is null or p_period_start<>date_trunc('month',p_period_start)::date
    or p_period_start>=date_trunc('month',now() at time zone 'Asia/Tokyo')::date
    or length(trim(coalesce(p_idempotency_key,''))) not between 16 and 128 then raise exception 'INVALID_PAYOUT_PERIOD_OR_KEY'; end if;
  period_end:=(p_period_start+interval '1 month - 1 day')::date;
  select * into request_row from public.affiliate_payout_requests where partner_id=partner_row.id and idempotency_key=p_idempotency_key;
  if request_row.id is not null then return jsonb_build_object('request_id',request_row.id,'status',request_row.status,'amount_minor',request_row.amount_minor,'reused',true); end if;
  amount:=(public.affiliate_partner_balance(partner_row.id)->>'available_minor')::bigint;
  if amount<settings.minimum_payout_minor then raise exception 'PAYOUT_MINIMUM_NOT_MET'; end if;
  insert into public.affiliate_payout_requests(partner_id,amount_minor,currency,status,period_start,period_end,idempotency_key)
  values(partner_row.id,amount,'JPY','requested',p_period_start,period_end,p_idempotency_key) returning * into request_row;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
  values(actor,'payout_requested','payout_request',request_row.id::text,'Partner requested monthly settlement',jsonb_build_object('amount_minor',amount,'period_start',p_period_start,'period_end',period_end));
  return jsonb_build_object('request_id',request_row.id,'status',request_row.status,'amount_minor',amount,'reused',false);
end;
$$;
revoke all on function public.affiliate_request_payout(date,text) from public,anon;
grant execute on function public.affiliate_request_payout(date,text) to authenticated;

create or replace function public.admin_create_affiliate_payout_batch(p_period_start date,p_idempotency_key text,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  actor uuid:=auth.uid();
  v_period_end date;
  batch public.affiliate_payout_batches%rowtype;
  request_row public.affiliate_payout_requests%rowtype;
  balance bigint;
  reserved bigint;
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
  select * into batch from public.affiliate_payout_batches where idempotency_key=p_idempotency_key for update;
  if batch.id is not null then return jsonb_build_object('batch_id',batch.id,'status',batch.status,'total_minor',batch.total_minor,'reused',true); end if;
  insert into public.affiliate_payout_batches(period_start,period_end,currency,status,idempotency_key,created_by,reason)
  values(p_period_start,v_period_end,'JPY','draft',p_idempotency_key,actor,trim(p_reason)) returning id into batch_id;
  for request_row in
    select r.* from public.affiliate_payout_requests r
    join public.affiliate_accounts a on a.id=r.partner_id and a.status='active'
    where r.period_start=p_period_start and r.period_end=v_period_end and r.status in ('requested','under_review')
    order by r.partner_id for update of r
  loop
    perform 1 from public.affiliate_accounts where id=request_row.partner_id for update;
    if exists(select 1 from public.affiliate_risk_flags f where f.partner_id=request_row.partner_id and f.review_status in ('open','under_review','appealed') and f.severity in ('high','critical'))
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
      'affiliate_payout_batch', 'Reserved for monthly batch '||batch_id::text,actor);
    update public.affiliate_payout_requests set amount_minor=balance,status='under_review',reason=null where id=request_row.id;
    total:=total+balance;item_count:=item_count+1;
  end loop;
  update public.affiliate_payout_batches set total_minor=total where id=batch_id;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
  values(actor,'payout_batch_created','payout_batch',batch_id::text,trim(p_reason),jsonb_build_object('period_start',p_period_start,'total_minor',total,'item_count',item_count));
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

create or replace function public.admin_start_affiliate_payout_batch(p_batch_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); batch public.affiliate_payout_batches%rowtype;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'PROCESSING_REASON_REQUIRED'; end if;
  select * into batch from public.affiliate_payout_batches where id=p_batch_id for update;
  if batch.status='processing' then return jsonb_build_object('ok',true,'duplicate',true,'status','processing'); end if;
  if batch.status<>'approved' or batch.approved_by=actor then raise exception 'PAYOUT_PROCESSING_REQUIRES_APPROVED_BATCH'; end if;
  update public.affiliate_payout_batches set status='processing',reason=trim(p_reason) where id=batch.id;
  update public.affiliate_payout_requests r set status='processing'
    from public.affiliate_payout_batch_items i where i.batch_id=batch.id and i.payout_request_id=r.id;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'payout_batch_processing','payout_batch',batch.id::text,trim(p_reason),jsonb_build_object('status','approved'),jsonb_build_object('status','processing'));
  return jsonb_build_object('ok',true,'duplicate',false,'status','processing');
end;
$$;
revoke all on function public.admin_start_affiliate_payout_batch(uuid,text) from public,anon;
grant execute on function public.admin_start_affiliate_payout_batch(uuid,text) to authenticated;

create or replace function public.admin_record_affiliate_payout_result(
  p_batch_id uuid,p_result text,p_transfer_reference text,p_evidence_reference text,p_reason text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); batch public.affiliate_payout_batches%rowtype; item record; final_status text;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if p_result not in ('paid','failed','reconciliation_required') or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_PAYOUT_RESULT'; end if;
  if p_result='paid' and (length(trim(coalesce(p_transfer_reference,''))) not between 3 and 200 or length(trim(coalesce(p_evidence_reference,''))) not between 3 and 2000) then raise exception 'PAYOUT_EVIDENCE_REQUIRED'; end if;
  select * into batch from public.affiliate_payout_batches where id=p_batch_id for update;
  if batch.id is null then raise exception 'PAYOUT_BATCH_NOT_FOUND'; end if;
  final_status:=case when p_result='paid' then 'paid' when p_result='failed' then 'failed' else 'reconciliation_required' end;
  if batch.status=final_status then return jsonb_build_object('ok',true,'duplicate',true,'status',final_status); end if;
  if batch.status<>'processing' or batch.approved_by=actor then raise exception 'PAYOUT_RESULT_REQUIRES_PROCESSING_AND_SEPARATION'; end if;
  if p_result='paid' and exists(select 1 from public.affiliate_payout_batches b where b.transfer_reference=trim(p_transfer_reference) and b.id<>batch.id) then raise exception 'TRANSFER_REFERENCE_ALREADY_USED'; end if;
  if p_result='paid' then
    update public.affiliate_payout_batches set status='paid',transfer_reference=trim(p_transfer_reference),evidence_reference=trim(p_evidence_reference),paid_at=now(),reason=trim(p_reason) where id=batch.id;
    for item in select * from public.affiliate_payout_batch_items where batch_id=batch.id order by partner_id for update loop
      insert into public.affiliate_commission_ledger(partner_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,actor_id)
      values(item.partner_id,'payout_release','confirmed',item.amount_minor,'JPY','affiliate-payout-release:'||item.payout_request_id::text,'manual_payout_result','Convert reserved balance to completed payout',actor)
      on conflict(idempotency_key) do nothing;
      insert into public.affiliate_commission_ledger(partner_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,actor_id)
      values(item.partner_id,'payout','confirmed',-item.amount_minor,'JPY','affiliate-payout-paid:'||item.payout_request_id::text,'manual_payout_result','Manual external transfer recorded with evidence',actor)
      on conflict(idempotency_key) do nothing;
      update public.affiliate_payout_requests set status='paid',transfer_reference=trim(p_transfer_reference),evidence_reference=trim(p_evidence_reference),paid_at=now(),reason=trim(p_reason) where id=item.payout_request_id;
    end loop;
  elsif p_result='failed' then
    update public.affiliate_payout_batches set status='failed',reason=trim(p_reason) where id=batch.id;
    for item in select * from public.affiliate_payout_batch_items where batch_id=batch.id order by partner_id for update loop
      insert into public.affiliate_commission_ledger(partner_id,transaction_type,commission_status,amount_minor,currency,idempotency_key,source_event,reason,actor_id)
      values(item.partner_id,'payout_release','confirmed',item.amount_minor,'JPY','affiliate-payout-failed-release:'||item.payout_request_id::text,'manual_payout_failure','Definitive transfer failure released reservation',actor)
      on conflict(idempotency_key) do nothing;
      update public.affiliate_payout_requests set status='failed',reason=trim(p_reason) where id=item.payout_request_id;
    end loop;
  else
    update public.affiliate_payout_batches set status='reconciliation_required',reason=trim(p_reason),result_reported_by=actor where id=batch.id;
    update public.affiliate_payout_requests set status='reconciliation_required',reason=trim(p_reason)
      where id in (select payout_request_id from public.affiliate_payout_batch_items where batch_id=batch.id);
  end if;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'payout_result_'||p_result,'payout_batch',batch.id::text,trim(p_reason),jsonb_build_object('status',batch.status),
    jsonb_build_object('status',final_status,'transfer_reference',nullif(trim(coalesce(p_transfer_reference,'')),''),'evidence_reference',nullif(trim(coalesce(p_evidence_reference,'')),'')));
  return jsonb_build_object('ok',true,'duplicate',false,'status',final_status);
end;
$$;
revoke all on function public.admin_record_affiliate_payout_result(uuid,text,text,text,text) from public,anon;
grant execute on function public.admin_record_affiliate_payout_result(uuid,text,text,text,text) to authenticated;

create or replace function public.admin_reconcile_affiliate_payout_batch(p_batch_id uuid,p_resolution text,p_transfer_reference text,p_evidence_reference text,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); batch public.affiliate_payout_batches%rowtype;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if p_resolution not in ('paid','failed') or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_PAYOUT_RECONCILIATION'; end if;
  select * into batch from public.affiliate_payout_batches where id=p_batch_id for update;
  if batch.status<>'reconciliation_required' then raise exception 'PAYOUT_NOT_AWAITING_RECONCILIATION'; end if;
  if batch.approved_by=actor then raise exception 'PAYOUT_RECONCILIATION_REQUIRES_SECOND_ADMIN'; end if;
  if batch.result_reported_by=actor then raise exception 'PAYOUT_RECONCILIATION_REQUIRES_INDEPENDENT_REVIEWER'; end if;
  update public.affiliate_payout_batches set status='processing' where id=batch.id;
  update public.affiliate_payout_requests set status='processing' where id in(select payout_request_id from public.affiliate_payout_batch_items where batch_id=batch.id);
  return public.admin_record_affiliate_payout_result(p_batch_id,p_resolution,p_transfer_reference,p_evidence_reference,p_reason);
end;
$$;
revoke all on function public.admin_reconcile_affiliate_payout_batch(uuid,text,text,text,text) from public,anon;
grant execute on function public.admin_reconcile_affiliate_payout_batch(uuid,text,text,text,text) to authenticated;

create or replace function public.admin_review_affiliate_risk_flag(p_flag_id bigint,p_decision text,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); flag_row public.affiliate_risk_flags%rowtype;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if p_decision not in ('cleared','actioned','appealed') or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_RISK_REVIEW'; end if;
  select * into flag_row from public.affiliate_risk_flags where id=p_flag_id for update;
  if flag_row.id is null then raise exception 'RISK_FLAG_NOT_FOUND'; end if;
  update public.affiliate_risk_flags set review_status=p_decision,reviewed_by=actor,reviewed_at=now() where id=flag_row.id;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'risk_flag_'||p_decision,'risk_flag',flag_row.id::text,trim(p_reason),jsonb_build_object('status',flag_row.review_status),jsonb_build_object('status',p_decision));
  return jsonb_build_object('ok',true,'status',p_decision,'duplicate',flag_row.review_status=p_decision);
end;
$$;
revoke all on function public.admin_review_affiliate_risk_flag(bigint,text,text) from public,anon;
grant execute on function public.admin_review_affiliate_risk_flag(bigint,text,text) to authenticated;

commit;
