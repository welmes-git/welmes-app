begin;
create table public.affiliate_worker_runs (
 id uuid primary key default gen_random_uuid(),source text not null check(source in ('vercel','supabase_cron','manual')),
 started_at timestamptz not null default now(),finished_at timestamptz,
 status text not null default 'running' check(status in ('running','succeeded','failed','abandoned')),
 claimed integer not null default 0,processed integer not null default 0,deferred integer not null default 0,
 error_code text,lease_until timestamptz not null default now()+interval '4 minutes'
);
create index affiliate_worker_latest on public.affiliate_worker_runs(started_at desc);
create table public.affiliate_operational_alerts (
 id uuid primary key default gen_random_uuid(),alert_key text not null,
 status text not null check(status in ('open','resolved')),opened_at timestamptz not null default now(),resolved_at timestamptz,
 details jsonb not null default '{}'
);
create unique index affiliate_alert_open on public.affiliate_operational_alerts(alert_key) where status='open';
create table public.affiliate_alert_deliveries (
 id uuid primary key default gen_random_uuid(),alert_id uuid not null references public.affiliate_operational_alerts(id),
 kind text not null check(kind in ('opened','resolved')),status text not null default 'pending' check(status in ('pending','processing','sent','failed')),
 attempts integer not null default 0,available_at timestamptz not null default now(),locked_at timestamptz,
 provider_reference text,last_error text,received_at timestamptz,acknowledged_by uuid,unique(alert_id,kind)
);
do $$declare t text;begin
 foreach t in array array['affiliate_worker_runs','affiliate_operational_alerts','affiliate_alert_deliveries'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy %I on public.%I for select to authenticated using((select public.is_admin()))',t||'_staff',t);
 end loop;
end $$;
create function public.begin_affiliate_worker(p_source text) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare result uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('affiliate-worker-lease',0));
 if exists(select 1 from public.affiliate_worker_runs where status='running' and lease_until>now()) then return null;end if;
 update public.affiliate_worker_runs set status='abandoned',finished_at=now(),error_code='WORKER_LEASE_EXPIRED' where status='running';
 insert into public.affiliate_worker_runs(source) values(p_source) returning id into result;return result;
end $$;
create function public.finish_affiliate_worker(p_run_id uuid,p_claimed integer,p_processed integer,p_deferred integer,p_error_code text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if p_claimed<0 or p_processed<0 or p_deferred<0 or p_claimed<>p_processed+p_deferred then raise exception 'INVALID_WORKER_COUNTS';end if;
 update public.affiliate_worker_runs set finished_at=now(),status=case when p_error_code is null then 'succeeded' else 'failed' end,
 claimed=p_claimed,processed=p_processed,deferred=p_deferred,error_code=left(p_error_code,100)
 where id=p_run_id and status='running';
 if not found then raise exception 'WORKER_LEASE_LOST';end if;
end $$;
create function public.affiliate_worker_health() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('observed_at',now(),
 'last_success_at',(select max(finished_at) from public.affiliate_worker_runs where status='succeeded'),
 'consecutive_failures',(select count(*) from public.affiliate_worker_runs where status in ('failed','abandoned')
   and started_at>coalesce((select max(started_at) from public.affiliate_worker_runs where status='succeeded'),'-infinity')),
 'due_count',(select count(*) from public.affiliate_outbox where status in ('pending','failed') and available_at<=now() and attempts<8),
 'oldest_due_at',(select min(created_at) from public.affiliate_outbox where status in ('pending','failed') and available_at<=now() and attempts<8),
 'exhausted_count',(select count(*) from public.affiliate_outbox where status='failed' and attempts>=8),
 'batch_mismatch_count',(select count(*) from public.affiliate_payout_batches b where b.status not in ('failed','cancelled') and
   b.total_minor<>(select coalesce(sum(i.amount_minor),0) from public.affiliate_payout_batch_items i where i.batch_id=b.id)));
$$;
create function public.evaluate_affiliate_alerts() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare h jsonb:=public.affiliate_worker_health(); k text;active boolean; a uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('affiliate-alert-evaluation',0));
 foreach k in array array['worker_stale','worker_failures','queue_old','retry_exhausted','batch_mismatch'] loop
  active:=case k
   when 'worker_stale' then (h->>'last_success_at') is null or (h->>'last_success_at')::timestamptz<now()-interval '15 minutes'
   when 'worker_failures' then (h->>'consecutive_failures')::int>=3
   when 'queue_old' then (h->>'oldest_due_at')::timestamptz<now()-interval '15 minutes'
   when 'retry_exhausted' then (h->>'exhausted_count')::int>0
   else (h->>'batch_mismatch_count')::int>0 end;
  if coalesce(active,false) then
   insert into public.affiliate_operational_alerts(alert_key,status,details) values(k,'open',h)
     on conflict(alert_key) where status='open' do nothing returning id into a;
   if a is not null then insert into public.affiliate_alert_deliveries(alert_id,kind) values(a,'opened');end if;
  else
   update public.affiliate_operational_alerts set status='resolved',resolved_at=now(),details=h where alert_key=k and status='open' returning id into a;
   if a is not null then insert into public.affiliate_alert_deliveries(alert_id,kind) values(a,'resolved') on conflict do nothing;end if;
  end if;
  a:=null;
 end loop;
 return h;
end $$;
create function public.claim_affiliate_alert_deliveries() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 with due as (select id from public.affiliate_alert_deliveries where
  ((status in ('pending','failed') and available_at<=now()) or (status='processing' and locked_at<now()-interval '5 minutes'))
   and attempts<8 order by available_at limit 10 for update skip locked),
 claimed as(update public.affiliate_alert_deliveries d set status='processing',locked_at=now(),attempts=attempts+1 from due where d.id=due.id returning d.*)
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'attempt',c.attempts,'kind',c.kind,'alert_key',a.alert_key,'opened_at',a.opened_at)), '[]')
 into result from claimed c join public.affiliate_operational_alerts a on a.id=c.alert_id;
 return result;
end $$;
create function public.finish_affiliate_alert_delivery(p_id uuid,p_attempt integer,p_reference text,p_error text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if p_reference is null and p_error is null then raise exception 'ALERT_RECEIPT_REQUIRED';end if;
 update public.affiliate_alert_deliveries set status=case when p_reference is null then 'failed' else 'sent' end,
 provider_reference=p_reference,last_error=left(p_error,100),locked_at=null,
 available_at=now()+make_interval(secs=>least(3600,30*(2^least(attempts,6))::int))
 where id=p_id and attempts=p_attempt and status='processing';
 if not found then raise exception 'ALERT_DELIVERY_LEASE_LOST';end if;
end $$;
create function public.acknowledge_affiliate_alert(p_delivery_id uuid,p_reason text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if length(trim(coalesce(p_reason,'')))<3 then raise exception 'REASON_REQUIRED';end if;
 update public.affiliate_alert_deliveries set received_at=now(),acknowledged_by=auth.uid() where id=p_delivery_id and status='sent';
 if not found then raise exception 'DELIVERY_NOT_SENT';end if;
 insert into public.affiliate_audit_log(actor_id,action,entity_type,entity_id,reason)
 values(auth.uid(),'operational_alert_received','alert_delivery',p_delivery_id::text,trim(p_reason));
end $$;
-- Stop automatic infinite retries; exhaustion is surfaced by the monitor.
do $$declare s text;begin
 s:=pg_get_functiondef('public.claim_affiliate_outbox(integer)'::regprocedure);
 s:=replace(s,$old$o.status in ('pending','failed') and o.available_at<=now()$old$,$new$o.status in ('pending','failed') and o.attempts<8 and o.available_at<=now()$new$);
 execute s;
end $$;
revoke all on function public.begin_affiliate_worker(text),public.finish_affiliate_worker(uuid,integer,integer,integer,text),
 public.affiliate_worker_health(),public.evaluate_affiliate_alerts(),public.claim_affiliate_alert_deliveries(),
 public.finish_affiliate_alert_delivery(uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.begin_affiliate_worker(text),public.finish_affiliate_worker(uuid,integer,integer,integer,text),
 public.affiliate_worker_health(),public.evaluate_affiliate_alerts(),public.claim_affiliate_alert_deliveries(),
 public.finish_affiliate_alert_delivery(uuid,integer,text,text) to service_role;
revoke all on function public.acknowledge_affiliate_alert(uuid,text) from public,anon;
grant execute on function public.acknowledge_affiliate_alert(uuid,text) to authenticated;
commit;
