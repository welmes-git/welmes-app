import test from 'node:test';
import assert from 'node:assert/strict';
import { createCatalogCache, CatalogCacheInvalidatedError, catalogQueryKey } from '../src/lib/catalogCache.ts';

const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

test('public cache expires at five minutes, refreshes once, and bounds stale fallback', async () => {
  let time = 0;
  const c = createCatalogCache({ now: () => time });
  const key = 'list|1|anon|{}';
  await c.loadCached(key, async () => 'old');
  time = 299999;
  assert.equal(c.peekCached(key).value, 'old');
  time++;
  assert.equal(c.peekCached(key).hit, false);
  assert.equal(c.peekStaleCached(key).value, 'old');
  let calls = 0;
  const refresh = async () => { calls++; return 'new'; };
  assert.deepEqual(await Promise.all([c.loadCached(key, refresh), c.loadCached(key, refresh)]), ['new', 'new']);
  assert.equal(calls, 1);
  time += 3900000;
  assert.equal(c.peekStaleCached(key).hit, false);
});

test('member/admin values expire after thirty seconds and cannot use stale prices', async () => {
  let time = 0;
  const c = createCatalogCache({ now: () => time });
  for (const key of ['list|1|user1:approved:|{}', 'admin|1|user1:approved:a|{}']) {
    await c.loadCached(key, async () => ({ price: 200 }));
  }
  assert.equal(c.peekCached('list|1|user2:approved:|{}').hit, false);
  assert.equal(c.peekCached('list|1|anon|{}').hit, false);
  time = 30000;
  assert.equal(c.peekStaleCached('list|1|user1:approved:|{}').hit, false);
  assert.equal(c.peekCached('admin|1|user1:approved:a|{}').hit, false);
});

for (const failure of [false, true]) test(`invalidated ${failure ? 'failure' : 'success'} cannot delete new in-flight request`, async () => {
  const c = createCatalogCache();
  const old = deferred(), fresh = deferred();
  const p = c.loadCached('ids|1|anon|5', () => old.promise);
  const rejection = assert.rejects(p, failure ? /network/ : CatalogCacheInvalidatedError);
  await Promise.resolve();
  c.clearCatalogCache();
  const next = c.loadCached('ids|1|anon|5', () => fresh.promise);
  await Promise.resolve();
  failure ? old.reject(new Error('network')) : old.resolve('stale');
  await rejection;
  assert.equal(c.peekCached('ids|1|anon|5').hit, false);
  const shared = c.loadCached('ids|1|anon|5', async () => { throw Error('duplicate'); });
  fresh.resolve('current');
  assert.deepEqual(await Promise.all([next, shared]), ['current', 'current']);
  assert.equal(c.peekCached('ids|1|anon|5').value, 'current');
});

test('failed refresh preserves only public bounded fallback; capacity is bounded', async () => {
  let time = 0;
  const c = createCatalogCache({ now: () => time, capacity: 2 });
  await c.loadCached('list|1|anon|a', async () => 'a');
  time = 300000;
  await assert.rejects(c.loadCached('list|1|anon|a', async () => { throw Error('offline'); }));
  assert.equal(c.peekStaleCached('list|1|anon|a').value, 'a');
  await c.loadCached('b', async () => 'b');
  await c.loadCached('c', async () => 'c');
  assert.equal(c.peekStaleCached('list|1|anon|a').hit, false);
});

test('query sets normalize without changing search text or ordered values', () => {
  assert.equal(catalogQueryKey({ offset: 0, brands: ['B', 'A', 'B'], search: ' UV ' }), catalogQueryKey({ search: ' UV ', brands: ['A', 'B'], offset: 0 }));
  assert.notEqual(catalogQueryKey({ search: 'a b' }), catalogQueryKey({ search: 'ab' }));
  assert.equal(catalogQueryKey({ ids: [3, 1, 3] }), catalogQueryKey({ ids: [1, 3] }));
});
