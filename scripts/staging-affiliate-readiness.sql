-- Read-only acceptance evidence. Run only against the explicitly named staging ref.
select jsonb_build_object(
  'migration_count',(select count(*) from supabase_migrations.schema_migrations),
  'latest_migration',(select max(version) from supabase_migrations.schema_migrations),
  'fulfilment_reviews',(select count(*) from public.orders where payment_review_required),
  'open_high_risk',(select count(*) from public.affiliate_risk_flags where severity in ('high','critical') and review_status in ('open','under_review','appealed')),
  'outbox',(select jsonb_agg(x) from (select status,count(*) as count from public.affiliate_outbox group by status order by status) x),
  'batches',(select jsonb_agg(jsonb_build_object('id',b.id,'status',b.status,'amount',b.total_minor,
    'transfer_reference',b.transfer_reference,'reason',b.reason)) from public.affiliate_payout_batches b),
  'actual_payout_ledger_entries',(select count(*) from public.affiliate_commission_ledger where transaction_type='payout'),
  'reservation_net',(select coalesce(sum(amount_minor),0) from public.affiliate_commission_ledger where transaction_type in ('payout_reservation','payout_release')),
  'return_hold_days',(select commission_return_hold_days from public.affiliate_program_settings where id),
  'review_closures',(select jsonb_agg(jsonb_build_object('order',entity_id,'action',action,'actor',actor_id,'result',new_value)) from public.affiliate_audit_log
    where entity_id in ('ORD-20261206-DA041','ORD-20261207-8BFFD','ORD-20261207-E8FCC','TEST-FR-20261208')
      and action in ('fulfilment_review_closed','staging_fixture_retired')),
  'notice_select_granted',has_table_privilege('authenticated','public.notifications','select')
) as staging_acceptance;
