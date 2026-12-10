import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateAffiliateObservation,mergeAffiliateObservationRecords} from '../scripts/lib/affiliate-observation-acceptance.mjs';

const start = '2026-12-08T00:00:00.000Z';
const end = '2026-12-09T00:00:00.000Z';
const health = {last_success_at: '2026-12-08T23:55:00.000Z', consecutive_failures: 0, due_count: 0, exhausted_count: 0, batch_mismatch_count: 0};
const snapshots = [{observed_at: '2026-12-08T23:55:30.000Z', worker: health, open_alerts: 0, undelivered_alerts: 0,
  historical_unacknowledged_alerts: 11, new_unacknowledged_alerts: 0}];
const denseSnapshots = Array.from({length: 2881}, (_, index) => {
  const observed_at = new Date(Date.parse(start) + index * 30_000).toISOString();
  return {...snapshots[0], observed_at, worker: {...health, last_success_at: observed_at}};
});

function records({workerCount = 288, monitorCount = 288, workerStatus = 'succeeded', httpStatus = 200} = {}) {
  const schedule_runs = [];
  const worker_runs = [];
  const http_results = [];
  for (let i = 0; i < workerCount; i++) {
    const time = new Date(Date.parse(start) + (i + 1) * 5 * 60_000).toISOString();
    schedule_runs.push({job_name: 'welmes-affiliate-staging-worker', status: 'succeeded', start_time: time});
    worker_runs.push({source: 'supabase_cron', status: i === workerCount - 1 ? workerStatus : 'succeeded', started_at: time});
    http_results.push({status: httpStatus, timed_out: false});
  }
  for (let i = 0; i < monitorCount; i++) {
    const time = new Date(Date.parse(start) + (i + 1) * 5 * 60_000 + 120_000).toISOString();
    schedule_runs.push({job_name: 'welmes-affiliate-staging-monitor', status: 'succeeded', start_time: time});
    http_results.push({status: 200, timed_out: false});
  }
  return {schedule_runs, worker_runs, http_results};
}

test('24-hour acceptance requires elapsed time and complete worker/monitor/HTTP coverage', () => {
  const result = evaluateAffiliateObservation({startedAt: start, finishedAt: end, snapshots: denseSnapshots, records: records()});
  assert.equal(result.completed, true);
  assert.equal(result.passed, true);
  assert.equal(result.worker_schedule_runs, 288);
  assert.equal(result.monitor_schedule_runs, 288);
});

test('three successful worker runs cannot pass a 24-hour observation', () => {
  const short = records({workerCount: 3, monitorCount: 3});
  const result = evaluateAffiliateObservation({startedAt: start, finishedAt: '2026-12-08T00:16:00.000Z', snapshots, records: short});
  assert.equal(result.completed, false);
  assert.equal(result.passed, false);
  assert.ok(result.failure_reasons.includes('OBSERVATION_WINDOW_INCOMPLETE'));
});

test('an unhealthy sample or failed scheduled HTTP response rejects the window', () => {
  const sampledUnhealthy = denseSnapshots.map((sample, index) => index === denseSnapshots.length - 1 ? {...sample, open_alerts: 1} : sample);
  const result = evaluateAffiliateObservation({startedAt: start, finishedAt: end, snapshots: sampledUnhealthy, records: records({httpStatus: 503})});
  assert.equal(result.passed, false);
  assert.ok(result.failure_reasons.includes('UNHEALTHY_HEALTH_OR_ALERT_SAMPLE'));
  assert.ok(result.failure_reasons.includes('SCHEDULE_HTTP_FAILED'));
});

test('a single late health sample cannot certify an entire day', () => {
  const result = evaluateAffiliateObservation({startedAt: start, finishedAt: end, snapshots, records: records()});
  assert.equal(result.passed, false);
  assert.ok(result.failure_reasons.includes('HEALTH_SAMPLE_GAP_EXCEEDED'));
});

test('server response expiry does not remove stored evidence and a running schedule updates once', () => {
  const first = mergeAffiliateObservationRecords({}, {schedule_runs: [{id: 1, status: 'running'}], http_results: [{id: 'http-1', status: 200}]});
  const next = mergeAffiliateObservationRecords(first, {schedule_runs: [{id: 1, status: 'succeeded'}], http_results: [{id: 'http-2', status: 200}]});
  assert.equal(next.schedule_runs.length, 1);
  assert.equal(next.schedule_runs[0].status, 'succeeded');
  assert.deepEqual(next.http_results.map(row => row.id), ['http-1', 'http-2']);
});

test('a currently running scheduled job counts as coverage without creating a false schedule gap', () => {
  const partial = records({workerCount: 3, monitorCount: 3});
  partial.schedule_runs[2] = {...partial.schedule_runs[2], status: 'running'};
  const result = evaluateAffiliateObservation({startedAt: start, finishedAt: '2026-12-08T00:16:00.000Z', snapshots, records: partial});
  assert.equal(result.completed, false);
  assert.ok(!result.failure_reasons.includes('SCHEDULE_GAP_EXCEEDED'));
  assert.ok(result.failure_reasons.includes('OBSERVATION_WINDOW_INCOMPLETE'));
});

test('historical receipt gaps are recorded as baseline while new unacknowledged alerts fail the window', () => {
  const result = evaluateAffiliateObservation({startedAt: start, finishedAt: end, snapshots: denseSnapshots, records: records()});
  assert.equal(result.passed, true);
  assert.equal(result.historical_unacknowledged_alerts_at_start, 11);
  const newAlert = denseSnapshots.map((sample, index) => index === denseSnapshots.length - 1 ? {...sample, new_unacknowledged_alerts: 1} : sample);
  const failed = evaluateAffiliateObservation({startedAt: start, finishedAt: end, snapshots: newAlert, records: records()});
  assert.equal(failed.passed, false);
  assert.ok(failed.failure_reasons.includes('UNHEALTHY_HEALTH_OR_ALERT_SAMPLE'));
});

test('missing schedule runs and observation sampling gaps are explicit failures', () => {
  const result = evaluateAffiliateObservation({startedAt: start, finishedAt: end, snapshots: [
    snapshots[0], {...snapshots[0], observed_at: '2026-12-08T23:58:00.000Z'},
  ], records: records({workerCount: 287, monitorCount: 287})});
  assert.equal(result.passed, false);
  assert.ok(result.failure_reasons.includes('WORKER_SCHEDULE_COVERAGE_SHORT'));
  assert.ok(result.failure_reasons.includes('HEALTH_SAMPLE_GAP_EXCEEDED'));
});
