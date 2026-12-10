// Read-only staging acceptance smoke. The project reference is explicit and
// every database statement in this script is a SELECT.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ref = 'zkzxrpfmoskwhitkaudu';
const stagingUrl = 'https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app';
const output = path.join(root, 'output/affiliate-release/staging-readonly-smoke-2026-12-09.json');
let adminSmoke;
try { adminSmoke = JSON.parse(await fs.readFile(path.join(root, 'output/affiliate-release/staging-admin-smoke-2026-12-09.json'), 'utf8')); } catch { /* Browser evidence is recorded separately. */ }
const adminBrowserSmoke = adminSmoke?.target?.supabase_project_ref === ref && adminSmoke?.target?.staging_url === stagingUrl
  ? {status: adminSmoke.status, observed_at: adminSmoke.observed_at, artifact: 'staging-admin-smoke-2026-12-09.json'}
  : {status: 'not_recorded', reason: 'Run an authenticated staging administrator browser smoke and record its evidence separately.'};

function cliJson(args) {
  const raw = execFileSync('supabase', args, {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
  const start = raw.indexOf('{');
  if (start < 0) throw new Error('STAGING_CLI_JSON_MISSING');
  return JSON.parse(raw.slice(start));
}

const localMigrations = (await fs.readdir(path.join(root, 'supabase/migrations')))
  .filter(name => /^\d{8,14}_.+\.sql$/.test(name)).map(name => name.split('_', 1)[0]).sort();
const migrationResult = cliJson(['migration', 'list', '--linked', '--project-ref', ref, '--output-format', 'json']);
const remoteMigrations = migrationResult.migrations || [];
const migrationsMatch = localMigrations.length === 118 && remoteMigrations.length === localMigrations.length
  && remoteMigrations.every((row, index) => row.local === localMigrations[index] && row.remote === localMigrations[index]);

const sql = [
  "select jsonb_build_object(",
  " 'observed_at',now(),",
  " 'latest_migration',(select max(version) from supabase_migrations.schema_migrations),",
  " 'worker',public.affiliate_worker_health(),",
  " 'schedules',(select coalesce(jsonb_agg(jsonb_build_object('job_name',jobname,'schedule',schedule,'active',active) order by jobname),'[]'::jsonb) from cron.job where jobname in ('welmes-affiliate-staging-worker','welmes-affiliate-staging-monitor')) ,",
  " 'queue_status_counts',(select coalesce(jsonb_object_agg(status,count),'{}'::jsonb) from (select status,count(*)::int count from public.affiliate_outbox group by status) q),",
  " 'open_alerts',(select count(*)::int from public.affiliate_operational_alerts where status='open'),",
  " 'undelivered_alerts',(select count(*)::int from public.affiliate_alert_deliveries where status in ('pending','processing','failed')),",
  " 'unacknowledged_deliveries',(select count(*)::int from public.affiliate_alert_deliveries where status='sent' and received_at is null),",
  " 'pending_refund_reviews',(select count(*)::int from public.affiliate_refund_reviews where status='submitted'),",
  " 'fulfilment_reviews',(select count(*)::int from public.orders where payment_review_required),",
  " 'open_high_risk',(select count(*)::int from public.affiliate_risk_flags where severity in ('high','critical') and review_status in ('open','under_review','appealed')),",
  " 'payout_batch_status_counts',(select coalesce(jsonb_object_agg(status,count),'{}'::jsonb) from (select status,count(*)::int count from public.affiliate_payout_batches group by status) b),",
  " 'payout_batches_without_transfer',(select count(*)::int from public.affiliate_payout_batches where transfer_reference is null),",
  " 'actual_payout_ledger_entries',(select count(*)::int from public.affiliate_commission_ledger where transaction_type='payout'),",
  " 'reservation_net',(select coalesce(sum(amount_minor),0) from public.affiliate_commission_ledger where transaction_type in ('payout_reservation','payout_release')),",
  " 'approved_policies',(select count(*)::int from public.affiliate_release_policies where status='approved' and effective_at<=now() and (expires_at is null or expires_at>now())),",
  " 'return_hold_days',(select commission_return_hold_days from public.affiliate_program_settings where id)",
  ") as staging_smoke",
].join(' ');
const dbResult = cliJson(['db', 'query', '--linked', '--project-ref', ref, '--output-format', 'json', sql]);
const db = dbResult.rows && dbResult.rows[0] && dbResult.rows[0].staging_smoke;
if (!db) throw new Error('STAGING_READ_ONLY_QUERY_INVALID');

const apiKeysRaw = execFileSync('supabase', ['projects', 'api-keys', '--project-ref', ref, '--output', 'json'],
  {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
const apiKeysStart = apiKeysRaw.indexOf('[');
if (apiKeysStart < 0) throw new Error('STAGING_ANON_KEY_UNAVAILABLE');
const apiKeys = JSON.parse(apiKeysRaw.slice(apiKeysStart));
const anonKey = apiKeys.find(key => key.name === 'anon' || key.id === 'anon')?.api_key;
if (!anonKey) throw new Error('STAGING_ANON_KEY_UNAVAILABLE');
const rpc = await fetch('https://' + ref + '.supabase.co/rest/v1/rpc/affiliate_public_status', {
  method: 'POST',
  headers: {apikey: anonKey, authorization: 'Bearer ' + anonKey, 'content-type': 'application/json'},
  body: '{}', redirect: 'error', signal: AbortSignal.timeout(15_000),
});
await rpc.body?.cancel();

const schedules = db.schedules || [];
const scheduleMap = Object.fromEntries(schedules.map(row => [row.job_name, row]));
const passed = migrationsMatch && rpc.status === 200
  && ['welmes-affiliate-staging-worker', 'welmes-affiliate-staging-monitor'].every(name => scheduleMap[name]?.active === true)
  && Number(db.worker?.consecutive_failures) === 0 && Number(db.worker?.due_count) === 0
  && Number(db.worker?.exhausted_count) === 0 && Number(db.worker?.batch_mismatch_count) === 0
  && Number(db.open_alerts) === 0 && Number(db.undelivered_alerts) === 0
  && Object.entries(db.queue_status_counts || {}).every(([status, count]) => status === 'processed' || Number(count) === 0)
  && Number(db.open_high_risk) === 0 && Number(db.pending_refund_reviews) === 0 && Number(db.fulfilment_reviews) === 0
  && Object.entries(db.payout_batch_status_counts || {}).every(([status, count]) => status === 'failed' || Number(count) === 0)
  && Number(db.payout_batches_without_transfer) === Object.values(db.payout_batch_status_counts || {}).reduce((sum, count) => sum + Number(count), 0)
  && Number(db.actual_payout_ledger_entries) === 0 && Number(db.reservation_net) === 0;

const artifact = {
  observed_at: new Date().toISOString(),
  scope: 'read-only staging smoke; no database or product state mutations',
  target: {supabase_project_ref: ref, staging_url: stagingUrl, production_used: false},
  passed,
  migrations: {local_count: localMigrations.length, remote_count: remoteMigrations.length,
    latest_local: localMigrations.at(-1), latest_remote: remoteMigrations.at(-1)?.remote,
    all_versions_match: migrationsMatch},
  public_affiliate_status_rpc: {http_status: rpc.status, passed: rpc.status === 200},
  staging: db,
  interpretation: {
    unacknowledged_deliveries: 'historical receipt markers; prior evidence records matching Gmail receipts; no new alert mutation was performed',
    payout_evidence: 'rollback-only and failed reconciliation states are not real payout evidence',
  },
  admin_browser_smoke: adminBrowserSmoke,
};
await fs.mkdir(path.dirname(output), {recursive: true});
await fs.writeFile(output, JSON.stringify(artifact, null, 2) + '\n');
const unprocessed = Object.entries(db.queue_status_counts || {}).filter(([status]) => status !== 'processed')
  .reduce((sum, [, count]) => sum + Number(count), 0);
console.log(JSON.stringify({artifact: path.relative(root, output), passed, migrations: localMigrations.length,
  public_rpc_status: rpc.status, worker_active: scheduleMap['welmes-affiliate-staging-worker']?.active === true,
  monitor_active: scheduleMap['welmes-affiliate-staging-monitor']?.active === true,
  unprocessed, open_alerts: db.open_alerts, undelivered_alerts: db.undelivered_alerts,
  open_high_risk: db.open_high_risk, pending_refund_reviews: db.pending_refund_reviews,
  payout_batch_status_counts: db.payout_batch_status_counts, actual_payout_ledger_entries: db.actual_payout_ledger_entries}));
if (!passed) process.exitCode = 1;
