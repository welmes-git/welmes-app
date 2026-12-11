begin;

-- Add determinate integrity signals to the existing operational monitor.
-- Counts only: customer contacts, receipt hashes and payment payloads never
-- enter alert details or email. Acquisition pauses do not expire contracts.
create function public.affiliate_integrity_health() returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object(
  'pending_verified_referrals',(select count(*) from public.affiliate_signup_claims s
   join auth.users u on u.id=s.auth_user_id join public.members m on m.auth_id=u.id
   join public.affiliate_signup_intents i on i.token_hash=s.intent_hash
   join public.affiliate_referral_touches t on t.id=i.touch_id
   where greatest(s.registered_at,u.email_confirmed_at)<now()-interval '15 minutes'
    and u.email_confirmed_at is not null and public.affiliate_lifetime_policy(t.partner_id) is not null
    and not public.affiliate_session_is_revoked(encode(t.session_token_hash,'hex'))
    and not exists(select 1 from public.affiliate_member_referrals r where r.member_id=m.id)
    and not exists(select 1 from public.affiliate_accounts a join public.members own on own.auth_id=a.auth_user_id
     where a.id=t.partner_id and (a.auth_user_id=u.id or lower(own.email)=lower(m.email)))),
  'missing_accruals',(select count(*) from public.affiliate_order_lines l
   join public.affiliate_order_attributions a on a.id=l.attribution_id join public.orders o on o.id=a.order_id
   where o.payment_status='paid' and o.status<>'cancelled' and o.paid_at<now()-interval '15 minutes'
    and l.currency='JPY' and l.hold_reason is null and floor(l.eligible_net_minor::numeric*l.direct_rate_bps/10000)>0
    and not exists(select 1 from public.affiliate_commission_ledger x where x.order_line_id=l.id and x.transaction_type='accrual')),
  'duplicate_accruals',(select count(*) from (select order_line_id from public.affiliate_commission_ledger
    where transaction_type='accrual' and order_line_id is not null group by order_line_id having count(*)>1) d),
  'refund_net_mismatches',(select count(*) from public.affiliate_order_lines l
   where l.currency='JPY' and exists(select 1 from public.affiliate_refund_reviews r where r.order_line_id=l.id and r.status='approved')
    and coalesce((select sum(x.amount_minor) from public.affiliate_commission_ledger x
     where x.order_line_id=l.id and x.transaction_type in ('accrual','adjustment','reversal')),0)
    <>floor((l.eligible_net_minor-coalesce((select sum(r.refunded_product_minor) from public.affiliate_refund_reviews r
      where r.order_line_id=l.id and r.status='approved'),0))::numeric*l.direct_rate_bps/10000)),
  'unprocessed_webhooks',(select count(*) from public.paypal_webhook_events where outcome is null and received_at<now()-interval '15 minutes'),
  'failed_payouts',(select count(distinct entity_id) from public.affiliate_audit_log
    where action='payout_result_failed' and created_at>now()-interval '1 day'),
  'stalled_payouts',(select count(*) from public.affiliate_payout_batches where status in ('processing','reconciliation_required')
    and coalesce(approved_at,created_at)<now()-interval '1 day'),
  'paid_ledger_mismatches',(select count(*) from public.affiliate_payout_batch_items i join public.affiliate_payout_batches b on b.id=i.batch_id
    where b.status='paid' and not exists(select 1 from public.affiliate_commission_ledger l
      where l.partner_id=i.partner_id and l.transaction_type='payout' and l.amount_minor=-i.amount_minor
        and l.idempotency_key='affiliate-payout-paid:'||i.payout_request_id::text))
 );
$$;
revoke all on function public.affiliate_integrity_health() from public,anon,authenticated;
grant execute on function public.affiliate_integrity_health() to service_role;

-- Reuse the existing five alerts, independent delivery leases and receipt UI.
create or replace function public.evaluate_affiliate_alerts() returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare h jsonb:=public.affiliate_worker_health(); k text;active boolean;a uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('affiliate-alert-evaluation',0));
 h:=h||public.affiliate_integrity_health();
 foreach k in array array['worker_stale','worker_failures','queue_old','retry_exhausted','batch_mismatch',
  'pending_verified_referrals','missing_accruals','duplicate_accruals','refund_net_mismatches',
  'unprocessed_webhooks','failed_payouts','stalled_payouts','paid_ledger_mismatches'] loop
  active:=case k
   when 'worker_stale' then (h->>'last_success_at') is null or (h->>'last_success_at')::timestamptz<now()-interval '15 minutes'
   when 'worker_failures' then (h->>'consecutive_failures')::integer>=3
   when 'queue_old' then (h->>'oldest_due_at')::timestamptz<now()-interval '15 minutes'
   when 'retry_exhausted' then (h->>'exhausted_count')::integer>0
   when 'batch_mismatch' then (h->>'batch_mismatch_count')::integer>0
   else (h->>k)::bigint>0 end;
  if coalesce(active,false) then
   insert into public.affiliate_operational_alerts(alert_key,status,details) values(k,'open',h)
    on conflict(alert_key) where status='open' do nothing returning id into a;
   if a is not null then insert into public.affiliate_alert_deliveries(alert_id,kind) values(a,'opened');end if;
  else
   update public.affiliate_operational_alerts set status='resolved',resolved_at=now(),details=h
    where alert_key=k and status='open' returning id into a;
   if a is not null then insert into public.affiliate_alert_deliveries(alert_id,kind) values(a,'resolved') on conflict do nothing;end if;
  end if;
  a:=null;
 end loop;
 return h;
end $$;
revoke all on function public.evaluate_affiliate_alerts() from public,anon,authenticated;
grant execute on function public.evaluate_affiliate_alerts() to service_role;
commit;
