begin;
-- The report only returns opaque referral IDs, signup dates and coarse activity.
-- Customer contact data and individual order contents never leave the server.
create function public.affiliate_lifetime_metrics(p_partner uuid default null) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.is_admin() and not exists(select 1 from public.affiliate_accounts where id=p_partner and auth_user_id=auth.uid()) then raise exception 'AFFILIATE_REPORT_FORBIDDEN' using errcode='42501';end if;
 with referrals as (
  select r.* from public.affiliate_member_referrals r where p_partner is null or r.partner_id=p_partner
 ), activity as (
  select r.id,count(distinct o.id) filter(where l.id is not null) purchases,coalesce(sum(l.eligible_net_minor-coalesce((select sum(v.refunded_product_minor) from public.affiliate_refund_reviews v where v.order_line_id=l.id and v.status='approved'),0)),0) sales
  from referrals r left join public.orders o on o.member_id=r.member_id and o.created_at>=r.confirmed_at
   and o.payment_status in ('paid','refunded') and o.paid_amount>coalesce(o.refunded_amount,0) and o.status<>'cancelled'
  left join public.affiliate_order_attributions a on a.order_id=o.id
  left join public.affiliate_order_lines l on l.attribution_id=a.id
  group by r.id
 ), earnings as (
  select a.commission_type,coalesce(sum(c.amount_minor),0) amount
  from public.affiliate_commission_ledger c join public.affiliate_order_lines l on l.id=c.order_line_id
  join public.affiliate_order_attributions a on a.id=l.attribution_id
  where (p_partner is null or c.partner_id=p_partner) and c.transaction_type in ('accrual','adjustment','reversal') group by a.commission_type
 ) select jsonb_build_object(
  'referrals',(select count(*) from referrals),
  'product_signups',(select count(*) from referrals where acquisition_source='product'),
  'invitation_signups',(select count(*) from referrals where acquisition_source='invitation'),
  'product_referral_touches',(select count(*) from public.affiliate_referral_touches t where t.source='product' and (p_partner is null or t.partner_id=p_partner)),
  'invitation_referral_touches',(select count(*) from public.affiliate_referral_touches t where t.source='invitation' and (p_partner is null or t.partner_id=p_partner)),
  'purchasing_members',(select count(*) from activity where purchases>0),
  'repeat_purchasing_members',(select count(*) from activity where purchases>1),
  'eligible_sales_minor',(select coalesce(sum(sales),0) from activity),
  'product_commission_minor',(select coalesce(sum(amount),0) from earnings where commission_type='product_affiliate'),
  'lifetime_commission_minor',(select coalesce(sum(amount),0) from earnings where commission_type='lifetime_referral'),
  'total_earned_minor',(select coalesce(sum(amount),0) from earnings),
  'current_month_earned_minor',(select coalesce(sum(c.amount_minor),0) from public.affiliate_commission_ledger c
   where (p_partner is null or c.partner_id=p_partner) and c.transaction_type in ('accrual','adjustment','reversal')
   and c.created_at>=date_trunc('month',now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo'),
  'gross_profit_after_commission_minor',null,
  'affiliate_eligible_sales_minor',(select coalesce(sum(l.eligible_net_minor-coalesce((select sum(v.refunded_product_minor) from public.affiliate_refund_reviews v where v.order_line_id=l.id and v.status='approved'),0)),0)
   from public.affiliate_order_lines l join public.affiliate_order_attributions a on a.id=l.attribution_id join public.orders o on o.id=a.order_id
   where (p_partner is null or a.partner_id=p_partner) and o.payment_status in ('paid','refunded') and o.paid_amount>coalesce(o.refunded_amount,0) and o.status<>'cancelled'),
  'referral_cohort_commission_minor',(select coalesce(sum(c.amount_minor),0) from referrals r join public.orders o on o.member_id=r.member_id and o.created_at>=r.confirmed_at
   join public.affiliate_order_attributions a on a.order_id=o.id join public.affiliate_order_lines l on l.attribution_id=a.id
   join public.affiliate_commission_ledger c on c.order_line_id=l.id and c.transaction_type in ('accrual','adjustment','reversal')),
  'by_source_link',coalesce((select jsonb_agg(to_jsonb(x)) from (
    select l.id link_id,l.code,l.link_type,
     (select count(*) from public.affiliate_referral_touches t where t.link_id=l.id) qualified_visits,
     (select count(*) from referrals r where r.source_link_id=l.id) new_members,
     (select coalesce(sum(a.sales),0) from referrals r join activity a on a.id=r.id where r.source_link_id=l.id) eligible_sales_minor
    from public.affiliate_links l where (p_partner is null or l.partner_id=p_partner) and l.link_type in ('product','invitation')
    order by l.created_at desc limit 100
   ) x),'[]'::jsonb),
  'members',coalesce((select jsonb_agg(jsonb_build_object('referral',r.id,'joined_at',r.confirmed_at,'source',r.acquisition_source,
   'activity',case when a.purchases>1 then 'repeat_buyer' when a.purchases>0 then 'buyer' else 'no_purchase' end) order by r.confirmed_at desc)
   from (select * from referrals order by confirmed_at desc limit 100) r join activity a on a.id=r.id),'[]'::jsonb),
  'monthly',coalesce((select jsonb_agg(jsonb_build_object('month',m."month",'new_members',n) order by m."month") from
   (select to_char(confirmed_at at time zone 'Asia/Tokyo','YYYY-MM') as "month",count(*) n from referrals group by 1) m),'[]'::jsonb),
  'monthly_sales',coalesce((select jsonb_agg(to_jsonb(m) order by m."month") from (
   select to_char(o.created_at at time zone 'Asia/Tokyo','YYYY-MM') as "month",
    sum(l.eligible_net_minor-coalesce((select sum(v.refunded_product_minor) from public.affiliate_refund_reviews v where v.order_line_id=l.id and v.status='approved'),0)) eligible_sales_minor
   from referrals r join public.orders o on o.member_id=r.member_id and o.created_at>=r.confirmed_at
   join public.affiliate_order_attributions a on a.order_id=o.id join public.affiliate_order_lines l on l.attribution_id=a.id
   where o.payment_status in ('paid','refunded') and o.paid_amount>coalesce(o.refunded_amount,0) and o.status<>'cancelled' group by 1
  ) m),'[]'::jsonb)
 ) into result;
 return result;
end $$;
revoke all on function public.affiliate_lifetime_metrics(uuid) from public,anon;
grant execute on function public.affiliate_lifetime_metrics(uuid) to authenticated;

-- Existing balances and payout reports are used as-is. These are causes and
-- dimensions of that same ledger, never an additional wallet or balance.
do $$declare s text;begin
 s:=pg_get_functiondef('public.affiliate_partner_report(integer)'::regprocedure);
 s:=replace(s,'count(*) from public.affiliate_order_attributions a','count(distinct a.order_id) from public.affiliate_order_attributions a');
 s:=replace(s,'''id'',l.id,''type'',l.transaction_type',
  '''id'',l.id,''commission_type'',(select a.commission_type from public.affiliate_order_attributions a where a.id=ol.attribution_id),''order_id'',(select a.order_id from public.affiliate_order_attributions a where a.id=ol.attribution_id),''type'',l.transaction_type');
 s:=replace(s,'''product_id'',ol.product_id',
  '''product_id'',case when (select a.commission_type from public.affiliate_order_attributions a where a.id=ol.attribution_id)=''lifetime_referral'' then null else ol.product_id end');
 s:=replace(s,'select count(*) orders,','select count(distinct at.order_id) orders,');
 s:=replace(s,'return result;','return result||jsonb_build_object(''lifetime'',public.affiliate_lifetime_metrics(partner));');
 execute s;
end $$;
create function public.affiliate_lifetime_admin_report() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 return public.affiliate_lifetime_metrics(null)||jsonb_build_object(
  'affiliates',(select count(*) from public.affiliate_accounts),
  'attribution_conflicts',(select count(*) from public.affiliate_audit_log where action='lifetime_attribution_resolved' and (new_value->>'product_priority_items')::integer>0),
  'deduplicated_order_retries',(select count(*) from public.affiliate_audit_log where action='affiliate_order_retry_deduplicated'),
  'fraud_reviews',(select count(*) from public.affiliate_risk_flags where reason_code like 'lifetime_%' and review_status in ('open','under_review','appealed')),
  'qualified_referral_touches',(select count(*) from public.affiliate_referral_touches),
  'by_affiliate',coalesce((select jsonb_agg(jsonb_build_object('partner_id',a.id,'metrics',public.affiliate_lifetime_metrics(a.id))) from public.affiliate_accounts a),'[]'::jsonb)
 );
end $$;
revoke all on function public.affiliate_lifetime_admin_report() from public,anon;
grant execute on function public.affiliate_lifetime_admin_report() to authenticated;
commit;
