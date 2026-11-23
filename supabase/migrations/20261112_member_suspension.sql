-- Local implementation only. Compare the actual deployment schema before applying.
-- Suspension blocks new approval-dependent commerce through the existing status gates.
-- It does not revoke Supabase Auth JWTs, cancel orders, refund payments or change
-- access to a member's historical orders/support records.
begin;
alter table public.members drop constraint if exists members_status_check;
alter table public.members add constraint members_status_check check(status in('pending','approved','rejected','suspended'));
alter table public.members
 add column access_revision bigint not null default 0 check(access_revision>=0),
 add column suspended_previous_status text,
 add column suspended_at timestamptz,
 add column suspension_reason text;
alter table public.members add constraint members_suspension_state_check check(
 (status='suspended' and not is_admin and suspended_previous_status is not null and suspension_reason is not null and suspended_previous_status in('pending','approved','rejected') and suspended_at is not null and length(trim(suspension_reason)) between 10 and 2000)
 or (status<>'suspended' and suspended_previous_status is null and suspended_at is null and suspension_reason is null)
);

create table public.member_access_events (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references public.members(id) on delete cascade,
 actor_id uuid not null,
 request_key uuid not null,
 action text not null check(action in('suspend','restore')),
 previous_status text not null,
 next_status text not null,
 previous_revision bigint not null,
 next_revision bigint not null,
 reason text not null check(length(trim(reason)) between 10 and 2000),
 created_at timestamptz not null default now(),
 unique(member_id,request_key),
 check(next_revision=previous_revision+1)
);
alter table public.member_access_events enable row level security;
revoke all on public.member_access_events from public,anon,authenticated;
grant select on public.member_access_events to authenticated;
create policy member_access_events_admin_read on public.member_access_events for select to authenticated using(public.is_admin());
create index member_access_events_member_created on public.member_access_events(member_id,created_at desc);

-- A regular REST PATCH (including an administrator PATCH) cannot alter the
-- suspension state/revision. Only the checked SECURITY DEFINER transition below
-- may do so. No caller-controlled custom GUC acts as an authorization bypass.
create or replace function public.guard_member_access_state() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
 if tg_op='INSERT' then
  if new.status='suspended' or new.access_revision<>0 or new.suspended_previous_status is not null or new.suspended_at is not null or new.suspension_reason is not null then
   raise exception 'MEMBER_ACCESS_RPC_REQUIRED' using errcode='42501';
  end if;
 else
  if ((old.status='suspended' or new.status='suspended') and old.status is distinct from new.status)
    or row(new.access_revision,new.suspended_previous_status,new.suspended_at,new.suspension_reason) is distinct from row(old.access_revision,old.suspended_previous_status,old.suspended_at,old.suspension_reason) then
   if current_user not in('postgres','supabase_admin') then
    raise exception 'MEMBER_ACCESS_RPC_REQUIRED' using errcode='42501';
   end if;
  end if;
  if old.status='suspended' and not public.is_admin() and current_user not in('postgres','supabase_admin')
    and row(new.company_name,new.business_number,new.representative,new.phone,new.address,new.certificate_url,new.business_country)
       is distinct from row(old.company_name,old.business_number,old.representative,old.phone,old.address,old.certificate_url,old.business_country) then
   raise exception 'MEMBER_ACCESS_SUSPENDED' using errcode='42501';
  end if;
 end if;
 return new;
end$$;
revoke all on function public.guard_member_access_state() from public,anon,authenticated;
create trigger member_access_state_guard before insert or update on public.members for each row execute function public.guard_member_access_state();

create or replace function public.admin_set_member_access(
 p_member_id uuid,p_action text,p_expected_status text,p_expected_revision bigint,p_reason text,p_request_key uuid
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor public.members%rowtype; target public.members%rowtype; saved public.member_access_events%rowtype; next_status text;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 select * into actor from public.members where auth_id=auth.uid() and is_admin;
 if actor.id is null then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_action is null or p_action not in('suspend','restore') or p_member_id is null or p_request_key is null or p_expected_revision is null or p_expected_revision<0 then
  raise exception 'MEMBER_ACCESS_INVALID_REQUEST';end if;
 if p_reason is null or length(trim(p_reason)) not between 10 and 2000 then raise exception 'MEMBER_ACCESS_REASON_REQUIRED';end if;
 select * into target from public.members where id=p_member_id for update;
 if target.id is null then raise exception 'MEMBER_ACCESS_NOT_FOUND';end if;
 if target.id=actor.id or target.is_admin then raise exception 'MEMBER_ACCESS_ADMIN_PROTECTED' using errcode='42501';end if;
 select * into saved from public.member_access_events where member_id=target.id and request_key=p_request_key;
 if saved.id is not null then
  if saved.actor_id<>actor.id or saved.action<>p_action or saved.previous_status is distinct from p_expected_status
    or saved.previous_revision<>p_expected_revision or saved.reason<>trim(p_reason) then raise exception 'MEMBER_ACCESS_IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('member_id',target.id,'status',target.status,'access_revision',target.access_revision,'event_id',saved.id,'reused',true);
 end if;
 if target.status is distinct from p_expected_status or target.access_revision<>p_expected_revision then raise exception 'MEMBER_ACCESS_STATE_CONFLICT';end if;
 if p_action='suspend' then
  if target.status not in('pending','approved','rejected') then raise exception 'MEMBER_ACCESS_STATE_CONFLICT';end if;
  next_status:='suspended';
  update public.members set status=next_status,suspended_previous_status=target.status,suspended_at=now(),suspension_reason=trim(p_reason),access_revision=target.access_revision+1 where id=target.id;
 else
  if target.status<>'suspended' or target.suspended_previous_status not in('pending','approved','rejected') then raise exception 'MEMBER_ACCESS_STATE_CONFLICT';end if;
  next_status:=target.suspended_previous_status;
  update public.members set status=next_status,suspended_previous_status=null,suspended_at=null,suspension_reason=null,access_revision=target.access_revision+1 where id=target.id;
 end if;
 insert into public.member_access_events(member_id,actor_id,request_key,action,previous_status,next_status,previous_revision,next_revision,reason)
 values(target.id,actor.id,p_request_key,p_action,target.status,next_status,target.access_revision,target.access_revision+1,trim(p_reason)) returning * into saved;
 return jsonb_build_object('member_id',target.id,'status',next_status,'access_revision',target.access_revision+1,'event_id',saved.id,'reused',false);
end$$;
revoke all on function public.admin_set_member_access(uuid,text,text,bigint,text,uuid) from public,anon;
grant execute on function public.admin_set_member_access(uuid,text,text,bigint,text,uuid) to authenticated;

-- Reinstating an existing review result is not another business approval/rejection.
-- Keep the established review/submission delivery implementation intact below.
create or replace function public.member_application_events() returns trigger language plpgsql security definer set search_path=public as $$
declare event_name text; body jsonb;
begin
 if old.status='suspended' or new.status='suspended' then return new;end if;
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
-- Preserve existing paging/search and order branch; add the explicit suspension filter.
create or replace function public.admin_console_page(p_kind text,p_offset integer default 0,p_limit integer default 25,p_filter text default 'all',p_search text default '') returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
 if length(coalesce(p_search,''))>200 then raise exception 'QUERY_TOO_LONG'; end if;
 if p_kind='members' then
  if p_filter not in ('all','pending','approved','rejected','suspended','submitted','draft','changes_requested') then raise exception 'INVALID_FILTER'; end if;
  with filtered as (select m.* from public.members m where not m.is_admin and
   (p_filter='all' or (p_filter in ('pending','approved','rejected','suspended') and m.status=p_filter) or (m.status='pending' and coalesce(m.application_state,'draft')=p_filter)) and
   (trim(p_search)='' or position(lower(trim(p_search)) in lower(coalesce(m.company_name,'')||' '||coalesce(m.email,'')||' '||coalesce(m.business_number,'')||' '||coalesce(m.representative,'')||' '||coalesce(m.business_country,'')||' '||m.id::text))>0)),
   page as (select * from filtered order by created_at desc,id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0))
  select jsonb_build_object('total',(select count(*) from filtered),'items',coalesce((select jsonb_agg(to_jsonb(page)) from page),'[]')) into result;
 elsif p_kind='orders' then
  if p_filter not in ('all','pending','processing','shipped','completed','cancelled','paid','unpaid','failed','refunded','shipping','wire','overdue_wire') then raise exception 'INVALID_FILTER'; end if;
  with filtered as (select o.* from public.orders o where
   case when p_filter='all' then true when p_filter='shipping' then o.payment_status='paid' and o.status in ('pending','processing')
   when p_filter='wire' then o.payment_method='bank_transfer' and o.payment_status='unpaid' and o.status<>'cancelled'
   when p_filter='overdue_wire' then o.payment_method='bank_transfer' and o.payment_status='unpaid' and o.status<>'cancelled' and o.payment_due_at<now()
   when p_filter in ('paid','unpaid','failed','refunded') then o.payment_status=p_filter else o.status=p_filter end and
   (trim(p_search)='' or position(lower(trim(p_search)) in lower(o.id||' '||coalesce(o.member_name,'')||' '||coalesce(o.po_number,'')||' '||coalesce(o.tracking_number,'')))>0)),
   page as (select * from filtered order by created_at desc,id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0))
  select jsonb_build_object('total',(select count(*) from filtered),'items',coalesce((select jsonb_agg(to_jsonb(page)||jsonb_build_object('order_items',coalesce((select jsonb_agg(to_jsonb(oi)) from public.order_items oi where oi.order_id=page.id),'[]'))) from page),'[]')) into result;
 else raise exception 'INVALID_KIND'; end if;
 return result;
end $$;

comment on function public.admin_set_member_access(uuid,text,text,bigint,text,uuid) is 'Explicit administrator suspension/reinstatement with reason, previous-state CAS and idempotent audit; no Auth JWT revocation or customer notification.';
commit;
