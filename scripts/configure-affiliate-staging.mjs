// Installs ONLY the user-approved isolated staging scheduler. Never uses linked
// project defaults and never prints credential values or SQL containing them.
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const ref='zkzxrpfmoskwhitkaudu',origin=`https://${ref}.supabase.co`;
if(!process.argv.includes('--install'))throw Error('Use --install to configure the isolated staging scheduler');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'welmes-scheduler-'));
const run=(command,args)=>execFileSync(command,args,{encoding:'utf8',stdio:['pipe','pipe','pipe']});
let step='api-key-inspection';
try{
 const raw=JSON.parse(run('supabase',['projects','api-keys','--project-ref',ref,'--output','json']));
 const list=Array.isArray(raw)?raw:raw.api_keys||raw.keys||[];
 const anon=list.find(k=>k.name==='anon')?.api_key;
 if(!anon)throw Error('STAGING_ANON_KEY_UNAVAILABLE');
 const secret=randomBytes(32).toString('hex');
 const secretFile=path.join(dir,'edge.env');fs.writeFileSync(secretFile,`AFFILIATE_WORKER_SECRET=${secret}\n`,{mode:0o600});
 step='edge-secret';run('supabase',['secrets','set','--project-ref',ref,'--env-file',secretFile]);
 const quote=v=>"'"+v.replaceAll("'","''")+"'";
 const ddl=`begin;
 create extension if not exists pg_cron;
 create extension if not exists pg_net with schema extensions;
 do $$declare n text;v text;sid uuid;begin
  for n,v in select * from (values ('affiliate_staging_worker_secret',${quote(secret)}),('affiliate_staging_anon_key',${quote(anon)})) x(n,v) loop
   select id into sid from vault.secrets where name=n;
   if sid is null then perform vault.create_secret(v,n,'Isolated staging affiliate scheduler');else perform vault.update_secret(sid,v,n);end if;
   sid:=null;
  end loop;
 end $$;
 create or replace function public.invoke_affiliate_staging_job(p_mode text) returns bigint
 language plpgsql security definer set search_path=public,pg_temp as $$
 declare token text;anon text;request_id bigint;begin
  if p_mode not in ('run','monitor') then raise exception 'INVALID_JOB_MODE';end if;
  select decrypted_secret into token from vault.decrypted_secrets where name='affiliate_staging_worker_secret';
  select decrypted_secret into anon from vault.decrypted_secrets where name='affiliate_staging_anon_key';
  if token is null or anon is null then raise exception 'SCHEDULER_CONFIGURATION_REQUIRED';end if;
  select net.http_post(url:='${origin}/functions/v1/affiliate-worker',
   headers:=jsonb_build_object('content-type','application/json','authorization','Bearer '||anon,'x-worker-secret',token,'x-welmes-scheduler','supabase-cron'),
   body:=jsonb_build_object('mode',p_mode),timeout_milliseconds:=120000) into request_id;
  return request_id;
 end $$;
 revoke all on function public.invoke_affiliate_staging_job(text) from public,anon,authenticated;
 do $$declare j record;begin for j in select jobid from cron.job where jobname in ('welmes-affiliate-staging-worker','welmes-affiliate-staging-monitor') loop perform cron.unschedule(j.jobid);end loop;end $$;
 select cron.schedule('welmes-affiliate-staging-worker','*/5 * * * *',$job$select public.invoke_affiliate_staging_job('run')$job$);
 select cron.schedule('welmes-affiliate-staging-monitor','2-59/5 * * * *',$job$select public.invoke_affiliate_staging_job('monitor')$job$);
 commit;`;
 const file=path.join(dir,'schedule.sql');fs.writeFileSync(file,ddl,{mode:0o600});
 step='scheduler-installation';run('supabase',['db','query','--linked','--project-ref',ref,'--file',file]);
 // GitHub secrets are repository-specific. Enabling the workflow requires this
 // checked-in workflow to reach the repository; no push is performed here.
 step='github-watchdog-secrets';
 const ownerToken=run('gh',['auth','token','--user','welmes-git']).trim();
 const gh=(name,value)=>execFileSync('gh',['secret','set',name,'--repo','welmes-git/welmes-app'],{input:value,env:{...process.env,GH_TOKEN:ownerToken},stdio:['pipe','pipe','pipe']});
 gh('WELMES_AFFILIATE_WORKER_SECRET',secret);gh('WELMES_STAGING_ANON_KEY',anon);
 console.log(JSON.stringify({project:ref,scheduler_installed:true,worker_period_minutes:5,monitor_period_minutes:5,watchdog_secrets_configured:true,watchdog_workflow_enabled:false,recipient_configured:false}));
}catch{
 console.error(JSON.stringify({configured:false,failed_step:step,error:'STAGING_CONFIGURATION_FAILED',credentials_redacted:true}));process.exitCode=1;
}finally{fs.rmSync(dir,{recursive:true,force:true});}
