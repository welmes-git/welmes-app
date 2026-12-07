const MAX_SAFE_MINOR = BigInt(Number.MAX_SAFE_INTEGER);

function toMinor(value, label) {
  if (typeof value !== 'bigint' || value < 0n || value > MAX_SAFE_MINOR) {
    throw new TypeError(`${label} must be a non-negative safe integer amount in minor units`);
  }
  return value;
}

function toRate(value) {
  if (!Number.isInteger(value) || value < 100 || value > 300) {
    throw new RangeError('rateBps must be an integer between 100 and 300');
  }
  return BigInt(value);
}

export function commissionTargetMinor({ eligibleNetMinor, refundedProductMinor = 0n, rateBps }) {
  const eligible = toMinor(eligibleNetMinor, 'eligibleNetMinor');
  const refunded = toMinor(refundedProductMinor, 'refundedProductMinor');
  const rate = toRate(rateBps);
  const remaining = eligible > refunded ? eligible - refunded : 0n;
  return remaining * rate / 10_000n;
}

export function commissionAdjustmentMinor({ previousNetMinor, eligibleNetMinor, refundedProductMinor = 0n, rateBps }) {
  if (typeof previousNetMinor !== 'bigint' || previousNetMinor < -MAX_SAFE_MINOR || previousNetMinor > MAX_SAFE_MINOR) {
    throw new TypeError('previousNetMinor must be a safe integer amount in minor units');
  }
  return commissionTargetMinor({ eligibleNetMinor, refundedProductMinor, rateBps }) - previousNetMinor;
}
