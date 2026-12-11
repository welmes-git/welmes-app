begin;
create or replace function public.invoke_affiliate_alternate_watchdog_check() returns bigint
language plpgsql security definer set search_path=public,pg_temp as $$
declare token text;rid bigint;checkpoint uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('affiliate-alternate-watchdog-check',0));
 select decrypted_secret into strict token from vault.decrypted_secrets where name='welmes_cronjob_observer_api_key';
 select id into checkpoint from affiliate_operational_alerts where alert_key='alternate_watchdog_checkpoint' order by opened_at desc limit 1 for update;
 if checkpoint is null then
  insert into affiliate_operational_alerts(alert_key,status,resolved_at,details) values('alternate_watchdog_checkpoint','resolved',now(),'{}') returning id into checkpoint;
 end if;
 select net.http_get(url:='https://api.cron-job.org/jobs',headers:=jsonb_build_object('Authorization','Bearer '||token),timeout_milliseconds:=15000) into rid;
 update affiliate_operational_alerts set details=details||jsonb_build_object('request_id',rid,'requested_at',now()) where id=checkpoint;
 return rid;
end $$;
create or replace function public.evaluate_affiliate_alternate_watchdog_check() returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare c affiliate_operational_alerts%rowtype;r net._http_response%rowtype;healthy boolean:=false;n integer;info jsonb;a uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('affiliate-alternate-watchdog-check',0));
 select * into strict c from affiliate_operational_alerts where alert_key='alternate_watchdog_checkpoint' order by opened_at desc limit 1 for update;
 select * into r from net._http_response where id=(c.details->>'request_id')::bigint;
 if r.status_code=200 and not coalesce(r.timed_out,false) and r.content is not null then
  select count(*) into n from jsonb_array_elements(r.content::jsonb->'jobs') j
   where j->>'jobId' in ('9058306','9058325') and (j->>'enabled')::boolean
    and (j->>'lastStatus')::int=1 and to_timestamp((j->>'lastExecution')::double precision)>now()-interval '15 minutes';
  healthy:=n=2;
 end if;
 info:=jsonb_build_object('observed_at',now(),'healthy',healthy,'http_status',r.status_code,'required_jobs',2,'scope','Independent Supabase observer of cron-job.org production website and financial/Auth health schedules');
 update affiliate_operational_alerts set details=details||jsonb_build_object('last_evaluation',info) where id=c.id;
 if not healthy then
  insert into affiliate_operational_alerts(alert_key,status,details) values('alternate_watchdog_stale','open',info)
  on conflict(alert_key) where status='open' do nothing returning id into a;
  if a is not null then insert into affiliate_alert_deliveries(alert_id,kind) values(a,'opened');end if;
 else
  update affiliate_operational_alerts set status='resolved',resolved_at=now(),details=info where alert_key='alternate_watchdog_stale' and status='open' returning id into a;
  if a is not null then insert into affiliate_alert_deliveries(alert_id,kind) values(a,'resolved') on conflict do nothing;end if;
 end if;
 return info;
end $$;
revoke all on function public.invoke_affiliate_alternate_watchdog_check(),public.evaluate_affiliate_alternate_watchdog_check() from public,anon,authenticated;
grant execute on function public.invoke_affiliate_alternate_watchdog_check(),public.evaluate_affiliate_alternate_watchdog_check() to service_role;
select cron.schedule('welmes-alternate-watchdog-request','1-59/10 * * * *',$job$select public.invoke_affiliate_alternate_watchdog_check()$job$);
select cron.schedule('welmes-alternate-watchdog-check','3-59/10 * * * *',$job$select public.evaluate_affiliate_alternate_watchdog_check()$job$);
select public.invoke_affiliate_alternate_watchdog_check();
commit;
