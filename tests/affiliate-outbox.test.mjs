import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/affiliate-outbox.ts';

test('affiliate outbox worker requires the configured cron bearer secret before database access', async () => {
  const original = process.env.CRON_SECRET;
  delete process.env.CRON_SECRET;
  try {
    const unavailable = await handler(new Request('https://welmes.test/api/affiliate-outbox'));
    assert.equal(unavailable.status, 503);

    process.env.CRON_SECRET = 'test-only-cron-secret';
    const unauthorized = await handler(new Request('https://welmes.test/api/affiliate-outbox', {
      headers: { authorization: 'Bearer incorrect' },
    }));
    assert.equal(unauthorized.status, 401);
    assert.deepEqual(await unauthorized.json(), { code: 'UNAUTHORIZED' });
  } finally {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  }
});
