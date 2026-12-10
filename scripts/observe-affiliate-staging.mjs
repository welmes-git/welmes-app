import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {evaluateAffiliateObservation,mergeAffiliateObservationRecords} from './lib/affiliate-observation-acceptance.mjs';

const ref='zkzxrpfmoskwhitkaudu';
const managementOrigin=`https://api.supabase.com/v1/projects/${ref}/database/query`;
const managementToken=process.env.SUPABASE_ACCESS_TOKEN
 || execFileSync('security',['find-generic-password','-s','Supabase CLI','-a','supabase','-w'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const mode=process.argv.includes('--three-runs')?'three-runs':'24h';
const seconds=mode==='three-runs'?0:86_400;
const startedAt=new Date().toISOString();
const deadlineAt=new Date(Date.parse(startedAt)+seconds*1000).toISOString();
const deadline=Date.parse(deadlineAt);
const output=new URL('../output/affiliate-release/'+(mode==='three-runs'?'staging-three-scheduled-runs.json':'staging-observation-clean-24h.json'),import.meta.url);
await fs.mkdir(new URL('../output/affiliate-release/',import.meta.url),{recursive:true});

const snapshots=[];
let records={schedule_runs:[],worker_runs:[],http_results:[]};
try{
 const previous=JSON.parse(await fs.readFile(output,'utf8'));
 if(previous.started_at===startedAt && previous.records)records=previous.records;
}catch{}
let interrupted=false;
let interruptSignal=null;
let terminalFailure=null;
process.once('SIGINT',()=>{interrupted=true;interruptSignal='SIGINT';});
process.once('SIGTERM',()=>{interrupted=true;interruptSignal='SIGTERM';});
const write=async(finishedAt,queryError=null,includeDetails=false)=>{
 const gate=evaluateAffiliateObservation({startedAt,finishedAt,requestedWindowSeconds:seconds,snapshots,records,mode});
 const state={...gate,pid:process.pid,updated_at:new Date().toISOString(),query_error:queryError,snapshots};
 if(includeDetails||gate.completed)state.records=records;
 await fs.writeFile(output,JSON.stringify(state,null,2));
 return gate;
};
await write(startedAt,null,true);

async function queryStaging(query){
 const response=await fetch(managementOrigin,{method:'POST',headers:{authorization:`Bearer ${managementToken}`,'content-type':'application/json'},
  body:JSON.stringify({query}),redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw new Error('STAGING_MANAGEMENT_QUERY_FAILED');
 const rows=await response.json();
 if(!Array.isArray(rows)||rows.length!==1)throw new Error('STAGING_OBSERVATION_UNAVAILABLE');
 return rows[0];
}

while(!interrupted){
 const startedLiteral=startedAt;
 const deadlineFilter=mode==='three-runs'?"'infinity'::timestamptz":`'${deadlineAt}'::timestamptz`;
 const query=`select now() observed_at,public.affiliate_worker_health() worker,
 (select count(*)::int from affiliate_operational_alerts where status='open') open_alerts,
 (select count(*)::int from affiliate_alert_deliveries where status in ('pending','processing','failed')) undelivered_alerts,
 (select count(*)::int from affiliate_alert_deliveries where status='sent' and received_at is null and available_at<'${startedLiteral}'::timestamptz) historical_unacknowledged_alerts,
 (select count(*)::int from affiliate_alert_deliveries where status='sent' and received_at is null and available_at>='${startedLiteral}'::timestamptz) new_unacknowledged_alerts,
 coalesce((select jsonb_agg(x order by x.start_time) from
  (select j.jobname job_name,d.runid id,d.status,d.start_time,d.end_time from cron.job_run_details d join cron.job j on j.jobid=d.jobid
   where j.jobname in ('welmes-affiliate-staging-worker','welmes-affiliate-staging-monitor') and d.start_time>='${startedLiteral}'::timestamptz and d.start_time<${deadlineFilter}) x),'[]'::jsonb) schedule_runs,
 coalesce((select jsonb_agg(x order by x.started_at) from
  (select id,source,status,started_at,finished_at,claimed,processed,deferred from affiliate_worker_runs
   where source='supabase_cron' and started_at>='${startedLiteral}'::timestamptz and started_at<${deadlineFilter}) x),'[]'::jsonb) worker_runs,
 coalesce((select jsonb_agg(x order by x.created) from
  (select (r.id::text||':'||r.status_code::text||':'||r.created::text) id,r.status_code status,r.timed_out,r.created from net._http_response r where r.created>='${startedLiteral}'::timestamptz and r.created<${deadlineFilter}) x),'[]'::jsonb) http_results;`;
 try{
  const data=await queryStaging(query);
  const {schedule_runs,worker_runs,http_results,...sample}=data;
  records=mergeAffiliateObservationRecords(records,{schedule_runs,worker_runs,http_results});snapshots.push(sample);
 }catch{
  terminalFailure='STAGING_OBSERVATION_QUERY_FAILED';
  const gate=await write(new Date().toISOString(),terminalFailure,true);
  console.error(JSON.stringify({passed:false,completed:gate.completed,failure:'STAGING_OBSERVATION_QUERY_FAILED'}));
  process.exitCode=1;break;
 }
 const gate=await write(new Date().toISOString());
 console.log(JSON.stringify({observed_at:snapshots.at(-1).observed_at,scheduled_successes:gate.scheduled_successes,worker_schedules:gate.worker_schedule_runs,monitor_schedules:gate.monitor_schedule_runs,passed:gate.passed}));
 const scheduleCoverage=gate.worker_schedule_runs>=Math.floor(seconds*1000/300000)
  &&gate.monitor_schedule_runs>=Math.floor(seconds*1000/300000);
 const httpCoverage=gate.schedule_http_responses>=gate.worker_schedule_runs+gate.monitor_schedule_runs;
 if((mode==='three-runs'&&gate.scheduled_successes>=3)
  ||(mode==='24h'&&Date.now()>=deadline&&scheduleCoverage&&httpCoverage)
  ||(mode==='24h'&&Date.now()>=deadline+120000))break;
 const remaining=deadline-Date.now();
 await new Promise(r=>setTimeout(r,remaining>0?Math.min(30000,remaining):30000));
}
const finalGate=await write(new Date().toISOString(),terminalFailure||(interrupted?'OBSERVATION_INTERRUPTED':null),true);
if(interrupted||!finalGate.passed)process.exitCode=interrupted?128+(interruptSignal==='SIGINT'?2:15):1;
