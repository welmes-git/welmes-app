-- Permit administrators to request information from incomplete applications.
-- Updating the application and queuing mail commit together; row locks prevent double clicks.
begin;
create or replace function public.request_member_changes(p_member_id uuid, p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare m public.members;
begin
  if not public.is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
  if coalesce(length(trim(p_reason)),0) not between 1 and 2000 then raise exception 'REASON_REQUIRED'; end if;
  select * into m from public.members where id=p_member_id for update;
  if not found or m.is_admin or m.status <> 'pending' or m.application_state not in ('draft','submitted','changes_requested') then
    raise exception 'APPLICATION_NOT_REVIEWABLE';
  end if;
  if exists(select 1 from public.member_mail_outbox where member_id=m.id and event='changes_requested' and audience='member' and (status in ('pending','processing') or created_at > now()-interval '5 minutes')) then
    raise exception 'REQUEST_RECENTLY_QUEUED';
  end if;
  update public.members set application_state='changes_requested',review_reason=trim(p_reason) where id=m.id;
  -- The existing event trigger queues mail on the first transition. Repeated requests
  -- need an explicit queue entry because the state remains changes_requested.
  if m.application_state='changes_requested' then
    insert into public.member_mail_outbox(member_id,event,audience,payload)
    values(m.id,'changes_requested','member',jsonb_build_object('email',m.email,'companyName',m.company_name,'reason',trim(p_reason)));
  end if;
end $$;
revoke all on function public.request_member_changes(uuid,text) from public,anon;
grant execute on function public.request_member_changes(uuid,text) to authenticated;
commit;
