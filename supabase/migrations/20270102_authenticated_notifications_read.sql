-- Hosted staging has RLS policies but no SELECT grant, causing every signed-in
-- page to log 403. Keep the existing recipient/admin row policies intact.
begin;
grant select on public.notifications to authenticated;
commit;
