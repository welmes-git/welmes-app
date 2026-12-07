import test from 'node:test';
import assert from 'node:assert/strict';
import { commissionAdjustmentMinor, commissionTargetMinor } from '../server/affiliate-commission.mjs';

test('commission is calculated with integer JPY and basis points', () => {
  assert.equal(commissionTargetMinor({ eligibleNetMinor: 10_000n, rateBps: 200 }), 200n);
});

test('partial refunds recalculate the target and return only the ledger delta', () => {
  const input = { eligibleNetMinor: 10_000n, refundedProductMinor: 3_000n, rateBps: 200 };
  assert.equal(commissionTargetMinor(input), 140n);
  assert.equal(commissionAdjustmentMinor({ ...input, previousNetMinor: 200n }), -60n);
  assert.equal(commissionAdjustmentMinor({ ...input, previousNetMinor: 140n }), 0n);
});

test('negative, unsafe and unsupported rate inputs fail closed', () => {
  assert.throws(() => commissionTargetMinor({ eligibleNetMinor: -1n, rateBps: 200 }));
  assert.throws(() => commissionTargetMinor({ eligibleNetMinor: 10_000n, rateBps: 301 }));
  assert.throws(() => commissionTargetMinor({ eligibleNetMinor: BigInt(Number.MAX_SAFE_INTEGER) + 1n, rateBps: 200 }));
});
