begin;
-- The earlier notice remains usable by cached Japanese business clients only.
alter function public.submit_affiliate_application(text,text,text,text,text,text,jsonb,text)
 rename to _affiliate_submit_jp_intake;
revoke all on function public._affiliate_submit_jp_intake(text,text,text,text,text,text,jsonb,text) from public,anon,authenticated,service_role;
create function public.submit_affiliate_application(
 p_partner_type text,p_country_code text,p_language text,p_contact_name text,
 p_contact_email text,p_business_name text,p_channels jsonb,p_terms_version text
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); result uuid; channel jsonb; account_email text;
begin
 if actor is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 if p_terms_version is distinct from 'global-intake-2026-12-12' then
  return public._affiliate_submit_jp_intake(p_partner_type,p_country_code,p_language,p_contact_name,
   p_contact_email,p_business_name,p_channels,p_terms_version);
 end if;
 if not exists(select from public.affiliate_program_settings where id and program_public and applications_open)
 then raise exception 'AFFILIATE_APPLICATIONS_CLOSED'; end if;
 select u.email into account_email from auth.users u join public.members m on m.auth_id=u.id
 where u.id=actor and u.email_confirmed_at is not null and m.status in ('approved','pending');
 if account_email is null then raise exception 'VERIFIED_MEMBER_REQUIRED' using errcode='42501'; end if;
 if p_country_code is null or p_country_code <> all(string_to_array('KR JP CN TW HK PH US GB CA AU SG AD AE AF AG AI AL AM AO AQ AR AS AT AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CC CD CF CG CH CI CK CL CM CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO KE KG KH KI KM KN KP KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TZ UA UG UM UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW',' '))
  or p_partner_type is null or p_partner_type not in ('business','individual','creator')
  or (p_partner_type='business' and length(trim(coalesce(p_business_name,''))) not between 1 and 160)
  or jsonb_typeof(p_channels) is distinct from 'array' or jsonb_array_length(p_channels)<>1
 then raise exception 'INVALID_AFFILIATE_APPLICATION'; end if;
 channel:=p_channels->0;
 if p_partner_type='individual' then
  -- A member can invite contacts without a publishing site or any recipient data.
  if channel is distinct from '{"type":"member"}'::jsonb then raise exception 'INVALID_AFFILIATE_CHANNEL'; end if;
 else
  if coalesce(channel->>'type','') not in ('website','social','video','newsletter','other')
   or length(coalesce(channel->>'url',''))>2048 or coalesce(channel->>'url','')!~'^https://[a-zA-Z0-9.-]+(/[^[:space:]?#]*)?$'
  then raise exception 'INVALID_AFFILIATE_CHANNEL'; end if;
  channel:=jsonb_build_object('type',channel->>'type','url',channel->>'url');
 end if;
 perform pg_advisory_xact_lock(hashtextextended('affiliate-application:'||actor::text,0));
 if exists(select from public.affiliate_applications where auth_user_id=actor and status in ('submitted','under_review','approved','suspended'))
  or exists(select from public.affiliate_accounts where auth_user_id=actor)
 then raise exception 'APPLICATION_ALREADY_ACTIVE' using errcode='23505'; end if;
 insert into public.affiliate_applications(auth_user_id,partner_type,country_code,preferred_language,
  contact_name,contact_email,business_name,channels,terms_version)
 values(actor,p_partner_type,p_country_code,p_language,btrim(p_contact_name),lower(account_email),
  case when p_partner_type='business' then btrim(p_business_name) end,jsonb_build_array(channel),p_terms_version)
 returning id into result;
 insert into public.affiliate_terms_acceptances(auth_user_id,terms_version,source)
 values(actor,p_terms_version,'application') on conflict do nothing;
 return result;
end $$;
revoke all on function public.submit_affiliate_application(text,text,text,text,text,text,jsonb,text) from public,anon;
grant execute on function public.submit_affiliate_application(text,text,text,text,text,text,jsonb,text) to authenticated;

-- Both versions share the same withdrawal and expiry protections.
do $$declare s text; f text;begin
 foreach f in array array['public.withdraw_affiliate_intake(uuid)','public.purge_affiliate_intake()'] loop
  s:=pg_get_functiondef(f::regprocedure);
  if position('a.terms_version=''application-2026-12-12''' in s)=0 then raise exception 'INTAKE_DRIFT';end if;
  s:=replace(s,'a.terms_version=''application-2026-12-12''','a.terms_version in (''application-2026-12-12'',''global-intake-2026-12-12'')');
  if f like '%withdraw%' then
   s:=replace(s,'declare actor uuid:=auth.uid();','declare actor uuid:=auth.uid(); notice text;');
   s:=replace(s,'ac.application_id=a.id);','ac.application_id=a.id) returning a.terms_version into notice;');
   s:=replace(s,'''version'',''application-2026-12-12''','''version'',notice');
   if position('into notice' in s)=0 then raise exception 'WITHDRAW_DRIFT';end if;
  end if;
  execute s;
 end loop;
end $$;
-- New non-JP applicants must never generate payables while international
-- payments are disabled, including via a generic product link.
do $$declare s text;begin
 s:=pg_get_functiondef('public.affiliate_partner_policy_ready(uuid,boolean)'::regprocedure);
 if position('not p_payout or app.country_code' in s)=0 or position('case when p_payout then' in s)=0 or position('not p_payout or country.decision' in s)=0 then raise exception 'COUNTRY_GUARD_DRIFT';end if;
 -- A global applicant must be payout-eligible before acquiring a customer.
 s:=replace(s,'not p_payout or','(not p_payout and app.terms_version<>''global-intake-2026-12-12'') or');
 execute replace(s,'case when p_payout then','case when p_payout or app.terms_version=''global-intake-2026-12-12'' then');
end $$;
-- A new auth INSERT reserves a short-lived slot for a possible OAuth callback.
-- Unbound slots have no candidate, contract or attribution. Never expire a
-- receipt already bound at registration or change existing touches and terms.
create function public.purge_affiliate_unbound_signups()
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare removed integer;
begin
 with expired as (
  select c.auth_user_id from public.affiliate_signup_claims c
  where c.intent_hash is null and c.registered_at<now()-interval '30 days'
   and not exists(select from public.members m join public.affiliate_member_referrals r on r.member_id=m.id where m.auth_id=c.auth_user_id)
  order by c.registered_at limit 500 for update of c skip locked
 )
 delete from public.affiliate_signup_claims c using expired e
 where c.auth_user_id=e.auth_user_id and c.intent_hash is null;
 get diagnostics removed=row_count;
 if removed>0 then
  insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason,new_value)
  values('00000000-0000-0000-0000-000000000000','unbound_signup_retention','program_settings','true',
   '30-day unbound registration slots only',jsonb_build_object('removed',removed));
 end if;
 return removed;
end $$;
revoke all on function public.purge_affiliate_unbound_signups() from public,anon,authenticated;
grant execute on function public.purge_affiliate_unbound_signups() to service_role;
do $$begin
 if to_regnamespace('cron') is not null then
  perform cron.schedule('welmes-affiliate-unbound-retention','40 17 * * *','select public.purge_affiliate_unbound_signups();');
 end if;
end $$;
commit;
