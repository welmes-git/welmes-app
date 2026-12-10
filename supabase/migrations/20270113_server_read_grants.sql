-- Existing server handlers require these projections. A BYPASSRLS role still
-- needs SQL column privileges; do not grant broad table/financial writes.
begin;
grant select(id,auth_id,company_name,is_admin) on public.members to service_role;
grant select(currency,rate_jpy,source,fetched_at) on public.fx_rates to service_role;
-- The authenticated admin UI lists changes and acknowledges only that field.
-- Existing admin-only SELECT/UPDATE RLS policies remain authoritative.
revoke all on public.sd_product_changes from public,anon,authenticated;
grant select on public.sd_product_changes to authenticated;
grant update(acknowledged) on public.sd_product_changes to authenticated;
commit;
