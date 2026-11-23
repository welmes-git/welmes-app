-- Prepared locally on 2026-10-25. Review before any deployment.
-- Read-only stored-state observations. This is NOT a scheduler heartbeat, SLO,
-- delivery confirmation or provider reconciliation service.
create or replace function public.admin_operations_health()
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare observed_at timestamptz:=statement_timestamp(); result jsonb:='{}'; spec record;
 source_oid regclass; missing_columns text[]; observation jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_ONLY' using errcode='42501';end if;
 for spec in select * from (values
 ('memberMail','member_mail_outbox',array['status','created_at','available_at','locked_at','attempts','first_attempt_at'],
 $query$select jsonb_build_object(
 'totalCount',count(*),'pendingCount',count(*) filter(where status='pending'),'failedCount',count(*) filter(where status='failed'),
 'processingCount',count(*) filter(where status='processing'),'sentCount',count(*) filter(where status='sent'),
 'workerEligibleCount',count(*) filter(where attempts<8 and (first_attempt_at is null or first_attempt_at>$1-interval '23 hours') and (((status in('pending','failed')) and available_at<=$1) or (status='processing' and locked_at<$1-interval '5 minutes'))),
 'attemptLimitCount',count(*) filter(where status<>'sent' and attempts>=8),
 'processingLeasePastWorkerRecoveryCount',count(*) filter(where status='processing' and locked_at<$1-interval '5 minutes'),
 'deliveryWindowElapsedCount',count(*) filter(where status<>'sent' and first_attempt_at<=$1-interval '23 hours'),
 'oldestUnsentAgeSeconds',extract(epoch from($1-min(created_at) filter(where status<>'sent')))::bigint,
 'oldestProcessingLockAgeSeconds',extract(epoch from($1-min(locked_at) filter(where status='processing')))::bigint,
 'processingWithoutLockCount',count(*) filter(where status='processing' and locked_at is null),
 'missingCreatedAtCount',count(*) filter(where created_at is null),'futureCreatedAtCount',count(*) filter(where created_at>$1)) from public.member_mail_outbox$query$),
 ('supportMail','buyer_support_mail',array['status','created_at','available_at','locked_at','attempts'],
 $query$select jsonb_build_object(
 'totalCount',count(*),'pendingCount',count(*) filter(where status='pending'),'failedCount',count(*) filter(where status='failed'),
 'processingCount',count(*) filter(where status='processing'),'sentCount',count(*) filter(where status='sent'),
 'workerEligibleCount',count(*) filter(where attempts<8 and (((status in('pending','failed')) and available_at<=$1) or (status='processing' and locked_at<$1-interval '5 minutes'))),
 'attemptLimitCount',count(*) filter(where status<>'sent' and attempts>=8),
 'processingLeasePastWorkerRecoveryCount',count(*) filter(where status='processing' and locked_at<$1-interval '5 minutes'),
 'oldestUnsentAgeSeconds',extract(epoch from($1-min(created_at) filter(where status<>'sent')))::bigint,
 'processingWithoutLockCount',count(*) filter(where status='processing' and locked_at is null),
 'missingCreatedAtCount',count(*) filter(where created_at is null),'futureCreatedAtCount',count(*) filter(where created_at>$1)) from public.buyer_support_mail$query$),
 ('webhooks','paypal_webhook_events',array['outcome','received_at'],
 $query$select jsonb_build_object('receivedCount',count(*),
 'incompleteCount',count(*) filter(where nullif(btrim(outcome),'') is null),
 'withOutcomeCount',count(*) filter(where nullif(btrim(outcome),'') is not null),
 'oldestIncompleteAgeSeconds',extract(epoch from($1-min(received_at) filter(where nullif(btrim(outcome),'') is null)))::bigint,
 'missingReceivedAtCount',count(*) filter(where received_at is null),'futureReceivedAtCount',count(*) filter(where received_at>$1)) from public.paypal_webhook_events$query$),
 ('payments','orders',array['status','payment_status','payment_method','payment_review_required','payment_capture_inflight','payment_capture_started_at','payment_due_at','dispute_status','created_at'],
 $query$select jsonb_build_object('reviewRequiredCount',count(*) filter(where payment_review_required),
 'captureInflightCount',count(*) filter(where payment_capture_inflight),
 'captureWithoutStartedAtCount',count(*) filter(where payment_capture_inflight and payment_capture_started_at is null),
 'oldestCaptureAgeSeconds',extract(epoch from($1-min(payment_capture_started_at) filter(where payment_capture_inflight)))::bigint,
 'captureStartInFutureCount',count(*) filter(where payment_capture_inflight and payment_capture_started_at>$1),
 'cancelledPaidCount',count(*) filter(where status='cancelled' and payment_status='paid'),
 'bankUnpaidPastDueCount',count(*) filter(where status<>'cancelled' and payment_status='unpaid' and payment_method='bank_transfer' and payment_due_at<=$1),
 'openDisputeOrderCount',count(*) filter(where dispute_status='open'),'lostDisputeOrderCount',count(*) filter(where dispute_status='lost'),
 'oldestReviewOrderAgeSeconds',extract(epoch from($1-min(created_at) filter(where payment_review_required)))::bigint) from public.orders$query$),
 ('paypalCreation','orders',array['paypal_creation_inflight','paypal_creation_started_at'],
 $query$select jsonb_build_object('creationInflightCount',count(*) filter(where paypal_creation_inflight),
 'creationWithoutStartedAtCount',count(*) filter(where paypal_creation_inflight and paypal_creation_started_at is null),
 'oldestCreationAgeSeconds',extract(epoch from($1-min(paypal_creation_started_at) filter(where paypal_creation_inflight)))::bigint,
 'creationStartInFutureCount',count(*) filter(where paypal_creation_inflight and paypal_creation_started_at>$1)) from public.orders$query$),
 ('disputes','paypal_disputes',array['status','provider_updated_at'],
 $query$select jsonb_build_object('totalDisputeCount',count(*),'openCount',count(*) filter(where status='open'),
 'lostCount',count(*) filter(where status='lost'),'resolvedCount',count(*) filter(where status='resolved'),'wonCount',count(*) filter(where status='won'),
 'oldestOpenProviderUpdateAgeSeconds',extract(epoch from($1-min(provider_updated_at) filter(where status='open')))::bigint,
 'missingProviderUpdateCount',count(*) filter(where provider_updated_at is null),'futureProviderUpdateCount',count(*) filter(where provider_updated_at>$1)) from public.paypal_disputes$query$),
 ('fx','fx_rates',array['currency','fetched_at'],
 $query$select jsonb_build_object('currencyCount',count(*),'olderThanCheckout72HoursCount',count(*) filter(where currency<>'JPY' and fetched_at<$1-interval '72 hours'),
 'oldestObservationAgeSeconds',extract(epoch from($1-min(fetched_at)))::bigint,
 'missingFetchedAtCount',count(*) filter(where fetched_at is null),'futureFetchedAtCount',count(*) filter(where fetched_at>$1),
 'currencies',coalesce(jsonb_agg(jsonb_build_object('currency',case when currency~'^[A-Z]{3}$' then currency else 'INVALID_CODE' end,'fetchedAt',fetched_at,'ageSeconds',case when fetched_at is null then null else extract(epoch from($1-fetched_at))::bigint end) order by currency),'[]'::jsonb)) from public.fx_rates$query$),
 ('rfqs','commercial_rfqs',array['status','created_at'],
 $query$select jsonb_build_object('requestedCount',count(*) filter(where status='requested'),'underReviewCount',count(*) filter(where status='under_review'),
 'quotedCount',count(*) filter(where status='quoted'),'acceptedCount',count(*) filter(where status='accepted'),'declinedCount',count(*) filter(where status='declined'),
 'oldestUnreviewedAgeSeconds',extract(epoch from($1-min(created_at) filter(where status in('requested','under_review'))))::bigint,
 'missingCreatedAtCount',count(*) filter(where created_at is null),'futureCreatedAtCount',count(*) filter(where created_at>$1)) from public.commercial_rfqs$query$),
 ('quotations','commercial_quotations',array['status','expires_at'],
 $query$select jsonb_build_object('draftCount',count(*) filter(where status='draft'),'issuedCount',count(*) filter(where status='issued'),
 'issuedPastExpiryCount',count(*) filter(where status='issued' and expires_at<=$1),'issuedWithoutExpiryCount',count(*) filter(where status='issued' and expires_at is null),
 'oldestIssuedExpiryAgeSeconds',extract(epoch from($1-min(expires_at) filter(where status='issued' and expires_at<=$1)))::bigint) from public.commercial_quotations$query$),
 ('procurement','purchase_orders',array['status','created_at','sent_at'],
 $query$select jsonb_build_object('draftCount',count(*) filter(where status='draft'),'sentCount',count(*) filter(where status='sent'),
 'acceptedCount',count(*) filter(where status='accepted'),'partiallyReceivedCount',count(*) filter(where status='partially_received'),
 'receivedCount',count(*) filter(where status='received'),'cancelledCount',count(*) filter(where status='cancelled'),
 'oldestOpenAgeSeconds',extract(epoch from($1-min(created_at) filter(where status in('draft','sent','accepted','partially_received'))))::bigint,
 'sentWithoutTimestampCount',count(*) filter(where status='sent' and sent_at is null),
 'missingCreatedAtCount',count(*) filter(where created_at is null),'futureCreatedAtCount',count(*) filter(where created_at>$1)) from public.purchase_orders$query$)
 ) as sections(name,relation_name,required_columns,query_sql)
 loop
  source_oid:=to_regclass('public.'||spec.relation_name);
  if source_oid is null then
   observation:=jsonb_build_object('availability','unavailable','reason','RELATION_UNAVAILABLE');
  else
   select array_agg(required order by required) into missing_columns from unnest(spec.required_columns) as required
    where not exists(select 1 from pg_catalog.pg_attribute where attrelid=source_oid and attname=required and attnum>0 and not attisdropped);
   if missing_columns is not null then
    observation:=jsonb_build_object('availability','unavailable','reason','SCHEMA_COLUMNS_UNAVAILABLE','missingFields',to_jsonb(missing_columns));
   else
    execute spec.query_sql into observation using observed_at;
    observation:=jsonb_build_object('availability','observed','metrics',observation);
   end if;
  end if;
  result:=result||jsonb_build_object(spec.name,observation);
 end loop;
 return jsonb_build_object('observedAt',observed_at,'readOnly',true,'scope','stored_database_state_only','sections',result);
end;$$;
revoke all on function public.admin_operations_health() from public,anon;
grant execute on function public.admin_operations_health() to authenticated;
comment on function public.admin_operations_health() is 'Admin-only, read-only queue/freshness observations; no PII, prices, provider calls, mutations, health/SLA verdict or worker liveness claim.';
