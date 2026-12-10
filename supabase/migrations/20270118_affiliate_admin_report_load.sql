begin;

-- Keep the administrator's initial report to one global aggregation. Partner
-- detail is loaded only when expanded, through the existing partner-scoped
-- metrics function. This avoids recalculating the full report once per account.
create or replace function public.affiliate_lifetime_admin_report() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 return public.affiliate_lifetime_metrics(null)||jsonb_build_object(
  'affiliates',(select count(*) from public.affiliate_accounts),
  'attribution_conflicts',(select count(*) from public.affiliate_audit_log where action='lifetime_attribution_resolved' and (new_value->>'product_priority_items')::integer>0),
  'deduplicated_order_retries',(select count(*) from public.affiliate_audit_log where action='affiliate_order_retry_deduplicated'),
  'fraud_reviews',(select count(*) from public.affiliate_risk_flags where reason_code like 'lifetime_%' and review_status in ('open','under_review','appealed')),
  'qualified_referral_touches',(select count(*) from public.affiliate_referral_touches),
  'by_affiliate','[]'::jsonb
 );
end $$;

create function public.affiliate_lifetime_admin_partners(p_limit integer default 50,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 10000000 then
  raise exception 'INVALID_AFFILIATE_REPORT_PAGE' using errcode='22023';
 end if;
 return jsonb_build_object(
  'total',(select count(*)::integer from public.affiliate_accounts),
  'rows',coalesce((select jsonb_agg(jsonb_build_object('partner_id',page.id) order by page.id) from (
    select a.id from public.affiliate_accounts a order by a.id limit p_limit offset p_offset
  ) page),'[]'::jsonb)
 );
end $$;

revoke all on function public.affiliate_lifetime_admin_report() from public,anon;
revoke all on function public.affiliate_lifetime_admin_partners(integer,integer) from public,anon;
grant execute on function public.affiliate_lifetime_admin_report() to authenticated;
grant execute on function public.affiliate_lifetime_admin_partners(integer,integer) to authenticated;

commit;
