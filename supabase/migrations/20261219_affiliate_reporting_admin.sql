begin;

grant select on public.affiliate_refund_reviews, public.affiliate_risk_flags,
  public.affiliate_outbox, public.affiliate_payout_batches,
  public.affiliate_payout_batch_items to authenticated;
create policy affiliate_refund_reviews_admin_read on public.affiliate_refund_reviews
  for select to authenticated using ((select public.is_admin()));
create policy affiliate_risk_flags_admin_read on public.affiliate_risk_flags
  for select to authenticated using ((select public.is_admin()));
create policy affiliate_outbox_admin_read on public.affiliate_outbox
  for select to authenticated using ((select public.is_admin()));
create policy affiliate_payout_batches_admin_read on public.affiliate_payout_batches
  for select to authenticated using ((select public.is_admin()));
create policy affiliate_payout_batch_items_admin_read on public.affiliate_payout_batch_items
  for select to authenticated using ((select public.is_admin()));

create or replace function public.affiliate_partner_report(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  actor uuid:=auth.uid(); partner uuid; start_at timestamptz; result jsonb;
begin
  if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
  if p_days not in (7,30,90,365) then raise exception 'INVALID_REPORT_PERIOD' using errcode='22023'; end if;
  select id into partner from public.affiliate_accounts where auth_user_id=actor and status='active';
  if partner is null then raise exception 'ACTIVE_PARTNER_REQUIRED' using errcode='42501'; end if;
  start_at:=now()-make_interval(days=>p_days);
  select jsonb_build_object(
    'generated_at',now(), 'currency','JPY','days',p_days,
    'balance',public.affiliate_partner_balance(partner),
    'kpis',jsonb_build_object(
      'estimated_minor',coalesce((select sum(l.amount_minor) from public.affiliate_commission_ledger l
        where l.partner_id=partner and l.transaction_type in ('accrual','adjustment','reversal') and l.created_at>=start_at
          and not exists(select 1 from public.affiliate_commission_ledger c where c.order_line_id=l.order_line_id and c.transaction_type='confirmation')),0),
      'on_hold_minor',coalesce((select sum(l.amount_minor) from public.affiliate_commission_ledger l
        join public.affiliate_order_lines ol on ol.id=l.order_line_id
        where l.partner_id=partner and l.transaction_type='accrual' and l.created_at>=start_at and ol.hold_reason is not null
          and not exists(select 1 from public.affiliate_commission_ledger c where c.order_line_id=l.order_line_id and c.transaction_type='confirmation')),0),
      'confirmed_minor',coalesce((select sum(l.amount_minor) from public.affiliate_commission_ledger l
        where l.partner_id=partner and l.transaction_type='confirmation'),0),
      'paid_minor',coalesce((select -sum(l.amount_minor) from public.affiliate_commission_ledger l
        where l.partner_id=partner and l.transaction_type='payout'),0),
      'qualified_clicks',coalesce((select count(*) from public.affiliate_click_events c join public.affiliate_links k on k.id=c.link_id
        where k.partner_id=partner and c.event_kind='qualified' and c.occurred_at>=start_at),0),
      'attributed_orders',coalesce((select count(*) from public.affiliate_order_attributions a
        where a.partner_id=partner and a.attributed_at>=start_at),0),
      'paid_orders',coalesce((select count(*) from public.affiliate_order_attributions a join public.orders o on o.id=a.order_id
        where a.partner_id=partner and a.attributed_at>=start_at and o.payment_status='paid'),0),
      'referred_sales_minor',coalesce((select sum(ol.eligible_net_minor-coalesce((select sum(rr.refunded_product_minor) from public.affiliate_refund_reviews rr where rr.order_line_id=ol.id and rr.status='approved'),0)) from public.affiliate_order_lines ol
        join public.affiliate_order_attributions a on a.id=ol.attribution_id join public.orders o on o.id=a.order_id
        where a.partner_id=partner and a.attributed_at>=start_at and o.payment_status='paid'),0)),
    'daily',coalesce((select jsonb_agg(jsonb_build_object('day',d.day,'clicks',d.clicks,'orders',d.orders,'sales_minor',d.sales_minor,'commission_minor',d.commission_minor) order by d.day)
      from (select days.day,
        (select count(*) from public.affiliate_click_events c join public.affiliate_links k on k.id=c.link_id where k.partner_id=partner and c.event_kind='qualified' and c.occurred_at::date=days.day) clicks,
        (select count(*) from public.affiliate_order_attributions a where a.partner_id=partner and a.attributed_at::date=days.day) orders,
        (select coalesce(sum(ol.eligible_net_minor-coalesce((select sum(rr.refunded_product_minor) from public.affiliate_refund_reviews rr where rr.order_line_id=ol.id and rr.status='approved'),0)),0) from public.affiliate_order_lines ol join public.affiliate_order_attributions a on a.id=ol.attribution_id join public.orders o on o.id=a.order_id where a.partner_id=partner and a.attributed_at::date=days.day and o.payment_status='paid') sales_minor,
        (select coalesce(sum(l.amount_minor),0) from public.affiliate_commission_ledger l where l.partner_id=partner and l.created_at::date=days.day and l.transaction_type in ('accrual','adjustment','reversal')) commission_minor
        from generate_series((now()-make_interval(days=>p_days))::date,now()::date,interval '1 day') days(day)) d),'[]'::jsonb),
    'links',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'code',k.code,'product_id',k.product_id,'channel_label',k.channel_label,'campaign_label',k.campaign_label,'status',k.status,'created_at',k.created_at,'qualified_clicks',coalesce(c.clicks,0),'orders',coalesce(a.orders,0),'sales_minor',coalesce(a.sales,0)) order by k.created_at desc)
      from public.affiliate_links k
      left join lateral (select count(*) clicks from public.affiliate_click_events e where e.link_id=k.id and e.event_kind='qualified' and e.occurred_at>=start_at) c on true
      left join lateral (select count(*) orders,coalesce(sum(ol.eligible_net_minor-coalesce((select sum(rr.refunded_product_minor) from public.affiliate_refund_reviews rr where rr.order_line_id=ol.id and rr.status='approved'),0)),0) sales from public.affiliate_order_attributions at join public.affiliate_order_lines ol on ol.attribution_id=at.id join public.orders o on o.id=at.order_id and o.payment_status='paid' where at.link_id=k.id and at.attributed_at>=start_at) a on true
      where k.partner_id=partner),'[]'::jsonb),
    'earnings',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'type',l.transaction_type,'status',l.commission_status,'amount_minor',l.amount_minor,'created_at',l.created_at,'reason',l.reason,'product_id',ol.product_id,'rate_bps',ol.direct_rate_bps,'eligible_net_minor',ol.eligible_net_minor,'order_line_id',l.order_line_id) order by l.created_at desc)
      from public.affiliate_commission_ledger l left join public.affiliate_order_lines ol on ol.id=l.order_line_id
      where l.partner_id=partner and l.created_at>=start_at),'[]'::jsonb),
    'payouts',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'amount_minor',r.amount_minor,'currency',r.currency,'status',r.status,'period_start',r.period_start,'period_end',r.period_end,'requested_at',r.requested_at,'paid_at',r.paid_at,'reason',r.reason,'transfer_reference',r.transfer_reference,'evidence_reference',r.evidence_reference) order by r.requested_at desc)
      from public.affiliate_payout_requests r where r.partner_id=partner),'[]'::jsonb),
    'profile',jsonb_build_object('account_status','active','partner_type',a.partner_type,'application_id',a.application_id,
      'country',app.country_code,'language',app.preferred_language,'contact_name',app.contact_name,'contact_email',app.contact_email,'business_name',app.business_name,'channels',app.channels),
    'terms',coalesce((select jsonb_agg(jsonb_build_object('version',t.terms_version,'accepted_at',t.accepted_at,'source',t.source) order by t.accepted_at desc) from public.affiliate_terms_acceptances t where t.auth_user_id=actor),'[]'::jsonb)
  ) into result from public.affiliate_accounts a join public.affiliate_applications app on app.id=a.application_id where a.id=partner;
  return result;
end;
$$;
revoke all on function public.affiliate_partner_report(integer) from public,anon;
grant execute on function public.affiliate_partner_report(integer) to authenticated;

create or replace function public.admin_set_affiliate_product_rule(
  p_product_id bigint,p_eligible boolean,p_rate_bps integer,p_reason text
) returns bigint language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); rule_id bigint; prior jsonb; effective_at timestamptz:=clock_timestamp();
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if p_rate_bps not between 100 and 300 or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_PRODUCT_RULE'; end if;
  if not exists(select 1 from public.products where id=p_product_id) then raise exception 'PRODUCT_NOT_FOUND'; end if;
  select jsonb_build_object('eligible',eligible,'rate_bps',direct_rate_bps,'policy_version',policy_version) into prior
    from public.affiliate_product_rules where product_id=p_product_id and valid_from<=now() and (valid_until is null or valid_until>now()) order by valid_from desc,id desc limit 1;
  update public.affiliate_product_rules set valid_until=greatest(effective_at,valid_from+interval '1 microsecond')
    where product_id=p_product_id and valid_from<=effective_at and (valid_until is null or valid_until>effective_at);
  insert into public.affiliate_product_rules(product_id,eligible,direct_rate_bps,valid_from,policy_version,reason,actor_id)
  values(p_product_id,p_eligible,p_rate_bps,effective_at,'admin-'||to_char(effective_at at time zone 'UTC','YYYYMMDDHH24MISSUS'),trim(p_reason),actor) returning id into rule_id;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'affiliate_product_rule_updated','product',p_product_id::text,trim(p_reason),prior,jsonb_build_object('eligible',p_eligible,'rate_bps',p_rate_bps,'rule_id',rule_id));
  return rule_id;
end;
$$;
revoke all on function public.admin_set_affiliate_product_rule(bigint,boolean,integer,text) from public,anon;
grant execute on function public.admin_set_affiliate_product_rule(bigint,boolean,integer,text) to authenticated;

create or replace function public.admin_set_affiliate_product_rules(
  p_product_ids bigint[],p_eligible boolean,p_rate_bps integer,p_reason text
) returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); product_id bigint; updated_count integer:=0;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if p_product_ids is null or cardinality(p_product_ids) not between 1 and 500
    or cardinality(p_product_ids)<>(select count(distinct x) from unnest(p_product_ids) x)
    or p_rate_bps not between 100 and 300 or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then
    raise exception 'INVALID_BULK_PRODUCT_RULE';
  end if;
  if (select count(*) from public.products where id=any(p_product_ids))<>cardinality(p_product_ids) then raise exception 'PRODUCT_NOT_FOUND'; end if;
  for product_id in select distinct x from unnest(p_product_ids) x order by x loop
    perform public.admin_set_affiliate_product_rule(product_id,p_eligible,p_rate_bps,trim(p_reason));
    updated_count:=updated_count+1;
  end loop;
  return updated_count;
end;
$$;
revoke all on function public.admin_set_affiliate_product_rules(bigint[],boolean,integer,text) from public,anon;
grant execute on function public.admin_set_affiliate_product_rules(bigint[],boolean,integer,text) to authenticated;

create or replace function public.admin_set_affiliate_partner_status(p_partner_id uuid,p_status text,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); old_status text;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if p_status not in ('active','suspended','terminated') or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_PARTNER_STATUS'; end if;
  select status into old_status from public.affiliate_accounts where id=p_partner_id for update;
  if old_status is null then raise exception 'PARTNER_NOT_FOUND'; end if;
  update public.affiliate_accounts set status=p_status where id=p_partner_id;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'affiliate_partner_status_updated','partner',p_partner_id::text,trim(p_reason),jsonb_build_object('status',old_status),jsonb_build_object('status',p_status));
  return jsonb_build_object('status',p_status);
end;
$$;
revoke all on function public.admin_set_affiliate_partner_status(uuid,text,text) from public,anon;
grant execute on function public.admin_set_affiliate_partner_status(uuid,text,text) to authenticated;

create or replace function public.admin_set_affiliate_flags(p_flags jsonb,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); prior jsonb; next_settings public.affiliate_program_settings%rowtype;
begin
  if actor is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if jsonb_typeof(p_flags)<>'object' or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_FEATURE_FLAGS'; end if;
  select to_jsonb(s) into prior from public.affiliate_program_settings s where id;
  update public.affiliate_program_settings set
    program_public=coalesce((p_flags->>'program_public')::boolean,program_public),
    applications_open=coalesce((p_flags->>'applications_open')::boolean,applications_open),
    link_creation_enabled=coalesce((p_flags->>'link_creation_enabled')::boolean,link_creation_enabled),
    attribution_enabled=coalesce((p_flags->>'attribution_enabled')::boolean,attribution_enabled),
    direct_commission_enabled=coalesce((p_flags->>'direct_commission_enabled')::boolean,direct_commission_enabled),
    indirect_commission_enabled=coalesce((p_flags->>'indirect_commission_enabled')::boolean,indirect_commission_enabled),
    campaigns_enabled=coalesce((p_flags->>'campaigns_enabled')::boolean,campaigns_enabled),
    payout_requests_enabled=coalesce((p_flags->>'payout_requests_enabled')::boolean,payout_requests_enabled),
    cross_device_enabled=coalesce((p_flags->>'cross_device_enabled')::boolean,cross_device_enabled),
    international_payouts_enabled=coalesce((p_flags->>'international_payouts_enabled')::boolean,international_payouts_enabled),
    b2b_quote_attribution_enabled=coalesce((p_flags->>'b2b_quote_attribution_enabled')::boolean,b2b_quote_attribution_enabled),
    updated_at=now(),updated_by=actor where id returning * into next_settings;
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,prior_value,new_value)
  values(actor,'affiliate_feature_flags_updated','program_settings','true',trim(p_reason),prior,to_jsonb(next_settings));
  return to_jsonb(next_settings);
end;
$$;
revoke all on function public.admin_set_affiliate_flags(jsonb,text) from public,anon;
grant execute on function public.admin_set_affiliate_flags(jsonb,text) to authenticated;

commit;

create or replace function public.affiliate_public_status()
returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
  select jsonb_build_object('program_public',s.program_public,'applications_open',s.applications_open,
    'link_creation_enabled',s.link_creation_enabled,'attribution_enabled',s.attribution_enabled,
    'direct_commission_enabled',s.direct_commission_enabled,'payout_requests_enabled',s.payout_requests_enabled,
    'minimum_payout_minor',s.minimum_payout_minor,'settlement_currency',s.settlement_currency)
  from public.affiliate_program_settings s where s.id
$$;
revoke all on function public.affiliate_public_status() from public;
grant execute on function public.affiliate_public_status() to anon,authenticated;
