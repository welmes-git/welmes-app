-- Metadata and aggregate counts only. No schema/data/customer changes.
begin read only;
select jsonb_build_object(
 'observed_at',now(),
 'migration_ledger',to_regclass('supabase_migrations.schema_migrations')::text,
 'tables',(select jsonb_object_agg(n,to_regclass('public.'||n) is not null) from unnest(array['affiliate_accounts','affiliate_links','affiliate_order_attributions','affiliate_order_lines','affiliate_commission_ledger','affiliate_member_referrals','affiliate_referral_touches']) n),
 'settings',(select to_jsonb(s)-'updated_by' from public.affiliate_program_settings s where id),
 'counts',jsonb_build_object('partners',(select count(*) from public.affiliate_accounts),'links',(select count(*) from public.affiliate_links),'order_attributions',(select count(*) from public.affiliate_order_attributions),'ledger',(select count(*) from public.affiliate_commission_ledger),'payouts',(select count(*) from public.affiliate_commission_ledger where transaction_type='payout')),
 'product_rates',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from (select direct_rate_bps,count(*) from public.affiliate_product_rules where valid_from<=now() and (valid_until is null or valid_until>now()) group by direct_rate_bps) r),
 'source_functions',(select jsonb_object_agg(p.proname,md5(pg_get_functiondef(p.oid))) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('place_order','place_order_with_affiliate','affiliate_partner_balance','finish_affiliate_outbox','affiliate_partner_report')),
 'organization_relations',(select coalesce(jsonb_agg(table_name),'[]') from information_schema.tables where table_schema='public' and table_name ~ '(organization|business_account|company_member)')
) as environment_review;
commit;
