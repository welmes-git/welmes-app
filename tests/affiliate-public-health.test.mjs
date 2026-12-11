import test from 'node:test';
import assert from 'node:assert/strict';
import {affiliatePublicHealth} from '../server/affiliate-public-health.mjs';

const now = () => Date.parse('2026-12-11T14:00:00Z');
const worker = {last_success_at: '2026-12-11T13:59:00Z', consecutive_failures: 0,
  exhausted_count: 0, batch_mismatch_count: 0, oldest_due_at: null, private_customer: 'NEVER-RETURN'};
const integrity = Object.fromEntries(['pending_verified_referrals', 'missing_accruals', 'duplicate_accruals',
  'refund_net_mismatches', 'unprocessed_webhooks', 'failed_payouts', 'stalled_payouts', 'paid_ledger_mismatches'].map(k => [k, 0]));
const setup = (h = worker, i = integrity, auth = true) => ({now, authHealth: async () => auth,
  rpc: async name => ({data: name === 'affiliate_worker_health' ? h : i})});
const request = () => new Request('https://example.test/health');

test('public monitor exposes only boolean health and cannot execute worker operations', async () => {
  const called = [];
  const options = setup();
  const original = options.rpc;
  options.rpc = name => {called.push(name); return original(name);};
  const r = await affiliatePublicHealth(request(), options);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), {healthy: true});
  assert.deepEqual(called.sort(), ['affiliate_integrity_health', 'affiliate_worker_health']);
  assert.equal(r.headers.get('cache-control'), 'no-store');
});
test('stale heartbeats, financial anomalies, missing fields and auth outages fail closed', async () => {
  for (const opts of [setup({...worker, last_success_at: '2026-12-11T13:00:00Z'}),
    setup(worker, {...integrity, duplicate_accruals: 1}), setup(worker, {}), setup(worker, integrity, false)]) {
    const r = await affiliatePublicHealth(request(), opts);
    assert.equal(r.status, 503); assert.deepEqual(await r.json(), {healthy: false});
  }
});
test('synthetic verdict can affect only the explicitly bound isolated Staging project', async () => {
  const staging = await affiliatePublicHealth(request(), {...setup(), stagingDrill: true, projectRef: 'zkzxrpfmoskwhitkaudu'});
  assert.equal(staging.status, 503);
  const production = await affiliatePublicHealth(request(), {...setup(), stagingDrill: true, projectRef: 'thookpcnwjbtjoiyzesh'});
  assert.equal(production.status, 200);
});
test('transport errors and disallowed methods never leak private details or run mutations', async () => {
  const failed = await affiliatePublicHealth(request(), {...setup(), rpc: () => {throw Error('PRIVATE-SECRET');}});
  assert.equal(await failed.text(), '{"healthy":false}');
  const denied = await affiliatePublicHealth(new Request('https://example.test', {method: 'POST'}), {
    rpc: () => {throw Error('must not run');}, authHealth: () => {throw Error('must not run');},
  });
  assert.equal(denied.status, 405); assert.equal(denied.headers.get('allow'), 'GET');
});
