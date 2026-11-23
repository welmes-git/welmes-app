-- Prepared locally. Read-only measurement, not an accounting revenue or marketing attribution model.
begin;
create index if not exists orders_measurement_capture_idx on public.orders(member_id,paid_at,id)
 where payment_status in('paid','refunded') and paid_at is not null;
create index if not exists commercial_rfqs_measurement_created_idx on public.commercial_rfqs(created_at);
create or replace function public.admin_commerce_measurement(p_days integer default 30,p_until timestamptz default now())
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp set timezone='UTC' as $$
declare observed timestamptz:=now();from_at timestamptz;result jsonb;traffic jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_days is null or p_days not in(7,30,90,365) or p_until is null or not isfinite(p_until) or p_until>observed then raise exception 'INVALID_MEASUREMENT_PERIOD' using errcode='22023';end if;
 from_at:=p_until-(p_days*interval '24 hours');
 with member_cohort as (
  select * from public.members where not coalesce(is_admin,false) and created_at>=from_at and created_at<p_until
 ), rfq_cohort as (
  select * from public.commercial_rfqs where created_at>=from_at and created_at<p_until
 ), converted as (
  select distinct r.id from rfq_cohort r join public.commercial_quotations q on q.rfq_id=r.id
  join public.orders o on o.rfq_quotation_id=q.id and o.member_id=r.member_id
  where o.created_at>=r.created_at and o.created_at<=observed
 ), captures as (
  -- No order.date fallback: a missing settlement timestamp is not a measured capture.
  select o.*,
   case when o.paid_currency~'^[A-Z]{3}$' then o.paid_currency else null end as currency_key,
   case when o.ship_to_country~'^[A-Z]{2}$' and o.shipping_address->>'countryCode'~'^[A-Z]{2}$' and o.ship_to_country<>o.shipping_address->>'countryCode' then 'CONFLICT'
    when o.ship_to_country~'^[A-Z]{2}$' then o.ship_to_country
    when o.shipping_address->>'countryCode'~'^[A-Z]{2}$' then o.shipping_address->>'countryCode' else 'UNKNOWN' end as country_key,
   (o.refunded_amount is not null and o.refunded_amount::text not in('NaN','Infinity','-Infinity') and o.refunded_amount>=0 and o.refunded_amount<=o.paid_amount
    and (o.refunded_amount=0 or o.refund_currency=o.paid_currency)
    and (o.payment_status<>'refunded' or (o.refunded_amount=o.paid_amount and o.refund_currency=o.paid_currency))
    and (coalesce(o.payment_provider,'')<>'paypal' or (
     not exists(select 1 from public.paypal_refunds f where f.order_id=o.id and f.status='COMPLETED' and (f.currency is distinct from o.paid_currency or f.amount is null or f.amount::text in('NaN','Infinity','-Infinity') or f.amount<=0))
     and o.refunded_amount=(select coalesce(sum(f.amount),0) from public.paypal_refunds f where f.order_id=o.id and f.status='COMPLETED' and f.currency=o.paid_currency and f.amount::text not in('NaN','Infinity','-Infinity') and f.amount>0)))) as refund_comparable,
   row_number() over(partition by o.member_id order by o.paid_at,o.id) as payer_sequence
  from public.orders o where o.payment_status in('paid','refunded') and o.paid_at is not null and isfinite(o.paid_at) and o.paid_at<=observed
   and o.paid_amount is not null and o.paid_amount::text not in('NaN','Infinity','-Infinity') and o.paid_amount>0 and o.paid_currency~'^[A-Z]{3}$'
 ), capture_cohort as (select * from captures where paid_at>=from_at and paid_at<p_until),
 currency_country as (
  select currency_key,country_key,count(*) as captured_orders,count(distinct member_id) as distinct_payers,
   sum(paid_amount)::text as recorded_capture_amount,
   (coalesce(sum(refunded_amount) filter(where refund_comparable),0))::text as comparable_recorded_refund_amount,
   (coalesce(sum(paid_amount-refunded_amount) filter(where refund_comparable),0))::text as retained_on_known_rows,
   count(*) filter(where not coalesce(refund_comparable,false)) as unknown_refund_state_orders,
   count(*) filter(where status='cancelled') as cancelled_orders_with_capture,
   count(*) filter(where payment_review_required) as review_orders,
   count(*) filter(where dispute_status in('open','lost','resolved')) as unresolved_dispute_orders
  from capture_cohort group by currency_key,country_key
 ), refund_cohort as (
  select f.* from public.paypal_refunds f join public.orders o on o.id=f.order_id
  where f.status='COMPLETED' and f.provider_updated_at>=from_at and f.provider_updated_at<p_until
   and f.amount is not null and f.amount::text not in('NaN','Infinity','-Infinity') and f.amount>0 and f.currency~'^[A-Z]{3}$'
 ), refund_currency as (
  select currency,count(*) as refund_records,sum(amount)::text as recorded_amount from refund_cohort group by currency
 ), pending_refunds as (
  select f.currency,
   case when o.ship_to_country~'^[A-Z]{2}$' and o.shipping_address->>'countryCode'~'^[A-Z]{2}$' and o.ship_to_country<>o.shipping_address->>'countryCode' then 'CONFLICT'
    when o.ship_to_country~'^[A-Z]{2}$' then o.ship_to_country
    when o.shipping_address->>'countryCode'~'^[A-Z]{2}$' then o.shipping_address->>'countryCode' else 'UNKNOWN' end as country,
   count(*) as pending_records,sum(f.amount)::text as recorded_requested_amount
  from public.paypal_refunds f join public.orders o on o.id=f.order_id
  where f.status='PENDING' and f.created_at is not null and isfinite(f.created_at) and f.created_at<=observed
   and f.amount is not null and f.amount::text not in('NaN','Infinity','-Infinity') and f.amount>0 and f.currency~'^[A-Z]{3}$'
  group by f.currency,2
 )
 select jsonb_build_object(
  'observedAt',observed,'readOnly',true,'scope','stored_commerce_records_not_accounting_revenue',
  'period',jsonb_build_object('from',from_at,'until',p_until,'boundary','[from,until)','timezone','UTC','days',p_days),
  'membership',jsonb_build_object(
   'memberRowsCreated',(select count(*) from member_cohort),
   'latestApplicationsSubmitted',(select count(*) from public.members where not coalesce(is_admin,false) and submitted_at>=from_at and submitted_at<p_until),
   'currentApprovedOfCreatedCohort',(select count(*) from member_cohort where status='approved'),
   'currentSuspendedOfCreatedCohort',(select count(*) from member_cohort where status='suspended'),
   'currentApprovalShareOfCreatedCohort',(select case when count(*)=0 then null else round(count(*) filter(where status='approved')::numeric/count(*),6) end from member_cohort)),
  'rfq',jsonb_build_object(
   'requestedCohort',(select count(*) from rfq_cohort),'currentlyAcceptedOfCohort',(select count(*) from rfq_cohort where status='accepted'),
   'linkedOrderRfqOfCohort',(select count(*) from converted),
   'linkedOrderShareOfRfqCohort',case when (select count(*) from rfq_cohort)=0 then null else round((select count(*) from converted)::numeric/(select count(*) from rfq_cohort),6) end,
   'issuedRevisionsInPeriod',(select count(*) from public.commercial_quotations where issued_at>=from_at and issued_at<p_until),
   'acceptedRevisionsInPeriod',(select count(*) from public.commercial_quotations where accepted_at>=from_at and accepted_at<p_until)),
  'orders',jsonb_build_object(
   'createdInPeriod',(select count(*) from public.orders where created_at>=from_at and created_at<p_until),
   'capturedInPeriod',(select count(*) from capture_cohort),
   'distinctRecordedPayers',(select count(distinct member_id) from capture_cohort),
   'firstRecordedPayersInPeriod',(select count(distinct member_id) from capture_cohort where member_id is not null and payer_sequence=1),
   'repeatRecordedPayersInPeriod',(select count(distinct member_id) from capture_cohort where member_id is not null and payer_sequence>1),
   'repeatRecordedCaptureOrders',(select count(*) from capture_cohort where member_id is not null and payer_sequence>1),
   'currentlyUnreversedOrders',(select count(*) from capture_cohort where payment_status='paid' and status<>'cancelled' and refund_comparable and refunded_amount=0 and not payment_review_required and coalesce(dispute_status,'') not in('open','lost','resolved'))),
  'captureCurrencyCountry',coalesce((select jsonb_agg(jsonb_build_object(
   'currency',currency_key,'country',country_key,'capturedOrders',captured_orders,'distinctPayers',distinct_payers,
   'recordedCaptureAmount',recorded_capture_amount,'comparableRecordedRefundAmount',comparable_recorded_refund_amount,
   'retainedOnKnownRows',retained_on_known_rows,'unknownRefundStateOrders',unknown_refund_state_orders,
   'cancelledOrdersWithCapture',cancelled_orders_with_capture,'reviewOrders',review_orders,'unresolvedDisputeOrders',unresolved_dispute_orders
   ) order by currency_key,country_key) from currency_country),'[]'::jsonb),
  'refundRecordsByProviderUpdate',coalesce((select jsonb_agg(jsonb_build_object('currency',currency,'records',refund_records,'recordedAmount',recorded_amount) order by currency) from refund_currency),'[]'::jsonb),
  'pendingRefundRecordsAsOfObservation',coalesce((select jsonb_agg(jsonb_build_object('currency',currency,'country',country,'pendingRecords',pending_records,'recordedRequestedAmount',recorded_requested_amount) order by currency,country) from pending_refunds),'[]'::jsonb),
  'quality',jsonb_build_object(
   'memberRowsWithoutCreatedAt',(select count(*) from public.members where created_at is null),
   'memberRowsCreatedInFuture',(select count(*) from public.members where created_at>observed),
   'ordersWithoutCreatedAt',(select count(*) from public.orders where created_at is null),
   'ordersCreatedInFuture',(select count(*) from public.orders where created_at>observed),
   'captureStateWithoutPaidAt',(select count(*) from public.orders where payment_status in('paid','refunded') and paid_at is null),
   'captureStateWithInvalidPaidAt',(select count(*) from public.orders where payment_status in('paid','refunded') and paid_at is not null and not isfinite(paid_at)),
   'captureStateWithFuturePaidAt',(select count(*) from public.orders where payment_status in('paid','refunded') and paid_at>observed),
   'captureStateWithInvalidAmountOrCurrency',(select count(*) from public.orders where payment_status in('paid','refunded') and (paid_amount is null or paid_amount::text in('NaN','Infinity','-Infinity') or paid_amount<=0 or paid_currency is null or paid_currency !~ '^[A-Z]{3}$')),
   'captureChargeDifferenceRecords',(select count(*) from capture_cohort where paid_amount is distinct from charge_amount or paid_currency is distinct from charge_currency),
   'completedRefundCurrencyMismatch',(select count(*) from public.paypal_refunds f join public.orders o on o.id=f.order_id where f.status='COMPLETED' and f.currency is distinct from o.paid_currency),
   'capturedOrdersWithoutMember',(select count(*) from capture_cohort where member_id is null),
   'capturedOrdersWithUnknownCountry',(select count(*) from capture_cohort where country_key='UNKNOWN'),
   'capturedOrdersWithConflictingCountry',(select count(*) from capture_cohort where country_key='CONFLICT'),
   'completedRefundsWithoutProviderTime',(select count(*) from public.paypal_refunds where status='COMPLETED' and provider_updated_at is null),
   'completedRefundsWithFutureProviderTime',(select count(*) from public.paypal_refunds where status='COMPLETED' and provider_updated_at>observed),
   'invalidCompletedRefundRecords',(select count(*) from public.paypal_refunds where status='COMPLETED' and (amount is null or amount::text in('NaN','Infinity','-Infinity') or amount<=0 or currency is null or currency !~ '^[A-Z]{3}$')),
   'pendingRefundsWithUnusableCreatedAt',(select count(*) from public.paypal_refunds where status='PENDING' and (created_at is null or not isfinite(created_at) or created_at>observed)),
   'invalidPendingRefundRecords',(select count(*) from public.paypal_refunds where status='PENDING' and (amount is null or amount::text in('NaN','Infinity','-Infinity') or amount<=0 or currency is null or currency !~ '^[A-Z]{3}$'))),
  'notMeasurable',jsonb_build_array('qualified_buyer_leads','historical_business_approval_rate','visitor_to_order_conversion','accounting_net_revenue','gross_margin','customer_acquisition_cost','payment_provider_settlement_balance','true_repeat_purchase_rate'),
  'definitionVersion','commerce-records-v1'
 ) into result;
 -- Preserve the consent/DNT/GPC collector. This aggregate never adds client events,
 -- visitor identifiers, prices or PII to marketing telemetry.
 if to_regclass('public.traffic_events') is null then traffic:=jsonb_build_object('availability','unavailable','reason','TRAFFIC_SOURCE_UNAVAILABLE');
 elsif not exists(select 1 from information_schema.columns where table_schema='public' and table_name='traffic_events' and column_name='occurred_at')
  or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='traffic_events' and column_name='event')
  or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='traffic_events' and column_name='session_id') then traffic:=jsonb_build_object('availability','unavailable','reason','TRAFFIC_COLUMNS_UNAVAILABLE');
 else
  execute $query$select jsonb_build_object('availability','observed','sample','consented_collector_records_not_all_visitors',
   'pageViewEvents',count(*) filter(where event='page_view'),'sessionsWithPageView',count(distinct session_id) filter(where event='page_view'),
   'productGateEvents',count(*) filter(where event='product_gate'),'registrationStartEvents',count(*) filter(where event='registration_started'),
   'applicationSubmittedEvents',count(*) filter(where event='application_submitted'),'inquirySubmittedEvents',count(*) filter(where event='inquiry_submitted'))
   from public.traffic_events where occurred_at>=$1 and occurred_at<$2$query$ into traffic using from_at,p_until;
 end if;
 return result||jsonb_build_object('trafficSample',traffic);
end$$;
revoke all on function public.admin_commerce_measurement(integer,timestamptz) from public,anon;
grant execute on function public.admin_commerce_measurement(integer,timestamptz) to authenticated;
comment on function public.admin_commerce_measurement(integer,timestamptz) is 'Administrator-only stored-record counts, cohort definitions, per-currency capture/refund observations and explicit unknown financial/attribution KPIs. No external calls, PII export, or business writes.';
commit;
