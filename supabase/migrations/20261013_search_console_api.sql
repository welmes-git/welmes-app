begin;
create table if not exists public.search_console_api_reports (
 days integer primary key check(days in (7,30,90)),
 snapshot jsonb,
 last_attempt timestamptz,
 last_success timestamptz,
 last_error text,
 locked_until timestamptz
);
alter table public.search_console_api_reports enable row level security;
revoke all on public.search_console_api_reports from public,anon,authenticated;
grant all on public.search_console_api_reports to service_role;
create or replace function public.claim_search_console_sync(p_days integer) returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
declare claimed integer;
begin
 if p_days not in (7,30,90) or p_days is null then raise exception 'INVALID_SEARCH_PERIOD'; end if;
 insert into public.search_console_api_reports(days,last_attempt,locked_until)
 values(p_days,now(),now()+interval '5 minutes')
 on conflict(days) do update set last_attempt=excluded.last_attempt,locked_until=excluded.locked_until
 where (search_console_api_reports.locked_until is null or search_console_api_reports.locked_until<now())
 and (search_console_api_reports.last_attempt is null or search_console_api_reports.last_attempt<now()-interval '10 minutes');
 get diagnostics claimed=row_count;
 return claimed>0;
end $$;
revoke all on function public.claim_search_console_sync(integer) from public,anon,authenticated;
grant execute on function public.claim_search_console_sync(integer) to service_role;
commit;
