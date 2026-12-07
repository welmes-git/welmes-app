CREATE OR REPLACE FUNCTION public.admin_traffic_snapshot(p_days integer DEFAULT 30, p_country text DEFAULT ''::text, p_channel text DEFAULT ''::text, p_language text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$
