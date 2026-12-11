begin;
do $$
begin
 if not exists(select 1 from public.affiliate_operational_alerts where alert_key='external_watchdog_probe_checkpoint') then
  insert into public.affiliate_operational_alerts(alert_key,status,resolved_at,details)
  values('external_watchdog_probe_checkpoint','resolved',now(),jsonb_build_object('enabled_at',now(),'grace_until',now()+interval '1 hour'));
 end if;
end $$;
create or replace function public.invoke_affiliate_external_watchdog_check() returns bigint
language plpgsql security definer set search_path=public,pg_temp as $$
declare rid bigint;checkpoint uuid;begin
 perform pg_advisory_xact_lock(hashtextextended('affiliate-external-watchdog-check',0));
 select id into checkpoint from public.affiliate_operational_alerts where alert_key='external_watchdog_probe_checkpoint' order by opened_at desc limit 1 for update;
 if checkpoint is null then raise exception 'WATCHDOG_CHECKPOINT_REQUIRED';end if;
 select net.http_get(url:='https://api.github.com/repos/welmes-git/welmes-app/actions/workflows/affiliate-watchdog.yml/runs?branch=main&per_page=5',
  headers:=jsonb_build_object('accept','application/vnd.github+json','user-agent','WELMES-production-watchdog-sentinel'),timeout_milliseconds:=15000) into rid;
 update public.affiliate_operational_alerts set details=details||jsonb_build_object('request_id',rid,'requested_at',now()) where id=checkpoint;
 return rid;
end $$;
create or replace function public.evaluate_affiliate_external_watchdog_check() returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare c public.affiliate_operational_alerts%rowtype;r net._http_response%rowtype;latest jsonb;scheduled jsonb;healthy boolean:=false;a uuid;info jsonb;begin
 perform pg_advisory_xact_lock(hashtextextended('affiliate-external-watchdog-check',0));
 select * into c from public.affiliate_operational_alerts where alert_key='external_watchdog_probe_checkpoint' order by opened_at desc limit 1 for update;
 if c.id is null then raise exception 'WATCHDOG_CHECKPOINT_REQUIRED';end if;
 select * into r from net._http_response where id=(c.details->>'request_id')::bigint;
 if r.status_code=200 and coalesce(r.timed_out,false)=false and r.content is not null then
  select item into latest from jsonb_array_elements(r.content::jsonb->'workflow_runs') item order by (item->>'created_at')::timestamptz desc limit 1;
  select item into scheduled from jsonb_array_elements(r.content::jsonb->'workflow_runs') item where item->>'event'='schedule' order by (item->>'created_at')::timestamptz desc limit 1;
  healthy:=latest is not null and (latest->>'created_at')::timestamptz>now()-interval '45 minutes'
   and (latest->>'conclusion'='success' or (latest->>'status' in ('queued','in_progress') and (latest->>'created_at')::timestamptz>now()-interval '15 minutes'))
   and ((scheduled->>'created_at')::timestamptz>now()-interval '60 minutes' or now()<(c.details->>'grace_until')::timestamptz);
 end if;
 if latest is null and now()<(c.details->>'grace_until')::timestamptz and r.status_code=200 then healthy:=true;end if;
 info:=jsonb_build_object('observed_at',now(),'healthy',coalesce(healthy,false),'http_status',r.status_code,'latest_run_id',latest->>'id','latest_at',latest->>'created_at','latest_conclusion',latest->>'conclusion','scheduled_at',scheduled->>'created_at','scope','Independent Supabase observer of GitHub scheduler and workflow result');
 update public.affiliate_operational_alerts set details=details||jsonb_build_object('last_evaluation',info) where id=c.id;
 if not coalesce(healthy,false) then
  insert into public.affiliate_operational_alerts(alert_key,status,details) values('external_watchdog_schedule_stale','open',info)
  on conflict(alert_key) where status='open' do nothing returning id into a;
  if a is not null then insert into public.affiliate_alert_deliveries(alert_id,kind) values(a,'opened');end if;
 else
  update public.affiliate_operational_alerts set status='resolved',resolved_at=now(),details=info where alert_key='external_watchdog_schedule_stale' and status='open' returning id into a;
  if a is not null then insert into public.affiliate_alert_deliveries(alert_id,kind) values(a,'resolved') on conflict do nothing;end if;
 end if;
 return info;
end $$;
revoke all on function public.invoke_affiliate_external_watchdog_check(),public.evaluate_affiliate_external_watchdog_check() from public,anon,authenticated;
grant execute on function public.invoke_affiliate_external_watchdog_check(),public.evaluate_affiliate_external_watchdog_check() to service_role;
select cron.schedule('welmes-external-watchdog-request','1-59/10 * * * *',$job$select public.invoke_affiliate_external_watchdog_check()$job$);
select cron.schedule('welmes-external-watchdog-check','3-59/10 * * * *',$job$select public.evaluate_affiliate_external_watchdog_check()$job$);
select public.invoke_affiliate_external_watchdog_check();
commit;
