begin;
create table if not exists public.traffic_metadata(id boolean primary key default true check(id),first_seen timestamptz,last_seen timestamptz);
insert into public.traffic_metadata(id) values(true) on conflict do nothing;
alter table public.traffic_metadata enable row level security;
revoke all on public.traffic_metadata from anon,authenticated;
create table if not exists public.traffic_sessions(
 id uuid primary key, started_at timestamptz not null default now(),last_seen timestamptz not null default now(),
 country text not null check(country ~ '^[A-Z]{2}$'),language text not null,device text not null,
 channel text not null check(channel in ('organic_search','paid_search','paid_social','social','email','ai_referral','referral','campaign','direct_unknown')),
 source text not null,medium text not null,campaign text not null,referrer_host text not null,evidence text not null check(evidence in ('tagged','referrer','unknown')),landing text not null
);
create table if not exists public.traffic_events(
 id uuid primary key,sequence bigint generated always as identity unique,session_id uuid not null references public.traffic_sessions(id) on delete cascade,
 occurred_at timestamptz not null default clock_timestamp(),event text not null check(event in ('page_view','product_gate','registration_started','application_submitted','inquiry_submitted')),
 page text not null,conversion_key text unique
);
create index if not exists traffic_session_date_idx on public.traffic_sessions(started_at);
create index if not exists traffic_event_session_date_idx on public.traffic_events(session_id,occurred_at);
create index if not exists traffic_event_date_idx on public.traffic_events(occurred_at);
alter table public.traffic_sessions enable row level security;
alter table public.traffic_events enable row level security;
revoke all on public.traffic_sessions,public.traffic_events from anon,authenticated;
create table if not exists public.traffic_ingest_limits(minute timestamptz primary key,accepted integer not null);
alter table public.traffic_ingest_limits enable row level security;
revoke all on public.traffic_ingest_limits from anon,authenticated;
create or replace function public.record_traffic_event(p_event jsonb,p_country text,p_conversion text default null) returns void language plpgsql security definer set search_path=public as $$
declare sid uuid=(p_event->>'session_id')::uuid; kind text=p_event->>'event'; existing timestamptz; allowance integer;
begin
 if p_country !~ '^[A-Z]{2}$' or length(p_event::text)>4096 or length(p_event->>'page')>200 or length(p_event->'attribution'->>'source')>255 or length(p_event->'attribution'->>'campaign')>100 then raise exception 'INVALID_TRAFFIC_EVENT';end if;
 if kind in ('application_submitted','inquiry_submitted') and p_conversion is null then raise exception 'VERIFIED_CONVERSION_REQUIRED';end if;
 perform pg_advisory_xact_lock(hashtextextended(sid::text,0));
 if p_conversion is not null then
  perform pg_advisory_xact_lock(hashtextextended(p_conversion,1));
  if exists(select 1 from public.traffic_events where conversion_key=p_conversion) then return;end if;
 end if;
 select started_at into existing from public.traffic_sessions where id=sid;
 if existing<now()-interval '25 hours' then raise exception 'SESSION_EXPIRED';end if;
 if exists(select 1 from public.traffic_events where id=(p_event->>'event_id')::uuid) then return;end if;
 if (select count(*) from public.traffic_events where session_id=sid and occurred_at>now()-interval '1 minute')>=60 or (select count(*) from public.traffic_events where session_id=sid)>=1000 then raise exception 'TRAFFIC_RATE_LIMIT';end if;
 insert into public.traffic_ingest_limits(minute,accepted) values(date_trunc('minute',now()),1) on conflict(minute) do update set accepted=traffic_ingest_limits.accepted+1 where traffic_ingest_limits.accepted<600 returning accepted into allowance;
 if allowance is null then raise exception 'TRAFFIC_RATE_LIMIT';end if;
 insert into public.traffic_sessions(id,country,language,device,channel,source,medium,campaign,referrer_host,evidence,landing)
 values(sid,p_country,p_event->>'language',p_event->>'device',p_event->'attribution'->>'channel',p_event->'attribution'->>'source',p_event->'attribution'->>'medium',p_event->'attribution'->>'campaign',p_event->'attribution'->>'referrer_host',p_event->'attribution'->>'evidence',p_event->>'page')
 on conflict(id) do update set last_seen=now();
 insert into public.traffic_events(id,session_id,event,page,conversion_key) values((p_event->>'event_id')::uuid,sid,kind,p_event->>'page',p_conversion) on conflict do nothing;
 update public.traffic_metadata set first_seen=coalesce(first_seen,now()),last_seen=now() where id;
end $$;
revoke all on function public.record_traffic_event(jsonb,text,text) from public,anon,authenticated;
grant execute on function public.record_traffic_event(jsonb,text,text) to service_role;

create table if not exists public.search_console_imports(
 id bigint generated always as identity primary key,created_at timestamptz not null default now(),actor_id uuid not null,
 start_date date not null,end_date date not null,dimension text not null check(dimension in ('page','query','country','device')),
 row_count integer not null,rows jsonb not null,check(start_date<=end_date)
);
alter table public.search_console_imports enable row level security;
revoke all on public.search_console_imports from anon,authenticated;
create or replace function public.admin_import_search_console(p_start date,p_end date,p_dimension text,p_rows jsonb) returns bigint language plpgsql security definer set search_path=public as $$
declare rid bigint; item jsonb;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if p_start is null or p_end is null or p_start>p_end or p_end>current_date or p_end-p_start>550 or p_dimension not in ('page','query','country','device') or jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)=0 or jsonb_array_length(p_rows)>1000 or octet_length(p_rows::text)>500000 then raise exception 'INVALID_SEARCH_IMPORT';end if;
 for item in select value from jsonb_array_elements(p_rows) loop
  if nullif(item->>'label','') is null or length(item->>'label')>300 or (item->>'clicks')::bigint<0 or (item->>'impressions')::bigint<0 or (item->>'clicks')::bigint>(item->>'impressions')::bigint or (item->>'position')::numeric<0 or (item->>'position')::numeric>1000 or item->>'position' in ('NaN','Infinity','-Infinity') then raise exception 'INVALID_SEARCH_ROW';end if;
  if (item->>'clicks') is null or (item->>'impressions') is null or (item->>'position') is null then raise exception 'INVALID_SEARCH_ROW';end if;
  if p_dimension='page' and item->>'label' !~ '^https://(www\.)?welmes\.business(/|$)' then raise exception 'FOREIGN_SEARCH_PROPERTY';end if;
  if p_dimension='page' and item->>'label' ~ '[?#@]' then raise exception 'UNSAFE_SEARCH_PAGE';end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(p_rows) group by value->>'label' having count(*)>1) then raise exception 'DUPLICATE_SEARCH_ROW';end if;
 -- Imports are snapshots. Replacement never adds duplicate clicks to the previous export.
 delete from public.search_console_imports where dimension=p_dimension and start_date=p_start and end_date=p_end;
 insert into public.search_console_imports(actor_id,start_date,end_date,dimension,row_count,rows) values(auth.uid(),p_start,p_end,p_dimension,jsonb_array_length(p_rows),(select jsonb_agg(jsonb_build_object('label',value->>'label','clicks',(value->>'clicks')::bigint,'impressions',(value->>'impressions')::bigint,'position',(value->>'position')::numeric)) from jsonb_array_elements(p_rows))) returning id into rid;
 return rid;
end $$;
create or replace function public.admin_traffic_snapshot(p_days integer default 30,p_country text default '',p_channel text default '',p_language text default '') returns jsonb language plpgsql stable security definer set search_path=public as $$
declare start_at timestamptz; finish_at timestamptz=now(); result jsonb; n integer=case when p_days in (7,30,90) then p_days else 30 end;
begin
 if not public.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501';end if;
 if length(p_country)>2 or length(p_channel)>30 or length(p_language)>2 then raise exception 'INVALID_FILTER';end if;
 start_at=((now() at time zone 'Asia/Tokyo')::date-(n-1))::timestamp at time zone 'Asia/Tokyo';
 with filtered as (select * from public.traffic_sessions where started_at>=start_at and started_at<=finish_at and (p_country='' or country=p_country) and (p_channel='' or channel=p_channel) and (p_language='' or language=p_language)),
 events as (select e.* from public.traffic_events e join filtered s on e.session_id=s.id where e.occurred_at>=start_at and e.occurred_at<=finish_at),
 behaviors as (select session_id,bool_or(event='application_submitted') has_application from events group by session_id),
 measured as (select f.*,coalesce(b.has_application,false) has_application from filtered f left join behaviors b on b.session_id=f.id),
 day_totals as (select (started_at at time zone 'Asia/Tokyo')::date day_key,count(*) sessions,count(*) filter(where channel='organic_search') organic,count(*) filter(where channel='ai_referral') ai from filtered group by day_key),
 summary as (select count(*) sessions,count(*) filter(where channel='organic_search') organic,count(*) filter(where channel='ai_referral') ai,count(*) filter(where evidence='tagged') tagged,count(*) filter(where evidence='referrer') observed,count(*) filter(where evidence='unknown') unknown,count(*) filter(where country='ZZ') unknown_country from filtered),
 daily as (select dt::date as "day",coalesce(t.sessions,0) sessions,coalesce(t.organic,0) organic,coalesce(t.ai,0) ai from generate_series((start_at at time zone 'Asia/Tokyo')::date,(finish_at at time zone 'Asia/Tokyo')::date,interval '1 day') as g(dt) left join day_totals t on t.day_key=dt::date),
 countries as (select country key,count(*) sessions,count(*) filter(where channel='organic_search') organic,count(*) filter(where channel='ai_referral') ai,count(*) filter(where f.has_application) applications from measured f group by country order by count(*) desc,country),
 channels as (select channel key,count(*) sessions,count(*) filter(where f.has_application) applications from measured f group by channel order by count(*) desc,channel),
 sources as (select source key,channel,count(*) sessions from filtered group by source,channel order by count(*) desc,source limit 50),
 landings as (select landing key,count(*) sessions,count(*) filter(where f.has_application) applications from measured f group by landing order by count(*) desc,landing limit 50),
 languages as (select language key,count(*) sessions from filtered group by language order by count(*) desc,language),
 devices as (select device key,count(*) sessions from filtered group by device order by count(*) desc,device),
 campaigns as (select source,medium,campaign key,count(*) sessions,count(*) filter(where f.has_application) applications from measured f where campaign<>'' group by source,medium,campaign order by count(*) desc,campaign limit 50),
 ordered_views as (select session_id,page,lead(page) over(partition by session_id order by occurred_at,sequence) next_page,row_number() over(partition by session_id order by occurred_at desc,sequence desc) last_rank from events where event='page_view'),
 journeys as (select page||' → '||next_page key,count(distinct session_id) sessions,count(*) moves from ordered_views where next_page is not null and page<>next_page group by page,next_page order by count(distinct session_id) desc,page,next_page limit 50),
 last_pages as (select page key,count(*) sessions from ordered_views where last_rank=1 group by page order by count(*) desc,page limit 50),
 funnel as (select event key,count(*) events,count(distinct session_id) sessions from events group by event)
 select jsonb_build_object('generated_at',finish_at,'start',start_at,'end',finish_at,'first_seen',(select first_seen from public.traffic_metadata where id),'coverage_start',(select case when first_seen is null then null else greatest(first_seen,now()-interval '90 days') end from public.traffic_metadata where id),'summary',(select to_jsonb(summary)||jsonb_build_object('pageviews',(select count(*) from events where event='page_view'),'applications',(select count(distinct session_id) from events where event='application_submitted'),'inquiries',(select count(distinct session_id) from events where event='inquiry_submitted')) from summary),
 'previous_sessions',(select count(*) from public.traffic_sessions where started_at>=start_at-make_interval(days=>n) and started_at<finish_at-make_interval(days=>n) and (p_country='' or country=p_country) and (p_channel='' or channel=p_channel) and (p_language='' or language=p_language)),
 'daily',coalesce((select jsonb_agg(daily) from daily),'[]'),'countries',coalesce((select jsonb_agg(countries) from countries),'[]'),'channels',coalesce((select jsonb_agg(channels) from channels),'[]'),'sources',coalesce((select jsonb_agg(sources) from sources),'[]'),'landings',coalesce((select jsonb_agg(landings) from landings),'[]'),'languages',coalesce((select jsonb_agg(languages) from languages),'[]'),'devices',coalesce((select jsonb_agg(devices) from devices),'[]'),'campaigns',coalesce((select jsonb_agg(campaigns) from campaigns),'[]'),'journeys',coalesce((select jsonb_agg(journeys) from journeys),'[]'),'last_pages',coalesce((select jsonb_agg(last_pages) from last_pages),'[]'),'funnel',coalesce((select jsonb_agg(funnel) from funnel),'[]'),
 'facets',jsonb_build_object('countries',coalesce((select jsonb_agg(country) from (select distinct country from public.traffic_sessions where started_at>=start_at and started_at<=finish_at order by country) fc),'[]')),
 'search_imports',coalesce((select jsonb_agg(imports) from (select id,created_at,start_date,end_date,dimension,row_count,rows from public.search_console_imports order by created_at desc,id desc limit 4) imports),'[]')) into result;
 return result;
end $$;
revoke all on function public.admin_traffic_snapshot(integer,text,text,text),public.admin_import_search_console(date,date,text,jsonb) from public,anon;
grant execute on function public.admin_traffic_snapshot(integer,text,text,text),public.admin_import_search_console(date,date,text,jsonb) to authenticated;
create or replace function public.purge_traffic_analytics() returns void language plpgsql security definer set search_path=public as $$
begin delete from public.traffic_sessions where started_at<now()-interval '90 days';delete from public.search_console_imports where created_at<now()-interval '180 days';delete from public.traffic_ingest_limits where minute<now()-interval '2 days';end $$;
revoke all on function public.purge_traffic_analytics() from public,anon,authenticated;
grant execute on function public.purge_traffic_analytics() to service_role;
do $$begin if exists(select 1 from pg_extension where extname='pg_cron') then
 perform cron.schedule('welmes-traffic-retention','15 17 * * *','select public.purge_traffic_analytics()');
end if;end $$;
commit;
