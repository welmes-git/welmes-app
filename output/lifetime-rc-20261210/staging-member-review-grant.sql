begin;
do $$begin if (select max(version) from supabase_migrations.schema_migrations)<>'20270118' then raise exception 'UNEXPECTED_STAGING_HEAD';end if;end$$;

-- The existing administrator approval/rejection UI updates only members.status.
-- Hosted deployments lacked that column grant. The own-row/admin RLS policy
-- and guard_member_application still deny a customer's state escalation; the
-- suspension guard still requires its dedicated audited RPC.
grant update(status) on public.members to authenticated;

insert into supabase_migrations.schema_migrations(version,name,statements) values('20270119','member_review_status_grant',array[$migration$begin;
-- The existing administrator approval/rejection UI updates only members.status.
-- Hosted deployments lacked that column grant. The own-row/admin RLS policy
-- and guard_member_application still deny a customer's state escalation; the
-- suspension guard still requires its dedicated audited RPC.
grant update(status) on public.members to authenticated;
commit;
$migration$]);
commit;
select has_column_privilege('authenticated','public.members','status','UPDATE') as status_grant;