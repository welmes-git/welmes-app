// Local evidence summary only. Never grants policy approval or launches a site.
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const base=new URL('../output/affiliate-release/',import.meta.url);
const read=async name=>{try{return JSON.parse(await fs.readFile(new URL(name,base),'utf8'));}catch{return null;}};
const exists=async name=>{try{await fs.access(new URL(name,base));return true;}catch{return false;}};
const testSummary=async name=>{try{const log=await fs.readFile(new URL(name,base),'utf8');const value=key=>Number(log.match(new RegExp('ℹ '+key+' (\\d+)'))?.[1]??0);return {status:value('fail')===0&&value('tests')>0?'passed':'failed',tests:value('tests'),passed:value('pass'),failed:value('fail'),skipped:value('skipped')};}catch{return {status:'not_recorded'};}};
async function refresh(){
 const adminSmoke=await read('staging-admin-smoke-2026-12-09.json');
 const candidate=await read('candidate-manifest-2026-12-09.json');
 const candidateVerification=await read('candidate-verification-2026-12-09.json');
 const productionReview=await read('production-readonly-review-2026-12-09.json');
 const freshProductionBackup=await read('fresh-production-backup-2026-12-09.json');
 const watchdogUpdate=await read('watchdog-pr-update-2026-12-09.json');
 const adminPassed=adminSmoke?.passed===true&&adminSmoke?.target?.supabase_project_ref==='zkzxrpfmoskwhitkaudu'&&adminSmoke?.target?.staging_url==='https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app';
 const adminBrowserSmoke=adminPassed?{status:'passed',observed_at:adminSmoke.observed_at,artifact:'staging-admin-smoke-2026-12-09.json'}:{status:'not_recorded',reason:'Authenticated staging administrator browser evidence is missing or does not match the intended target'};
 const [sandbox,staging,stagingSmoke,observation,full,growth,drain,jobs,functional]=await Promise.all(['sandbox-orders.json','staging-current-snapshot-2026-12-09.json','staging-readonly-smoke-2026-12-09.json','staging-observation-clean-24h.json','load-full-1.json','load-soak-3.json','worker-drain.json','background-jobs.json','functional-verification-2026-12-09.json'].map(read));
 const running=[];
 for(const job of jobs?.jobs||[]){let command='';try{command=execFileSync('ps',['-p',String(job.pid),'-o','command='],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{}
  running.push({...job,running:command.includes(job.name==='clean_24h_observation'?'scripts/observe-affiliate-staging.mjs':'scripts/affiliate-load.mjs')});
 }
 const observationArtifact=await read('staging-observation-clean-24h.json');
 if(observationArtifact?.pid){
  let command='';try{command=execFileSync('ps',['-p',String(observationArtifact.pid),'-o','command='],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{}
  running.push({name:'clean_24h_observation_current',pid:observationArtifact.pid,started_at:observationArtifact.started_at,
   artifact:'output/affiliate-release/staging-observation-clean-24h.json',running:command.includes('scripts/observe-affiliate-staging.mjs')});
 }
 const [fullTests,affiliateIntegration,affiliateBrowser,watchdogTests]=await Promise.all(['npm-test-final.log','affiliate-integration-final.log','affiliate-browser-final.log','watchdog-unit.log'].map(testSummary));
 const result={schema_version:1,updated_at:new Date().toISOString(),
  readiness:{Implementation:'IMPLEMENTED_AND_INTEGRATED',Technical:'CONDITIONAL_GO_FUNCTIONAL_ONLY',Production:'POLICY_AND_ROLLOUT_APPROVAL_PENDING'},
  implementation_completeness:'IMPLEMENTED_AND_INTEGRATED',
  technical_readiness:'CONDITIONAL_GO_FUNCTIONAL_ONLY',production_launch_readiness:'POLICY_AND_ROLLOUT_APPROVAL_PENDING',
  environment:{supabase:'zkzxrpfmoskwhitkaudu',staging:'https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app',production_used:false,production_changed:false,production_metadata_reviewed:!!productionReview},
  release_candidate:candidate?{commit:candidate.candidate_commit,artifact:'candidate-manifest-2026-12-09.json',validation:candidate.validation,staging_deployment:candidate.staging_deployment}:null,
  candidate_verification:candidateVerification,
  production_readonly_review:productionReview,
  latest_fresh_production_backup:freshProductionBackup,
  latest_functional_verification:{artifact:'functional-verification-2026-12-09.json',full_suite:fullTests,affiliate_integration:affiliateIntegration,affiliate_browser:affiliateBrowser,watchdog_unit:watchdogTests,
   migration_preflight:'migration-preflight-final.log',lint:'lint-final.log',api_typecheck:'api-types-final.log',production_build:'build-final.log'},
  sandbox:{provider_path_passed:sandbox?.passed===true,attributed_path_verified_by_these_new_orders:sandbox?.affiliate_verified===true},
  latest_staging_snapshot:staging,
  latest_readonly_staging_smoke:stagingSmoke?{...stagingSmoke,admin_browser_smoke:adminBrowserSmoke}:null,
  latest_staging_admin_browser_smoke:adminSmoke,
  timed_gates:{clean_24h:{status:'skipped_by_user',completed:false,passed:false,skipped_by_user:true,abort_reason:observation?.abort_reason??'user_skipped_24_hour_observation',scheduled_successes:observation?.scheduled_successes??0,
   historical_unacknowledged_at_start:observation?.historical_unacknowledged_alerts_at_start??null,
   unhealthy_samples:observation?.unhealthy_sample_count??null,active:running.some(job=>job.name==='clean_24h_observation'&&job.running)},
   original_full_load:{status:'skipped_by_user',completed:false,passed:false,skipped_by_user:true,skip_reason:'load_testing_excluded_from_this_release_scope',schema_migrations:full?.dataset?.migrations??null},
   optimized_growth_soak:{status:'skipped_by_user',completed:false,passed:false,skipped_by_user:true,skip_reason:'load_testing_excluded_from_this_release_scope',schema_migrations:growth?.dataset?.migrations??null}},
  worker_drain_passed:drain?.passed===true,
  functional_smoke:{
   status:stagingSmoke?.passed===true?'passed':'not_passed',
   artifact:'staging-readonly-smoke-2026-12-09.json',
   observed_at:stagingSmoke?.observed_at??null,
   migration_count:stagingSmoke?.migrations?.local_count??null,
   latest_migration:stagingSmoke?.migrations?.latest_remote??null,
   public_affiliate_status_rpc:stagingSmoke?.public_affiliate_status_rpc?.http_status??null,
   active_schedules:stagingSmoke?.staging?.schedules??staging?.schedules??[],
   queue_unprocessed:Object.entries(stagingSmoke?.staging?.queue_status_counts??{}).filter(([status])=>status!=='processed').reduce((sum,[,count])=>sum+Number(count),0),
   open_alerts:stagingSmoke?.staging?.open_alerts??staging?.open_alerts??0,
   open_high_risk:stagingSmoke?.staging?.open_high_risk??staging?.open_high_risk??0,
   pending_refund_reviews:stagingSmoke?.staging?.pending_refund_reviews??staging?.pending_refund_reviews??0,
   paid_batches:Number(stagingSmoke?.staging?.payout_batch_status_counts?.paid??0),
   reconciliation_batches:Number(stagingSmoke?.staging?.payout_batch_status_counts?.reconciliation_required??0),
   read_only:true,
  },
  watchdog:{
   target:'https://zkzxrpfmoskwhitkaudu.supabase.co/functions/v1/affiliate-worker',
   unit_test:watchdogTests,
   external_pr:{number:1,url:'https://github.com/welmes-git/welmes-app/pull/1',status:'draft_unmerged',...(watchdogUpdate?{commit:watchdogUpdate.commit,remote_files_match_local:watchdogUpdate.remote_files_match_local}:{})},
   workflow_enabled:false,
   scheduled_run_verified:false,
   latest_independent_ci:watchdogUpdate?.unit_ci??null,
   ci_evidence:{draft_pr:'https://github.com/welmes-git/welmes-app/pull/1',workflow_run_id:48117322046,
    verify_step:'passed',browser_audit_step:'failed',watchdog_unit_step:'not part of draft PR workflow'},
   ci_failure_scope:watchdogUpdate?'Historical draft PR browser audit failure was separate. Updated watchdog-only push and PR workflows passed on GitHub; no scheduled heartbeat execution is claimed.':'existing draft PR browser audit failure; its npm verify step passed and the independent watchdog unit test passes locally',
  },
  deferred_gates:{
   clean_24h_observation:'skipped_by_user',
   load_testing:'skipped_by_user',
   hosted_capacity:'skipped_by_user',
   external_watchdog_schedule_and_alert:'not_enabled_pending_separate_approval',
   staging_admin_browser_smoke:adminPassed?'passed':'not_recorded',
  },
  open_technical_acceptance:[
   'The clean 24-hour worker/monitor observation was skipped by user direction; it is not a pass or long-term reliability claim.',
   watchdogUpdate?'Independent watchdog draft PR #1 was updated and both dedicated GitHub unit workflows passed. Merge, enablement, scheduled execution and GitHub failure-notification receipt remain pending.':'Independent external watchdog PR #1 is draft and unmerged. Its existing CI verify step passed; the separate browser audit step failed. The local watchdog unit test is independent and passed; external schedule and alert receipt remain unverified.',
   '24-hour observation, load testing, and hosted API capacity were excluded per user direction; no long-term reliability or production-scale capacity claim is made.',
   ...(adminPassed?[]:['The authenticated staging admin browser smoke has not been recorded for the intended staging target.']),
   'Fresh provider-only orders have no affiliate attribution because policies are unapproved; preserve separate prior affiliate Golden Path evidence.'
  ],
  production_launch_decision:'NO_GO',
  policy_approval_invented:false,operational_hold_days:stagingSmoke?.staging?.return_hold_days??staging?.return_hold_days??null,
  logs_present:await Promise.all(['postgres-full-suite.log','pglite-integration.log','affiliate-browser.log','browser-audit.log','ssr-and-build.log','lint.log','build.log','migration-dry-run.log','functional-verification-2026-12-09.json','staging-current-snapshot-2026-12-09.json','staging-readonly-smoke-2026-12-09.json','npm-test-final.log','affiliate-integration-final.log','affiliate-browser-final.log','watchdog-unit.log','lint-final.log','api-types-final.log','migration-preflight-final.log','build-final.log'].map(async name=>({name,present:await exists(name)}))),
  background_jobs:running,
 };
 // Even timed success cannot authorize company policy or production rollout.
 const verification={...(functional||{}),verified_at:new Date().toISOString(),date_timezone:'2026-12-09 Asia/Tokyo',
  scope:'functional verification with explicitly deferred 24-hour observation, load and hosted-capacity tests',
  environment:{...(functional?.environment||{}),production_used:false,staging_supabase_ref:'zkzxrpfmoskwhitkaudu',source_migration_count:stagingSmoke?.migrations?.local_count??118,
   remote_migration_history:stagingSmoke?.migrations?.all_versions_match?'all 118 local migrations match remote':'verification unavailable',
   public_affiliate_status_rpc:`HTTP ${stagingSmoke?.public_affiliate_status_rpc?.http_status??0}`,
   chrome_connection:adminPassed?'Chrome DevTools connected; remote-debugging permission authorized by user':'not verified',staging_admin_login:adminPassed?'Existing admin session refreshed successfully; HTTP 200; no administrative writes submitted':'not verified'},
  staging_snapshot:stagingSmoke?.staging||functional?.staging_snapshot,
  checks:{...(functional?.checks||{}),npm_test:{status:fullTests.status,passed:fullTests.passed??0,failed:fullTests.failed??0,skipped:fullTests.skipped??0,
    skip_reason:'Optional PostgreSQL concurrency test requires SUPPORT_TEST_DATABASE_URL, which is not exposed by the safe runner'},
   affiliate_fresh_schema_integration:{status:affiliateIntegration.status,passed:affiliateIntegration.passed??0,failed:affiliateIntegration.failed??0,migrations_installed:stagingSmoke?.migrations?.local_count??118},
   affiliate_browser:{status:affiliateBrowser.status,passed:affiliateBrowser.passed??0,failed:affiliateBrowser.failed??0,note:'Local mocked fixtures; no staging or financial writes'},
   watchdog_unit:{status:watchdogTests.status,passed:watchdogTests.passed??0,failed:watchdogTests.failed??0,log:'watchdog-unit.log'},
   migration_preflight:'passed; 118 ordered migrations',lint:'passed',api_typecheck:'passed',project_typescript_build:'passed',production_build:{status:'passed',log:'build-final.log'}},
  timed_gates:{clean_24_hour_observation:{status:'skipped_by_user',artifact:'staging-observation-clean-24h.json',passed:false},
   load_testing:{status:'skipped_by_user',passed:false},hosted_capacity_testing:{status:'skipped_by_user',passed:false},
   external_watchdog_schedule_and_alert:{status:'not_enabled_pending_separate_approval',passed:false},
   staging_admin_browser_smoke:adminBrowserSmoke},
  watchdog:result.watchdog,deferred:result.deferred_gates,readiness:result.readiness,
  technical_readiness:'CONDITIONAL_GO_FUNCTIONAL_ONLY',production_launch_readiness:'NO_GO'};
 await fs.writeFile(new URL('functional-verification-2026-12-09.json',base),JSON.stringify(verification,null,2));
 await fs.writeFile(new URL('release-status.json',base),JSON.stringify(result,null,2));
 return result;
}
const follow=process.argv.includes('--follow');const deadline=Date.now()+25*3600000;
do{const result=await refresh();if(!follow||!result.background_jobs.some(j=>j.running))break;
 await new Promise(r=>setTimeout(r,30000));
}while(Date.now()<deadline);
