begin;
-- The existing administrator approval/rejection UI updates only members.status.
-- Hosted deployments lacked that column grant. The own-row/admin RLS policy
-- and guard_member_application still deny a customer's state escalation; the
-- suspension guard still requires its dedicated audited RPC.
grant update(status) on public.members to authenticated;
commit;
