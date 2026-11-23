-- Account creation is independent from business review. Existing members keep their approval status.
begin;
alter table public.members
  add column if not exists application_state text not null default 'draft' check (application_state in ('draft','submitted','changes_requested')),
  add column if not exists business_country text not null default 'OTHER',
  add column if not exists review_reason text,
  add column if not exists submitted_at timestamptz,
  add column if not exists application_revision integer not null default 0;
update public.members set application_state='submitted' where status in ('approved','rejected') or nullif(trim(certificate_url),'') is not null;

create table public.member_consents (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  application_revision integer not null,
  terms_version text not null,
  privacy_version text not null,
  terms_accepted boolean not null check (terms_accepted),
  privacy_accepted boolean not null check (privacy_accepted),
  marketing_accepted boolean not null,
  accepted_at timestamptz not null default now(),
  unique(member_id,application_revision)
);
alter table public.member_consents enable row level security;
create policy member_consents_read on public.member_consents for select to authenticated
  using (public.is_admin() or member_id in (select id from public.members where auth_id=auth.uid()));

create table public.member_mail_outbox (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  event text not null check(event in ('submitted','approved','rejected','changes_requested')),
  audience text not null check(audience in ('member','admin')),
  payload jsonb not null,
  status text not null default 'pending' check(status in ('pending','processing','sent','failed')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.member_mail_outbox enable row level security;
create policy member_mail_outbox_admin_read on public.member_mail_outbox for select to authenticated using(public.is_admin());
create index member_mail_outbox_due on public.member_mail_outbox(status,available_at);

-- Prevent buyers from approving themselves or bypassing application validation through table updates.
create or replace function public.guard_member_application() returns trigger language plpgsql set search_path=public as $$
begin
 if current_user in ('postgres','supabase_admin') or coalesce(auth.role(),'')='service_role' or public.is_admin() then return new; end if;
 if tg_op='INSERT' then
   if new.is_admin or new.status <> 'pending' or new.application_state <> 'draft' then raise exception 'FORBIDDEN_MEMBER_STATE'; end if;
 else
   if old.status='pending' and old.application_state='submitted' and row(new.company_name,new.business_number,new.representative,new.phone,new.address,new.certificate_url,new.business_country) is distinct from row(old.company_name,old.business_number,old.representative,old.phone,old.address,old.certificate_url,old.business_country) then raise exception 'APPLICATION_ALREADY_SUBMITTED'; end if;
   if new.is_admin is distinct from old.is_admin or new.status is distinct from old.status or new.auth_id is distinct from old.auth_id or new.email is distinct from old.email
     or new.application_state is distinct from old.application_state or new.review_reason is distinct from old.review_reason
     or new.application_revision is distinct from old.application_revision or new.submitted_at is distinct from old.submitted_at then raise exception 'FORBIDDEN_MEMBER_STATE'; end if;
 end if;
 return new;
end $$;
create trigger guard_member_application before insert or update on public.members for each row execute function public.guard_member_application();

create or replace function public.save_member_application(p_fields jsonb, p_submit boolean default false, p_consents jsonb default null)
returns public.members language plpgsql security definer set search_path=public,storage,auth as $$
declare m public.members; country text; number text; cert text; verified boolean;
begin
 if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
 select * into m from public.members where auth_id=auth.uid() for update;
 if not found or m.is_admin or m.status <> 'pending' then raise exception 'APPLICATION_NOT_EDITABLE'; end if;
 if m.application_state='submitted' then raise exception 'APPLICATION_ALREADY_SUBMITTED'; end if;
 country:=upper(coalesce(p_fields->>'businessCountry','OTHER'));
 if country not in ('KR','JP','CN','TW','HK','US','GB','CA','AU','SG','OTHER') then raise exception 'INVALID_COUNTRY'; end if;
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
revoke all on function public.save_member_application(jsonb,boolean,jsonb) from public,anon;
grant execute on function public.save_member_application(jsonb,boolean,jsonb) to authenticated;

create or replace function public.request_member_changes(p_member_id uuid,p_reason text) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 if coalesce(length(trim(p_reason)),0) not between 1 and 2000 then raise exception 'REASON_REQUIRED'; end if;
 update public.members set application_state='changes_requested',review_reason=trim(p_reason) where id=p_member_id and status='pending' and application_state='submitted';
 if not found then raise exception 'APPLICATION_NOT_REVIEWABLE'; end if;
end $$;
revoke all on function public.request_member_changes(uuid,text) from public,anon;
grant execute on function public.request_member_changes(uuid,text) to authenticated;

create or replace function public.member_application_events() returns trigger language plpgsql security definer set search_path=public as $$
declare event_name text; body jsonb;
begin
 if new.status is distinct from old.status and new.status in ('approved','rejected') then
  if new.status='approved' and old.application_state <> 'submitted' then raise exception 'APPLICATION_NOT_SUBMITTED'; end if;
  event_name:=new.status;
 elsif new.application_state is distinct from old.application_state and new.application_state in ('submitted','changes_requested') then event_name:=new.application_state;
 else return new; end if;
 body:=jsonb_build_object('email',new.email,'companyName',new.company_name,'reason',new.review_reason);
 insert into public.member_mail_outbox(member_id,event,audience,payload) values(new.id,event_name,'member',body);
 if event_name='submitted' then insert into public.member_mail_outbox(member_id,event,audience,payload) values(new.id,event_name,'admin',body); end if;
 return new;
end $$;
create trigger member_application_events after update on public.members for each row execute function public.member_application_events();

create or replace function public.claim_member_mail(p_limit integer default 10) returns setof public.member_mail_outbox language plpgsql security definer set search_path=public as $$
begin
 update public.member_mail_outbox set status='failed',locked_at=null,last_error='Delivery lease expired after maximum attempts' where status='processing' and locked_at<now()-interval '5 minutes' and attempts>=8;
 return query update public.member_mail_outbox set status='processing',locked_at=now(),attempts=attempts+1 where id in
 (select id from public.member_mail_outbox where attempts<8 and ((status in ('pending','failed') and available_at<=now()) or (status='processing' and locked_at<now()-interval '5 minutes')) order by created_at for update skip locked limit least(greatest(p_limit,1),20)) returning *;
end $$;
revoke all on function public.claim_member_mail(integer) from public,anon,authenticated;
grant execute on function public.claim_member_mail(integer) to service_role;
create or replace function public.retry_member_mail(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 update public.member_mail_outbox set status='pending',attempts=0,available_at=now(),last_error=null,locked_at=null where id=p_id and status='failed';
 if not found then raise exception 'MAIL_NOT_RETRYABLE'; end if;
end $$;
revoke all on function public.retry_member_mail(uuid) from public,anon;
grant execute on function public.retry_member_mail(uuid) to authenticated;
-- Enforce the same file size/type constraints server-side as the registration form.
update storage.buckets set file_size_limit=5242880, allowed_mime_types=array['application/pdf','image/jpeg','image/png','image/webp'] where id='business-certificates';
commit;
