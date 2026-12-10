// Reversible, staging-only recorder for a continuous 24-hour worker observation.
// It stores aggregate health and request/run IDs only; never partner or payment data.
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {evaluateAffiliateObservation,mergeAffiliateObservationRecords} from './lib/affiliate-observation-acceptance.mjs';

const projectRef='zkzxrpfmoskwhitkaudu';
const origin='https://api.supabase.com/v1/projects/'+projectRef+'/database/query';
const table='public.affiliate_release_observation_qa_20261209';
const jobName='welmes-affiliate-release-observer-qa-20261209';
const output=new URL('../output/affiliate-release/staging-observation-clean-24h.json',import.meta.url);
const action=process.argv.includes('--install')?'install':process.argv.includes('--restart')?'restart':process.argv.includes('--abort')?'abort':process.argv.includes('--cleanup')?'cleanup':'collect';
const token=process.env.SUPABASE_ACCESS_TOKEN || execFileSync('security',['find-generic-password','-s','Supabase CLI','-a','supabase','-w'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();

async function query(sql){
 const response=await fetch(origin,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},
  body:JSON.stringify({query:sql}),redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw new Error('STAGING_OBSERVER_QUERY_FAILED');
 const rows=await response.json();
 if(!Array.isArray(rows))throw new Error('STAGING_OBSERVER_RESPONSE_INVALID');
 return rows;
}

async function install(){
 const beforeRows=await query("select to_regclass('"+table+"') is not null exists");
 const alreadyExists=beforeRows[0]?.exists===true;
 if(alreadyExists){
  const stateRows=await query("select count(*)::int samples,min(observer_started_at) started_at from "+table);
  const jobRows=await query("select count(*)::int active from cron.job where jobname='"+jobName+"'");
  if(stateRows[0]?.samples>0&&jobRows[0]?.active>0){
   console.log(JSON.stringify({installed:true,reused:true,started_at:stateRows[0].started_at,samples:stateRows[0].samples,job_name:jobName}));
   return;
  }
  if(stateRows[0]?.samples>0)throw new Error('OBSERVER_QA_STATE_EXISTS_REVIEW_REQUIRED');
 }
 if(!alreadyExists)await query("create table "+table+" (id bigint generated always as identity primary key, observer_started_at timestamptz not null, observed_at timestamptz not null, worker jsonb not null, open_alerts integer not null, undelivered_alerts integer not null, historical_unacknowledged_alerts integer not null, new_unacknowledged_alerts integer not null, schedule_runs jsonb not null, worker_runs jsonb not null, http_results jsonb not null); alter table "+table+" enable row level security; revoke all on "+table+" from public,anon,authenticated");
 const baseline="insert into "+table+"(observer_started_at,observed_at,worker,open_alerts,undelivered_alerts,historical_unacknowledged_alerts,new_unacknowledged_alerts,schedule_runs,worker_runs,http_results) "+
  "select now(),now(),public.affiliate_worker_health(),"+
  "(select count(*)::int from public.affiliate_operational_alerts where status='open'),"+
  "(select count(*)::int from public.affiliate_alert_deliveries where status in ('pending','processing','failed')),"+
  "(select count(*)::int from public.affiliate_alert_deliveries where status='sent' and received_at is null),"+
  "0,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb returning observer_started_at";
 const startRows=await query(baseline);
 const recorderSql="with bounds as (select max(observed_at) previous,max(observer_started_at) started from "+table+"), sample as ("+
  "select b.started observer_started_at,now() observed_at,public.affiliate_worker_health() worker,"+
  "(select count(*)::int from public.affiliate_operational_alerts where status='open') open_alerts,"+
  "(select count(*)::int from public.affiliate_alert_deliveries where status in ('pending','processing','failed')) undelivered_alerts,"+
  "(select count(*)::int from public.affiliate_alert_deliveries where status='sent' and received_at is null and available_at<b.started) historical_unacknowledged_alerts,"+
  "(select count(*)::int from public.affiliate_alert_deliveries where status='sent' and received_at is null and available_at>=b.started) new_unacknowledged_alerts,"+
  "coalesce((select jsonb_agg(jsonb_build_object('id',d.runid,'job_name',j.jobname,'status',d.status,'start_time',d.start_time,'end_time',d.end_time)) "+
   "from cron.job_run_details d join cron.job j on j.jobid=d.jobid where j.jobname in ('welmes-affiliate-staging-worker','welmes-affiliate-staging-monitor') "+
   "and d.start_time>=now()-interval '10 minutes' and d.start_time>=b.started and d.start_time<=now()),'[]'::jsonb) schedule_runs,"+
  "coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'source',r.source,'status',r.status,'started_at',r.started_at,'finished_at',r.finished_at,'claimed',r.claimed,'processed',r.processed,'deferred',r.deferred)) "+
   "from public.affiliate_worker_runs r where r.source='supabase_cron' and r.started_at>=b.started and r.started_at>=now()-interval '10 minutes'),'[]'::jsonb) worker_runs,"+
  "coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'status',h.status_code,'timed_out',h.timed_out,'created',h.created)) "+
   "from net._http_response h where h.created>=now()-interval '10 minutes' and h.created<=now()),'[]'::jsonb) http_results from bounds b) "+
  "insert into "+table+"(observer_started_at,observed_at,worker,open_alerts,undelivered_alerts,historical_unacknowledged_alerts,new_unacknowledged_alerts,schedule_runs,worker_runs,http_results) "+
  "select observer_started_at,observed_at,worker,open_alerts,undelivered_alerts,historical_unacknowledged_alerts,new_unacknowledged_alerts,schedule_runs,worker_runs,http_results from sample";
 const quote=value=>"'"+value.replaceAll("'","''")+"'";
 await query("select cron.schedule("+quote(jobName)+", '* * * * *', "+quote(recorderSql)+") job_id");
 console.log(JSON.stringify({installed:true,reused:false,started_at:startRows[0]?.observer_started_at,job_name:jobName,sample_period_minutes:1,storage:'aggregate health, schedule/run IDs and HTTP response IDs only'}));
}

async function restart(){
 const [exists]=await query("select to_regclass('"+table+"') is not null exists");
 if(!exists?.exists)throw new Error('OBSERVER_QA_TABLE_MISSING');
 await query("select cron.unschedule(jobid) from cron.job where jobname='"+jobName+"'");
 await query('truncate table '+table+' restart identity');
 await install();
}

async function collect(){
 const rows=await query("select observer_started_at,observed_at,worker,open_alerts,undelivered_alerts,historical_unacknowledged_alerts,new_unacknowledged_alerts,schedule_runs,worker_runs,http_results from "+table+" order by observed_at");
 if(!rows.length)throw new Error('OBSERVER_QA_SAMPLES_MISSING');
 const startedAt=new Date(rows[0].observer_started_at).toISOString();
 const snapshots=rows.map(({schedule_runs,worker_runs,http_results,...sample})=>sample);
 let records={schedule_runs:[],worker_runs:[],http_results:[]};
 for(const row of rows)records=mergeAffiliateObservationRecords(records,row);
 const gate=evaluateAffiliateObservation({startedAt,finishedAt:new Date().toISOString(),requestedWindowSeconds:86_400,snapshots,records});
 const artifact={...gate,source:'staging_pg_cron_qa_recorder',project_ref:projectRef,job_name:jobName,updated_at:new Date().toISOString(),snapshots,records};
 await fs.writeFile(output,JSON.stringify(artifact,null,2));
 console.log(JSON.stringify({artifact:output.pathname,started_at:startedAt,completed:gate.completed,passed:gate.passed,
  scheduled_successes:gate.scheduled_successes,worker_schedule_runs:gate.worker_schedule_runs,monitor_schedule_runs:gate.monitor_schedule_runs,
  http_responses:gate.schedule_http_responses,health_samples:snapshots.length,unhealthy_samples:gate.unhealthy_sample_count,failure_reasons:gate.failure_reasons}));
 return artifact;
}

async function cleanup(){
 const artifact=await collect();
 if(!artifact.completed)throw new Error('OBSERVER_CLEANUP_REQUIRES_COMPLETE_WINDOW');
 await query("select cron.unschedule(jobid) from cron.job where jobname='"+jobName+"'");
 await query('drop table '+table);
 console.log(JSON.stringify({cleaned:true,observation_passed:artifact.passed,job_name:jobName,qa_table_removed:true}));
}

async function abort(){
 const artifact=await collect();
 const cancelled={...artifact,completed:false,passed:false,aborted:true,abort_reason:'user_skipped_24_hour_observation',failure_reasons:[...new Set([...artifact.failure_reasons,'OBSERVATION_SKIPPED_BY_USER'])],updated_at:new Date().toISOString()};
 await fs.writeFile(output,JSON.stringify(cancelled,null,2));
 await query("select cron.unschedule(jobid) from cron.job where jobname='"+jobName+"'");
 await query('drop table '+table);
 console.log(JSON.stringify({stopped:true,job_name:jobName,qa_table_removed:true,completed:false,passed:false,artifact:output.pathname}));
}

if(action==='install')await install();
else if(action==='restart')await restart();
else if(action==='abort')await abort();
else if(action==='cleanup')await cleanup();
else await collect();
