begin;
-- Application intake is an operating decision, not approval to earn or pay.
-- Keep the existing policy/clearance and immutable financial boundaries intact.
alter function public.submit_affiliate_application(text,text,text,text,text,text,jsonb,text)
 rename to _submit_affiliate_application_before_intake;
create function public.submit_affiliate_application(
 p_partner_type text,p_country_code text,p_language text,p_contact_name text,
 p_contact_email text,p_business_name text,p_channels jsonb,p_terms_version text
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 if p_terms_version='application-2026-12-12' then
  if p_partner_type is distinct from 'business' or p_country_code is distinct from 'JP'
   or nullif(trim(p_business_name),'') is null then raise exception 'INTAKE_JP_BUSINESS_ONLY';end if;
 elsif not exists(select 1 from public.affiliate_program_settings where id and direct_commission_enabled) then
  raise exception 'APPLICATION_NOTICE_REQUIRED';
 end if;
 return public._submit_affiliate_application_before_intake(p_partner_type,p_country_code,p_language,
  p_contact_name,p_contact_email,p_business_name,p_channels,p_terms_version);
end $$;
revoke all on function public._submit_affiliate_application_before_intake(text,text,text,text,text,text,jsonb,text) from public,anon,authenticated,service_role;
revoke all on function public.submit_affiliate_application(text,text,text,text,text,text,jsonb,text) from public,anon;
grant execute on function public.submit_affiliate_application(text,text,text,text,text,text,jsonb,text) to authenticated;

-- Only new, unconverted intake applications expire. Existing applications,
-- consent receipts, partner accounts, referrals and all financial records remain.
create function public.purge_affiliate_intake() returns integer
language plpgsql security definer set search_path=public,pg_temp as $$
declare removed integer;
begin
 delete from public.affiliate_applications a
 where a.terms_version='application-2026-12-12' and a.updated_at<now()-interval '90 days'
 and not exists(select 1 from public.affiliate_accounts p where p.application_id=a.id);
 get diagnostics removed=row_count;
 if removed>0 then
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
  values('00000000-0000-0000-0000-000000000000','application_intake_retention','program_settings','true','90-day unconverted intake retention; consent and financial records preserved',jsonb_build_object('removed',removed));
 end if;
 return removed;
end $$;
revoke all on function public.purge_affiliate_intake() from public,anon,authenticated;
grant execute on function public.purge_affiliate_intake() to service_role;
do $$begin
 if to_regnamespace('cron') is not null then
  perform cron.schedule('welmes-affiliate-intake-retention','30 17 * * *','select public.purge_affiliate_intake();');
 end if;
end $$;
commit;
