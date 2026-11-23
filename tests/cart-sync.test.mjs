import test from 'node:test';
import assert from 'node:assert/strict';
import { canEditCart, createCartSync } from '../src/lib/cartSync.ts';

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const lines = [{ id: 228, quantity: 1 }, { id: 5971, quantity: 1 }];

test('adding during restore or a failed read cannot hide existing saved lines', async () => {
  const sync = createCartSync();
  const load = deferred();
  const state = { authLoading: false, cartLoading: true, cartError: false };
  let local = [];
  const add = () => {
    if (!canEditCart(state)) return false;
    sync.invalidate();
    local = [...local, { id: 5996, quantity: 1 }];
    return true;
  };
  const read = sync.restore(() => load.promise, value => { local = value; state.cartLoading = false; }, () => true, () => assert.fail());
  assert.equal(add(), false);
  load.resolve(lines);
  await read;
  assert.equal(add(), true);
  assert.deepEqual(local.map(line => line.id), [228, 5971, 5996]);
  state.cartError = true;
  assert.equal(add(), false);
  state.cartError = false;
  state.authLoading = true;
  assert.equal(add(), false);
  assert.equal(local.length, 3);
});

test('parallel session restores in two tabs never change server cart contents', async () => {
  const server = structuredClone(lines);
  const tabA = createCartSync();
  const tabB = createCartSync();
  let localA = [];
  let localB = [];
  const load = async () => structuredClone(server);
  const failed = () => assert.fail('restore should succeed');
  await Promise.all([
    tabA.restore(load, value => { localA = value; }, () => true, failed),
    tabA.restore(load, value => { localA = value; }, () => true, failed),
    tabB.restore(load, value => { localB = value; }, () => true, failed),
  ]);
  assert.deepEqual(localA, lines);
  assert.deepEqual(localB, lines);
  assert.deepEqual(server, lines);
});

test('failed server reads preserve the visible cart and report a retryable error', async () => {
  const sync = createCartSync();
  let local = lines;
  let failures = 0;
  await sync.restore(async () => { throw Error('network unavailable'); }, value => { local = value; }, () => true, () => { failures++; });
  assert.equal(local, lines);
  assert.equal(failures, 1);
  await sync.restore(async () => [...lines, { id: 5996, quantity: 1 }], value => { local = value; }, () => true, () => assert.fail());
  assert.equal(local.length, 3);
});

test('an older session read cannot replace a newer restore or a buyer edit', async () => {
  const sync = createCartSync();
  const first = deferred();
  let local = [];
  const stale = sync.restore(() => first.promise, value => { local = value; }, () => true, () => assert.fail());
  await Promise.resolve();
  await sync.restore(async () => lines, value => { local = value; }, () => true, () => assert.fail());
  first.resolve([]);
  await stale;
  assert.deepEqual(local, lines);

  const pending = deferred();
  const read = sync.restore(() => pending.promise, value => { local = value; }, () => true, () => assert.fail());
  await Promise.resolve();
  sync.invalidate();
  local = [...lines, { id: 5996, quantity: 1 }];
  pending.resolve([]);
  await read;
  assert.equal(local.length, 3);
});

test('explicit edits are serialized and a reload waits for pending writes', async () => {
  const sync = createCartSync();
  const hold = deferred();
  const operations = [];
  let quantity = 1;
  let restored;
  const first = sync.write(async () => { operations.push('first'); await hold.promise; quantity = 2; }, () => true);
  const second = sync.write(async () => { operations.push('second'); quantity = 3; }, () => true);
  const read = sync.restore(async () => { operations.push('read'); return quantity; }, value => { restored = value; }, () => true, () => assert.fail());
  await Promise.resolve();
  assert.deepEqual(operations, ['first']);
  hold.resolve();
  await Promise.all([first, second, read]);
  assert.deepEqual(operations, ['first', 'second', 'read']);
  assert.equal(restored, 3);
});

test('account changes discard stale reads and queued writes; failed saves do not block a retry', async () => {
  const sync = createCartSync();
  let identity = 'buyer-a';
  const held = deferred();
  const ownerA = () => identity === 'buyer-a';
  let committed = false;
  const read = sync.restore(() => held.promise, () => { committed = true; }, ownerA, () => assert.fail());
  await Promise.resolve();
  identity = 'buyer-b';
  held.resolve(lines);
  await read;
  assert.equal(committed, false);
  let writes = 0;
  await sync.write(async () => { writes++; }, ownerA);
  assert.equal(writes, 0);
  await assert.rejects(sync.write(async () => { throw Error('save failed'); }, () => true), /save failed/);
  await sync.write(async () => { writes++; }, () => true);
  assert.equal(writes, 1);
});
