-- Application country identifiers only; no change to approval, permitted destinations,
-- certificate validation, business-number rules, consents, or mail side effects.
-- Replaces the sole previous save_member_application definition from 20261006.
begin;

create or replace function public.save_member_application(p_fields jsonb, p_submit boolean default false, p_consents jsonb default null)
returns public.members language plpgsql security definer set search_path=public,storage,auth as $$
declare m public.members; country text; number text; cert text; verified boolean;
begin
 if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
 select * into m from public.members where auth_id=auth.uid() for update;
 if not found or m.is_admin or m.status <> 'pending' then raise exception 'APPLICATION_NOT_EDITABLE'; end if;
 if m.application_state='submitted' then raise exception 'APPLICATION_ALREADY_SUBMITTED'; end if;
 country:=upper(coalesce(p_fields->>'businessCountry','OTHER'));
 if country not in ('KR','JP','CN','TW','HK','PH','US','GB','CA','AU','SG','AD','AE','AF','AG','AI','AL','AM','AO','AQ','AR','AS','AT','AW','AX','AZ','BA','BB','BD','BE','BF','BG','BH','BI','BJ','BL','BM','BN','BO','BQ','BR','BS','BT','BV','BW','BY','BZ','CC','CD','CF','CG','CH','CI','CK','CL','CM','CO','CR','CU','CV','CW','CX','CY','CZ','DE','DJ','DK','DM','DO','DZ','EC','EE','EG','EH','ER','ES','ET','FI','FJ','FK','FM','FO','FR','GA','GD','GE','GF','GG','GH','GI','GL','GM','GN','GP','GQ','GR','GS','GT','GU','GW','GY','HM','HN','HR','HT','HU','ID','IE','IL','IM','IN','IO','IQ','IR','IS','IT','JE','JM','JO','KE','KG','KH','KI','KM','KN','KP','KW','KY','KZ','LA','LB','LC','LI','LK','LR','LS','LT','LU','LV','LY','MA','MC','MD','ME','MF','MG','MH','MK','ML','MM','MN','MO','MP','MQ','MR','MS','MT','MU','MV','MW','MX','MY','MZ','NA','NC','NE','NF','NG','NI','NL','NO','NP','NR','NU','NZ','OM','PA','PE','PF','PG','PK','PL','PM','PN','PR','PS','PT','PW','PY','QA','RE','RO','RS','RU','RW','SA','SB','SC','SD','SE','SH','SI','SJ','SK','SL','SM','SN','SO','SR','SS','ST','SV','SX','SY','SZ','TC','TD','TF','TG','TH','TJ','TK','TL','TM','TN','TO','TR','TT','TV','TZ','UA','UG','UM','UY','UZ','VA','VC','VE','VG','VI','VN','VU','WF','WS','YE','YT','ZA','ZM','ZW','OTHER') then raise exception 'INVALID_COUNTRY'; end if;
 number:=upper(regexp_replace(coalesce(p_fields->>'businessNumber',''),'[[:space:]-]','','g'));
 cert:=coalesce(nullif(p_fields->>'certificatePath',''),m.certificate_url);
 if cert is not null and not exists(select 1 from storage.objects where bucket_id='business-certificates' and name=cert and split_part(name,'/',1)=auth.uid()::text) then raise exception 'CERTIFICATE_NOT_FOUND'; end if;
 if p_submit then
  select email_confirmed_at is not null into verified from auth.users where id=auth.uid();
  if not coalesce(verified,false) then raise exception 'EMAIL_NOT_VERIFIED'; end if;
  if cert is null then raise exception 'CERTIFICATE_REQUIRED'; end if;
  if length(trim(coalesce(p_fields->>'companyName',''))) not between 1 and 200 or length(trim(coalesce(p_fields->>'representative',''))) not between 1 and 200 then raise exception 'BUSINESS_DETAILS_REQUIRED'; end if;
  if (country='KR' and number !~ '^\d{10}$') or (country='JP' and number !~ '^\d{13}$') or (country='CN' and number !~ '^[0-9A-Z]{18}$') or (country='TW' and number !~ '^\d{8}$') or (country='US' and number !~ '^\d{9}$') or length(number) not between 3 and 40 or (country not in ('KR','JP','CN','TW','US') and number !~ '^[[:alnum:]][[:alnum:]./]{2,39}$') then raise exception 'INVALID_BUSINESS_NUMBER'; end if;
  if coalesce(p_fields->>'phone','') !~ '^\+?[0-9 ()-]+$' or length(regexp_replace(p_fields->>'phone','\D','','g')) not between 7 and 15 then raise exception 'INVALID_PHONE'; end if;
  if not coalesce((p_consents->>'terms')::boolean,false) or not coalesce((p_consents->>'privacy')::boolean,false) or p_consents->>'version' is distinct from '2026-10-01' then raise exception 'CONSENT_REQUIRED'; end if;
 end if;
 update public.members set company_name=trim(coalesce(p_fields->>'companyName','')), business_number=trim(coalesce(p_fields->>'businessNumber','')), representative=trim(coalesce(p_fields->>'representative','')), phone=trim(coalesce(p_fields->>'phone','')), address=trim(coalesce(p_fields->>'address','')), business_country=country, certificate_url=cert,
 application_state=case when p_submit then 'submitted' else m.application_state end, review_reason=case when p_submit then null else m.review_reason end, submitted_at=case when p_submit then now() else m.submitted_at end, application_revision=m.application_revision+case when p_submit then 1 else 0 end where id=m.id returning * into m;
 if p_submit then
  insert into public.member_consents(member_id,application_revision,terms_version,privacy_version,terms_accepted,privacy_accepted,marketing_accepted) values(m.id,m.application_revision,p_consents->>'version',p_consents->>'version',true,true,coalesce((p_consents->>'marketing')::boolean,false));
 end if;
 return m;
end $$;

commit;
