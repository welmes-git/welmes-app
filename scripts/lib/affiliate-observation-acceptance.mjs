const HEALTH_SAMPLE_GAP_MS = 90_000;
const SCHEDULE_GAP_MS = 7 * 60_000;
const SCHEDULE_PERIOD_MS = 5 * 60_000;

function maxGap(values, field, start, end) {
  const times = [start, ...values.map(value => Date.parse(value[field])).filter(time => Number.isFinite(time) && time >= start && time <= end), end].sort((a, b) => a - b);
  return times.slice(1).reduce((max, time, index) => Math.max(max, time - times[index]), 0);
}

function healthy(sample) {
  const health = sample.worker;
  const age = Date.parse(sample.observed_at) - Date.parse(health?.last_success_at);
  return Number.isFinite(age) && age >= -5_000 && age <= 15 * 60_000
    && Number(health.consecutive_failures) === 0
    && Number(health.due_count) === 0
    && Number(health.exhausted_count) === 0
    && Number(health.batch_mismatch_count) === 0
    && Number(sample.open_alerts) === 0
    && Number(sample.undelivered_alerts) === 0
    && Number(sample.new_unacknowledged_alerts ?? sample.unacknowledged_alerts) === 0;
}

// pg_net responses expire on the server. Keep one local record per request/run,
// replacing an in-progress run with its eventual terminal result.
export function mergeAffiliateObservationRecords(previous = {}, incoming = {}) {
  return Object.fromEntries(['schedule_runs', 'worker_runs', 'http_results'].map(kind => {
    const merged = new Map();
    for (const row of [...(previous[kind] || []), ...(incoming[kind] || [])]) {
      const key = row.id ?? row.runid ?? (kind === 'schedule_runs' ? String(row.job_name) + ':' + String(row.start_time) : kind === 'worker_runs' ? row.started_at : row.created);
      if (key == null) throw new Error('OBSERVATION_RECORD_ID_REQUIRED');
      merged.set(String(key), row);
    }
    return [kind, [...merged.values()]];
  }));
}

export function evaluateAffiliateObservation({startedAt, finishedAt, requestedWindowSeconds = 86_400, snapshots = [], records = {}, mode = '24h'}) {
  const start = Date.parse(startedAt), finish = Date.parse(finishedAt);
  const validWindow = Number.isFinite(start) && Number.isFinite(finish) && finish >= start
    && ['24h', 'three-runs'].includes(mode) && (mode === 'three-runs' || requestedWindowSeconds === 86_400);
  const actualSeconds = validWindow ? (finish - start) / 1000 : 0;
  const windowEnd = mode === 'three-runs' ? finish : Math.min(finish, start + requestedWindowSeconds * 1000);
  const scheduleRuns = records.schedule_runs || [], workerRuns = records.worker_runs || [], httpResults = records.http_results || [];
  const workerSchedules = scheduleRuns.filter(run => run.job_name === 'welmes-affiliate-staging-worker');
  const monitorSchedules = scheduleRuns.filter(run => run.job_name === 'welmes-affiliate-staging-monitor');
  const successfulWorkerRuns = workerRuns.filter(run => run.source === 'supabase_cron' && run.status === 'succeeded');
  const expectedRuns = mode === 'three-runs' ? 3 : 288;
  const completed = validWindow && (mode === 'three-runs' ? successfulWorkerRuns.length >= expectedRuns : actualSeconds >= requestedWindowSeconds);
  const unhealthySamples = snapshots.filter(sample => !healthy(sample)).length;
  const pendingScheduleStates = new Set(['starting', 'running', 'connecting', 'sending', 'receiving']);
  const failures = [];
  if (!validWindow) failures.push('INVALID_OBSERVATION_WINDOW');
  if (!completed) failures.push('OBSERVATION_WINDOW_INCOMPLETE');
  if (workerSchedules.length < expectedRuns) failures.push('WORKER_SCHEDULE_COVERAGE_SHORT');
  if (monitorSchedules.length < expectedRuns) failures.push('MONITOR_SCHEDULE_COVERAGE_SHORT');
  if (successfulWorkerRuns.length < expectedRuns) failures.push('WORKER_RUN_COVERAGE_SHORT');
  if (scheduleRuns.some(run => run.status !== 'succeeded' && !pendingScheduleStates.has(run.status))) failures.push('SCHEDULE_RUN_FAILED');
  if (workerRuns.some(run => run.source === 'supabase_cron' && !['succeeded', 'running'].includes(run.status))) failures.push('WORKER_RUN_FAILED');
  if (completed && (scheduleRuns.some(run => run.status !== 'succeeded') || workerRuns.some(run => run.status !== 'succeeded'))) failures.push('SCHEDULE_RUN_INCOMPLETE');
  if (httpResults.some(result => result.timed_out || Number(result.status) !== 200)) failures.push('SCHEDULE_HTTP_FAILED');
  if (httpResults.length < scheduleRuns.length) failures.push('SCHEDULE_HTTP_COVERAGE_SHORT');
  const workerGap = maxGap(workerSchedules, 'start_time', start, windowEnd);
  const monitorGap = maxGap(monitorSchedules, 'start_time', start, windowEnd);
  const sampleGap = maxGap(snapshots, 'observed_at', start, finish);
  if (workerGap > SCHEDULE_GAP_MS || monitorGap > SCHEDULE_GAP_MS) failures.push('SCHEDULE_GAP_EXCEEDED');
  if (sampleGap > HEALTH_SAMPLE_GAP_MS) failures.push('HEALTH_SAMPLE_GAP_EXCEEDED');
  if (unhealthySamples) failures.push('UNHEALTHY_HEALTH_OR_ALERT_SAMPLE');
  if (!snapshots.length || !healthy(snapshots.at(-1))) failures.push('FINAL_HEALTH_OR_ALERT_STATE_UNHEALTHY');
  return {completed, passed: completed && failures.length === 0, started_at: startedAt, finished_at: finishedAt,
    requested_window_seconds: requestedWindowSeconds, observed_window_seconds: Math.floor(actualSeconds),
    scheduled_successes: successfulWorkerRuns.length, historical_unacknowledged_alerts_at_start: snapshots[0]?.historical_unacknowledged_alerts ?? null,
    worker_schedule_runs: workerSchedules.length, monitor_schedule_runs: monitorSchedules.length, schedule_http_responses: httpResults.length,
    unhealthy_sample_count: unhealthySamples, max_health_sample_gap_ms: sampleGap,
    max_worker_schedule_gap_ms: workerGap, max_monitor_schedule_gap_ms: monitorGap, failure_reasons: failures};
}
