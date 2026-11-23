-- Additive, no sales/event backfill and no production seed rankings.
begin;
create table if not exists public.ranking_markets (
 code text primary key check(code ~ '^[A-Z]{2}$')
);
-- Existing business-country identifiers; include observed traffic markets as well.
insert into public.ranking_markets(code) values
 ('JP'),('KR'),('TW'),('SG'),('PH'),('MY'),('TH'),('VN'),('ID'),('US'),('AU'),('KH'),('PK'),('RO'),('GB') on conflict do nothing;
create table if not exists public.ranking_generation (
 id boolean primary key default true check(id), generated_at timestamptz not null,
 until_at timestamptz not null, version text not null check(version='paid-buyer-reach-v1')
);
create table if not exists public.ranking_scores (
 country text not null, days integer not null check(days in(7,30)),
 product_id bigint not null references public.products(id) on delete cascade,
 buyers bigint not null check(buyers>=5), primary key(country,days,product_id)
);
create index if not exists ranking_scores_page_idx on public.ranking_scores(country,days,buyers desc,product_id);
create index if not exists orders_ranking_paid_idx on public.orders(paid_at,member_id) where payment_status='paid';
create index if not exists order_items_ranking_order_idx on public.order_items(order_id);
alter table public.ranking_markets enable row level security;
alter table public.ranking_generation enable row level security;
alter table public.ranking_scores enable row level security;
revoke all on public.ranking_markets,public.ranking_generation,public.ranking_scores from public,anon,authenticated;

-- Only a trusted job may rebuild. All rows are replaced in the same transaction;
-- a failed refresh leaves the last complete generation in place.
create or replace function public.refresh_market_rankings(p_until timestamptz default date_trunc('hour',now()))
returns void language plpgsql security definer set search_path=public,pg_temp set timezone='UTC' set statement_timeout='60s' as $$
begin
 if p_until is null or not isfinite(p_until) or p_until>now() then raise exception 'INVALID_RANKING_PERIOD' using errcode='22023';end if;
 if not pg_try_advisory_xact_lock(191119,1) then raise exception 'RANKING_REFRESH_BUSY';end if;
 delete from public.ranking_scores;
 with eligible as materialized (
  select o.id,o.member_id,o.paid_at,
   case when o.ship_to_country~'^[A-Z]{2}$' and o.shipping_address->>'countryCode'~'^[A-Z]{2}$' and o.ship_to_country<>o.shipping_address->>'countryCode' then null
    when o.ship_to_country~'^[A-Z]{2}$' then o.ship_to_country
    when o.shipping_address->>'countryCode'~'^[A-Z]{2}$' then o.shipping_address->>'countryCode' end as country
  from public.orders o join public.members m on m.id=o.member_id
  where not m.is_admin and o.payment_status='paid' and o.status in('processing','shipped','completed')
   and o.paid_at>=p_until-interval '30 days' and o.paid_at<p_until
   and o.paid_amount>0 and o.paid_amount::text not in('NaN','Infinity','-Infinity') and o.paid_currency~'^[A-Z]{3}$'
   and o.refunded_amount=0 and not coalesce(o.payment_review_required,true) and coalesce(o.dispute_status,'')=''
   -- Pending or completed refund ledger records are conservatively excluded.
   and not exists(select 1 from public.paypal_refunds f where f.order_id=o.id and f.status in('PENDING','COMPLETED'))
 ), lines as materialized (
  -- Snapshot ids, quantities and duplicate variants never create extra buyers.
  select distinct e.id,e.member_id,e.paid_at,e.country,p.id as product_id
  from eligible e join public.order_items i on i.order_id=e.id
  join public.products p on p.id=case when i.product_snapshot->>'id'~'^[0-9]{1,15}$' then (i.product_snapshot->>'id')::bigint end
  where i.quantity>0 and p.status='active'
 ), scoped as materialized (
  select l.*,s.country as market,d.days from lines l
  cross join (values(7),(30)) d(days)
  cross join lateral (select 'GLOBAL'::text as country union all select l.country where exists(select 1 from public.ranking_markets m where m.code=l.country)) s
  where l.paid_at>=p_until-(d.days*interval '24 hours')
 ), qualified as (
  select market,days from scoped group by market,days having count(distinct member_id)>=10 and count(distinct id)>=20
 )
 insert into public.ranking_scores(country,days,product_id,buyers)
 select s.market,s.days,s.product_id,count(distinct s.member_id) from scoped s join qualified q on q.market=s.market and q.days=s.days
 group by s.market,s.days,s.product_id having count(distinct s.member_id)>=5;
 insert into public.ranking_generation(id,generated_at,until_at,version) values(true,now(),p_until,'paid-buyer-reach-v1')
 on conflict(id) do update set generated_at=excluded.generated_at,until_at=excluded.until_at,version=excluded.version;
end$$;
revoke all on function public.refresh_market_rankings(timestamptz) from public,anon,authenticated;
grant execute on function public.refresh_market_rankings(timestamptz) to service_role;

-- A bounded public API: product IDs/ranks only, never buyers, sales amounts,
-- order snapshots, member identifiers, prices or subthreshold sample counts.
create or replace function public.market_ranking_page(
 p_country text default 'GLOBAL',p_days integer default 30,p_category text default '',
 p_page integer default 1,p_search text default '',p_brands text[] default '{}'::text[]
) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp set timezone='UTC' set statement_timeout='3s' as $$
declare generation public.ranking_generation;result jsonb;state text;tokens text[];
begin
 if p_country is null or (p_country<>'GLOBAL' and not exists(select 1 from public.ranking_markets where code=p_country))
  or p_days is null or p_days not in(7,30) or p_page is null or p_page<1 or p_page>10000
  or p_category is null or length(p_category)>100 or p_search is null or length(p_search)>200 or p_brands is null or cardinality(p_brands)>30
  or exists(select 1 from unnest(p_brands) b where b is null or length(b)>150) then
  raise exception 'INVALID_RANKING_QUERY' using errcode='22023';end if;
 select * into generation from public.ranking_generation where id;
 state:=case when generation.id is null then 'unavailable'
  when generation.generated_at<now()-interval '3 hours' or generation.until_at<now()-interval '3 hours' then 'stale'
  when not exists(select 1 from public.ranking_scores where country=p_country and days=p_days) then 'insufficient' else 'ready' end;
 tokens:=public.catalog_search_tokens(p_search);
 with matched as (
  select s.product_id,s.buyers from public.ranking_scores s join public.products p on p.id=s.product_id
  where state='ready' and s.country=p_country and s.days=p_days and p.status='active'
   and (p_category='' or p.category=p_category) and (cardinality(p_brands)=0 or p.brand=any(p_brands))
   and (tokens is null or not exists(select 1 from unnest(tokens) t where strpos(p.search_text,t)=0))
 ), ranked as (
  select product_id,rank() over(order by buyers desc) as rank from matched
 ), page as (select * from ranked order by rank,product_id limit 24 offset (p_page-1)*24)
 select jsonb_build_object('status',state,'country',p_country,'days',p_days,'page',p_page,'pageSize',24,
  'total',(select count(*) from ranked),'items',coalesce((select jsonb_agg(jsonb_build_object('id',product_id,'rank',rank) order by rank,product_id) from page),'[]'::jsonb),
  'generatedAt',generation.generated_at,'until',generation.until_at,'version','paid-buyer-reach-v1',
  'countries',(select jsonb_agg(code order by code) from public.ranking_markets),
  'categories',coalesce((select jsonb_agg(category order by category) from (select distinct category from public.products where status='active' and category<>'') c),'[]'::jsonb)
 ) into result;
 return result;
end$$;
revoke all on function public.market_ranking_page(text,integer,text,integer,text,text[]) from public;
grant execute on function public.market_ranking_page(text,integer,text,integer,text,text[]) to anon,authenticated;
-- No initial synchronous scan at migration time. Explicit first refresh below is
-- an operator step, or the next hourly cron builds the first real generation.
do $$begin if exists(select 1 from pg_extension where extname='pg_cron') then
 perform cron.schedule('welmes-market-rankings','17 * * * *','select public.refresh_market_rankings()');
end if;end$$;
commit;
