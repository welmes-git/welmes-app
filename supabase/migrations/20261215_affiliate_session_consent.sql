begin;

create or replace function public.affiliate_session_is_revoked(p_session_token_hash text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if p_session_token_hash is null or p_session_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'INVALID_AFFILIATE_SESSION' using errcode = '22023';
  end if;
  return exists (
    select 1
    from public.affiliate_session_revocations r
    where r.session_token_hash = decode(p_session_token_hash, 'hex')
      and r.expires_at > now()
  );
end;
$$;

revoke all on function public.affiliate_session_is_revoked(text) from public, anon, authenticated;
grant execute on function public.affiliate_session_is_revoked(text) to service_role;

commit;
