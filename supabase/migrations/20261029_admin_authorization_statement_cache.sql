-- This helper only reads membership and request identity. A statement snapshot
-- is sufficient, allowing PostgreSQL to evaluate admin-only view gates once
-- instead of reading members once for every product. Keep its body, owner,
-- SECURITY DEFINER search path and grants unchanged.
begin;
alter function public.is_admin() stable;
commit;
