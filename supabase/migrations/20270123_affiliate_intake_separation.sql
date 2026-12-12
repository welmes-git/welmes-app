begin;

-- Publication of earning terms must never turn an application receipt into
-- acceptance of those terms. Keep the existing validation and receipt writer.
create or replace function public.submit_affiliate_application(
 p_partner_type text,p_country_code text,p_language text,p_contact_name text,
 p_contact_email text,p_business_name text,p_channels jsonb,p_terms_version text
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 if p_terms_version is distinct from 'application-2026-12-12' then
  raise exception 'APPLICATION_NOTICE_REQUIRED';
 end if;
 if p_partner_type is distinct from 'business' or p_country_code is distinct from 'JP'
  or nullif(trim(p_business_name),'') is null then raise exception 'INTAKE_JP_BUSINESS_ONLY'; end if;
 -- Serialize duplicate submissions for the same authenticated applicant.
 perform pg_advisory_xact_lock(hashtextextended('affiliate-application:'||auth.uid()::text,0));
 return public._submit_affiliate_application_before_intake(p_partner_type,p_country_code,p_language,
  p_contact_name,p_contact_email,p_business_name,p_channels,p_terms_version);
end $$;

-- An applicant may withdraw only their own unconverted, open intake.
-- A concurrent review locks the same row. Never delete an account, its
-- application, any consent receipt or an audit/financial record.
create function public.withdraw_affiliate_intake(p_application_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid();
begin
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('affiliate-application:'||actor::text,0));
 delete from public.affiliate_applications a
 where a.id=p_application_id and a.auth_user_id=actor and a.terms_version='application-2026-12-12'
 and a.status in ('submitted','under_review','changes_requested')
 and not exists(select 1 from public.affiliate_accounts ac where ac.application_id=a.id);
 if not found then return false; end if;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
 values(actor,'application_withdrawn','application',p_application_id::text,
  'Applicant withdrew unconverted intake',jsonb_build_object('version','application-2026-12-12'));
 return true;
end $$;
revoke all on function public.withdraw_affiliate_intake(uuid) from public,anon;
grant execute on function public.withdraw_affiliate_intake(uuid) to authenticated;
-- Product discovery and link issuance compare against settings.policy_version.
-- Switch only at first lifetime activation, in the same transaction as the
-- existing audited 100 bps boundary. Existing order snapshots stay untouched.
create function public.affiliate_set_lifetime_terms_version() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
 new.policy_version:='lifetime-1';
 return new;
end $$;
revoke all on function public.affiliate_set_lifetime_terms_version() from public,anon,authenticated;
create trigger affiliate_lifetime_terms_version before update of lifetime_acquisition_enabled
 on public.affiliate_program_settings for each row
 when (new.lifetime_acquisition_enabled and old.lifetime_policy_started_at is null)
 execute function public.affiliate_set_lifetime_terms_version();
commit;
