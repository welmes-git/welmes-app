-- Mail-only deployment: keep existing application and approval flows intact.
begin;
alter table public.member_mail_outbox add column if not exists provider_message_id text,
 add column if not exists first_attempt_at timestamptz,
 add column if not exists rendered_message jsonb;

create or replace function public.member_email_language(p_member_id uuid)
returns text language sql stable security definer set search_path=public,auth as $$
 select case m.business_country
  when 'KR' then 'ko' when 'JP' then 'ja' when 'CN' then 'zh'
  when 'TW' then 'zh-TW' when 'HK' then 'zh-TW'
  else case
   when lower(replace(coalesce(u.raw_user_meta_data->>'language',''),'_','-')) ~ '^zh-(tw|hk|hant)' then 'zh-TW'
   when split_part(lower(replace(coalesce(u.raw_user_meta_data->>'language',''),'_','-')),'-',1) in ('en','ja','zh','ko','es','fr','de','vi','th','id','fil','ru')
    then split_part(lower(replace(u.raw_user_meta_data->>'language','_','-')),'-',1)
   else 'en' end end
 from public.members m left join auth.users u on u.id=m.auth_id where m.id=p_member_id;
$$;
revoke all on function public.member_email_language(uuid) from public,anon,authenticated;
grant execute on function public.member_email_language(uuid) to service_role;

create or replace function public.admin_member_mail_language(p_member_id uuid)
returns text language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 return coalesce(public.member_email_language(p_member_id),'en');
end $$;
revoke all on function public.admin_member_mail_language(uuid) from public,anon;
grant execute on function public.admin_member_mail_language(uuid) to authenticated;

create or replace function public.member_application_events() returns trigger language plpgsql security definer set search_path=public as $$
declare event_name text; body jsonb;
begin
 if new.status is distinct from old.status and new.status in ('approved','rejected') then
  if new.status='approved' and old.application_state <> 'submitted' then raise exception 'APPLICATION_NOT_SUBMITTED'; end if;
  event_name:=new.status;
 elsif new.application_state is distinct from old.application_state and new.application_state in ('submitted','changes_requested') then event_name:=new.application_state;
 else return new; end if;
 -- Approval and queue insert share the transaction. A failed insert rolls back approval.
 body:=jsonb_build_object('email',new.email,'companyName',new.company_name,'reason',new.review_reason,
  'language',coalesce(public.member_email_language(new.id),'en'),'applicationRevision',new.application_revision);
 insert into public.member_mail_outbox(member_id,event,audience,payload) values(new.id,event_name,'member',body);
 if event_name='submitted' then insert into public.member_mail_outbox(member_id,event,audience,payload) values(new.id,event_name,'admin',body||'{"language":"en"}'::jsonb); end if;
 return new;
end $$;

-- Only untouched queued mails may be enriched. A retry must retain the same content
-- for the provider's idempotency key. Never resend historical approvals.
update public.member_mail_outbox o set payload=o.payload||jsonb_build_object('language',coalesce(public.member_email_language(o.member_id),'en'))
 where o.status='pending' and o.attempts=0 and o.audience='member' and not(o.payload ? 'language');

create or replace function public.claim_member_mail(p_limit integer default 10) returns setof public.member_mail_outbox language plpgsql security definer set search_path=public as $$
begin
 update public.member_mail_outbox set status='failed',locked_at=null,last_error='MAIL_DELIVERY_REQUIRES_RECONCILIATION',attempts=greatest(attempts,8)
 where (status='processing' and locked_at<now()-interval '5 minutes' and attempts>=8)
    or (status in ('pending','failed') and first_attempt_at<now()-interval '23 hours')
    or (status='processing' and locked_at<now()-interval '5 minutes' and first_attempt_at<now()-interval '23 hours');
 return query update public.member_mail_outbox set status='processing',locked_at=now(),first_attempt_at=coalesce(first_attempt_at,now()),attempts=attempts+1 where id in
 (select id from public.member_mail_outbox where attempts<8 and (first_attempt_at is null or first_attempt_at>now()-interval '23 hours') and
 ((status in ('pending','failed') and available_at<=now()) or (status='processing' and locked_at<now()-interval '5 minutes'))
 order by created_at,id for update skip locked limit least(greatest(p_limit,1),20)) returning *;
end $$;
revoke all on function public.claim_member_mail(integer) from public,anon,authenticated;
grant execute on function public.claim_member_mail(integer) to service_role;
create or replace function public.retry_member_mail(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare mail public.member_mail_outbox;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 select * into mail from public.member_mail_outbox where id=p_id for update;
 if not found or mail.status<>'failed' then raise exception 'MAIL_NOT_RETRYABLE'; end if;
 if mail.provider_message_id is not null or mail.first_attempt_at<now()-interval '23 hours' then raise exception 'MAIL_DELIVERY_REQUIRES_RECONCILIATION'; end if;
 update public.member_mail_outbox set status='pending',attempts=0,available_at=now(),last_error=null,locked_at=null where id=p_id;
end $$;
revoke all on function public.retry_member_mail(uuid) from public,anon;
grant execute on function public.retry_member_mail(uuid) to authenticated;
commit;
