import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {checkAffiliateWatchdog} from '../scripts/lib/affiliate-watchdog.mjs';

const target = 'https://zkzxrpfmoskwhitkaudu.supabase.co/functions/v1/affiliate-worker';
const env = {
  WELMES_AFFILIATE_WORKER_URL: target,
  WELMES_AFFILIATE_WORKER_SECRET: 'test-worker-secret',
  WELMES_STAGING_ANON_KEY: 'test-anon-key',
};
const healthyBody = {
  healthy: true,
  observed_at: '2026-12-09T06:00:00.000Z',
  last_success_at: '2026-12-09T05:59:00.000Z',
};
const response = (body, status = 200) => ({ok: status >= 200 && status < 300, status, json: async () => body});

test('watchdog accepts the staging health response schema and sends health credentials', async () => {
  const result = await checkAffiliateWatchdog({env, fetchImpl: async (url, init) => {
    assert.equal(url, target);
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.deepEqual(JSON.parse(init.body), {mode: 'health'});
    assert.equal(init.headers.authorization, 'Bearer test-anon-key');
    assert.equal(init.headers['x-worker-secret'], 'test-worker-secret');
    return response(healthyBody);
  }});
  assert.deepEqual(result, healthyBody);
});

for (const status of [401, 403]) {
  test(`watchdog reports a redacted HTTP ${status} error`, async () => {
    await assert.rejects(checkAffiliateWatchdog({env, fetchImpl: async () => response({}, status)}),
      error => error.code === `WATCHDOG_HTTP_${status}` && error.message === `WATCHDOG_HTTP_${status}`);
  });
}

test('watchdog maps a timed out request to a redacted timeout code', async () => {
  const timeout = new DOMException('private endpoint details', 'TimeoutError');
  await assert.rejects(checkAffiliateWatchdog({env, fetchImpl: async () => { throw timeout; }}),
    error => error.code === 'WATCHDOG_TIMEOUT' && error.message === 'WATCHDOG_TIMEOUT');
});

test('watchdog rejects an unhealthy worker response', async () => {
  await assert.rejects(checkAffiliateWatchdog({env, fetchImpl: async () => response({...healthyBody, healthy: false})}),
    error => error.code === 'WATCHDOG_UNHEALTHY');
});

test('watchdog rejects invalid target URLs before making a request', async () => {
  let requested = false;
  await assert.rejects(checkAffiliateWatchdog({env: {...env, WELMES_AFFILIATE_WORKER_URL: 'https://example.test/worker'},
    fetchImpl: async () => { requested = true; }}), error => error.code === 'WATCHDOG_TARGET_REJECTED');
  assert.equal(requested, false);
});

test('watchdog requires both staging credentials before making a request', async () => {
  let requested = false;
  await assert.rejects(checkAffiliateWatchdog({env: {...env, WELMES_STAGING_ANON_KEY: ''},
    fetchImpl: async () => { requested = true; }}), error => error.code === 'WATCHDOG_CONFIGURATION_REQUIRED');
  assert.equal(requested, false);
});

test('watchdog rejects missing or malformed health timestamps', async () => {
  for (const body of [
    {healthy: true, observed_at: healthyBody.observed_at},
    {...healthyBody, last_success_at: 'yesterday'},
    {...healthyBody, last_success_at: '2026-12-09'},
    {...healthyBody, healthy: 'true'},
  ]) {
    await assert.rejects(checkAffiliateWatchdog({env, fetchImpl: async () => response(body)}),
      error => error.code === 'WATCHDOG_RESPONSE_INVALID');
  }
});

test('watchdog hides transport error details', async () => {
  await assert.rejects(checkAffiliateWatchdog({env, fetchImpl: async () => { throw new Error('private token or URL'); }}),
    error => error.code === 'WATCHDOG_REQUEST_FAILED' && !error.message.includes('private'));
});

test('watchdog CLI exits non-zero and prints only a redacted error code', () => {
  const script = fileURLToPath(new URL('../scripts/affiliate-watchdog.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script], {encoding: 'utf8', env: {
    ...process.env,
    WELMES_AFFILIATE_WORKER_URL: target,
    WELMES_AFFILIATE_WORKER_SECRET: '',
    WELMES_STAGING_ANON_KEY: '',
  }});
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stderr), {healthy: false, error_code: 'WATCHDOG_CONFIGURATION_REQUIRED'});
  assert.equal(result.stdout.includes('test-worker-secret'), false);
  assert.equal(result.stderr.includes('test-anon-key'), false);
});
