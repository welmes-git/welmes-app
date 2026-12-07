-- The application resolves an authenticated user's public member profile after
-- Supabase Auth succeeds. RLS limits these reads to the caller's row or admins.
GRANT SELECT ON public.members TO authenticated;
