-- Allow administrators to decide pending applications without changing submission or consent records.
begin;

create or replace function public.member_application_events() returns trigger language plpgsql security definer set search_path=public as $$
declare event_name text; body jsonb;
begin
 if old.status='suspended' or new.status='suspended' then return new;end if;
 if new.status is distinct from old.status and new.status in ('approved','rejected') then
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

commit;
