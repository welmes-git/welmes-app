// Explicit additive rollout: no source orders, members, cart or product writes.
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {queryDatabase} from './lib/supabase-management.mjs';
if(process.argv[2]!=='--apply')throw Error('Use --apply only for an authorized rollout');
const migration='supabase/migrations/20261119_market_rankings.sql';
const source=await fs.readFile(migration,'utf8');
const body=source.replace(/^begin;\s*/m,'').replace(/commit;\s*$/,'');
const result=await queryDatabase(`begin;
set local lock_timeout='5s';set local statement_timeout='60s';
do $$begin
 if to_regclass('public.ranking_scores') is not null or to_regclass('public.ranking_generation') is not null or to_regclass('public.ranking_markets') is not null then raise exception 'RANKING_SCHEMA_ALREADY_EXISTS_REVIEW_REQUIRED';end if;
end$$;
lock table public.orders,public.order_items in share mode;
create temporary table ranking_rollout_preservation on commit drop as
 select 'orders' source,count(*) n,md5(string_agg(md5(to_jsonb(o)::text),'' order by o.id)) fingerprint from public.orders o
 union all select 'order_items',count(*),md5(string_agg(md5(to_jsonb(i)::text),'' order by i.id)) from public.order_items i;
${body}
select public.refresh_market_rankings();
do $$declare expected record;actual_count bigint;actual_fingerprint text;begin
 for expected in select * from ranking_rollout_preservation loop
  if expected.source='orders' then select count(*),md5(string_agg(md5(to_jsonb(o)::text),'' order by o.id)) into actual_count,actual_fingerprint from public.orders o;
  else select count(*),md5(string_agg(md5(to_jsonb(i)::text),'' order by i.id)) into actual_count,actual_fingerprint from public.order_items i;end if;
  if actual_count<>expected.n or actual_fingerprint is distinct from expected.fingerprint then raise exception 'SOURCE_RECORDS_CHANGED_ABORT';end if;
 end loop;
 if (select count(*) from public.ranking_generation)<>1 then raise exception 'RANKING_INITIAL_GENERATION_MISSING';end if;
 if exists(select 1 from public.ranking_scores) and (select count(*) from public.orders where payment_status='paid')=0 then raise exception 'UNEXPECTED_RANKING_SCORES';end if;
end$$;
notify pgrst,'reload schema';
select jsonb_build_object('sourceRecordsPreserved',(select jsonb_object_agg(source,n) from ranking_rollout_preservation),'generation',(select to_jsonb(g) from public.ranking_generation g),'publishedScoreRows',(select count(*) from public.ranking_scores),'countries',(select count(*) from public.ranking_markets),'cron',(select jsonb_agg(jsonb_build_object('jobname',jobname,'schedule',schedule,'active',active)) from cron.job where jobname='welmes-market-rankings'),'globalStatus',public.market_ranking_page('GLOBAL',30)->>'status','japanStatus',public.market_ranking_page('JP',30)->>'status','anonRefreshAllowed',has_function_privilege('anon','public.refresh_market_rankings(timestamptz)','execute'),'authenticatedRefreshAllowed',has_function_privilege('authenticated','public.refresh_market_rankings(timestamptz)','execute'),'anonScoresSelectAllowed',has_table_privilege('anon','public.ranking_scores','select')) as release;
commit;`);
const evidence={appliedAt:new Date().toISOString(),migration,sha256:crypto.createHash('sha256').update(source).digest('hex'),result};
await fs.mkdir('docs/ranking-release',{recursive:true});await fs.writeFile('docs/ranking-release/database-release.json',JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(evidence));
