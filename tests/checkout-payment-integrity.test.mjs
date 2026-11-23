// Regression tests for the checks that did not exist when the browser owned the
// payment flow: nothing verified the captured amount, the currency, or that the
// capture belonged to the order being fulfilled.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

import {
  PAYPAL_CURRENCIES,
  FALLBACK_RATES,
  currencyDecimals,
  resolveChargeCurrency,
  fetchRates,
  parseOrderRequest,
  verifyCapture,
  classifyError,
} from '../server/payments.mjs';

const captureBody = ({ amount, currency = 'USD', status = 'COMPLETED', customId = 'ORD-20260922-AB12C' }) => ({
  id: 'PAYPAL-ORDER-1',
  purchase_units: [{
    custom_id: customId,
    payments: { captures: [{ id: 'CAP-1', status, amount: { value: String(amount), currency_code: currency } }] },
  }],
});

const expected = { amount: 123.45, currency: 'USD', orderId: 'ORD-20260922-AB12C' };

test('settlement is JPY only', () => {
  // Goods are sourced in JPY and the PayPal balance is JPY, so charging a buyer
  // in their own currency meant PayPal converting back and taking a spread out of
  // every order. Display currency is a separate concern (CurrencyContext).
  assert.deepEqual(PAYPAL_CURRENCIES, ['JPY']);
});

test('every requested currency resolves to the settlement currency', () => {
  for (const requested of ['USD', 'EUR', 'GBP', 'SGD', 'AUD', 'KRW', 'CNY', 'jpy', '', undefined, null]) {
    assert.equal(resolveChargeCurrency(requested), 'JPY', `${requested} must settle as JPY`);
  }
});

test('JPY is zero-decimal — PayPal rejects "100.00" for yen', () => {
  assert.equal(currencyDecimals('JPY'), 0);
  assert.equal(currencyDecimals('KRW'), 0);
  assert.equal(currencyDecimals('CNY'), 0);
  assert.equal(currencyDecimals('USD'), 2);
  assert.equal(currencyDecimals('EUR'), 2);
});

test('fallback rates still cover every display currency', () => {
  // Settlement no longer needs them, but the storefront prices every currency in
  // CURRENCIES, and a missing entry would render a price of zero.
  for (const code of ['JPY', 'USD', 'EUR', 'GBP', 'CNY', 'KRW', 'SGD', 'AUD']) {
    assert.ok(FALLBACK_RATES[code] > 0, `${code} needs a fallback rate`);
  }
  assert.equal(FALLBACK_RATES.JPY, 1, 'JPY is the base');
});

test('fx fallback is reported as stale instead of silently charging an old rate', async () => {
  const failing = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const stale = await fetchRates(failing);
  assert.equal(stale.stale, true);
  assert.deepEqual(stale.rates, FALLBACK_RATES);

  const live = await fetchRates(async () => ({ ok: true, json: async () => ({ rates: { USD: 0.007 } }) }));
  assert.equal(live.stale, false);
  assert.equal(live.rates.USD, 0.007);
  assert.equal(live.rates.JPY, 1, 'JPY base must always be present');
});

test('order requests carry ids and quantities only — never prices', () => {
  const parsed = parseOrderRequest({
    items: [{ product_id: 7, quantity: 2, set_option_id: 'SET-A', wholesalePrice: 1 }],
    shipping: {
      company: 'ACME', recipient: 'Kim', phone: '+82-10-0000-0000',
      addressLine1: '1 Teheran-ro', city: 'Seoul', zipCode: '06236', country: 'South Korea',
    },
    subtotal: 1, vat: 0, total: 1, // forged money fields must be dropped
  });
  assert.deepEqual(parsed.items, [{ product_id: 7, quantity: 2, set_option_id: 'SET-A' }]);
  assert.equal('subtotal' in parsed, false);
  assert.equal('total' in parsed, false);
});

test('PayPal preserves the quoted destination tax for domestic and export addresses', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create table products(id int primary key, status text, set_options jsonb, wholesale_price numeric);
      insert into products values(7, 'active', '[]', 10000);
      create table tax_rules(id int primary key, active boolean, effective_from date, ship_to text,
        priority int, rate numeric, mode text, note_key text);
      insert into tax_rules values
        (1, true, '2020-01-01', 'JP', 1, 0.10, 'domestic_vat', 'domestic'),
        (2, true, '2020-01-01', null, 2, 0, 'export_exempt', 'export');
    `);
    const sql = await fs.readFile(new URL('../supabase/migrations/20261019_smily_order_price_rules.sql', import.meta.url), 'utf8');
    const priceOrder = sql.match(/CREATE OR REPLACE FUNCTION public\._price_order_before_smily[\s\S]*?\$function\$;/)?.[0];
    assert.ok(priceOrder, 'the destination pricing implementation must exist');
    await db.exec(priceOrder);

    const items = [{ product_id: 7, quantity: 1 }];
    for (const [countryCode, country, tax] of [['JP', 'Japan', 1000], ['KR', 'South Korea', 0], ['US', 'United States', 0]]) {
      const shipping = { company: 'ACME', recipient: 'Buyer', phone: '+81', addressLine1: '1 Test Street', city: 'Test City', zipCode: '10000', countryCode, country };
      const parsed = parseOrderRequest({ items, shipping });
      const quote = async (address) => (await db.query('select _price_order_before_smily($1, $2) as quote', [JSON.stringify(items), JSON.stringify(address)])).rows[0].quote;
      const displayed = await quote(shipping);
      const paypal = await quote(parsed.shipping);
      assert.equal(displayed.tax, tax);
      assert.equal(paypal.tax, displayed.tax, `${countryCode} PayPal tax must match checkout`);
      assert.equal(paypal.total, displayed.total);
      assert.equal(paypal.ship_to, countryCode);
    }
  } finally {
    await db.close();
  }
});

test('destination codes are normalized and malformed codes are rejected', () => {
  const items = [{ product_id: 7, quantity: 1 }];
  const shipping = { company: 'ACME', recipient: 'Buyer', phone: '+81', addressLine1: '1 Test Street', city: 'Test City', zipCode: '10000', country: 'Japan' };
  assert.equal(parseOrderRequest({ items, shipping: { ...shipping, countryCode: ' jp ' } }).shipping.countryCode, 'JP');
  assert.equal(parseOrderRequest({ items, shipping }).shipping.country, 'Japan', 'legacy requests without a code keep their address');
  for (const countryCode of ['JPN', 'J1', 'JP<script>', {}, 12]) {
    assert.throws(() => parseOrderRequest({ items, shipping: { ...shipping, countryCode } }), /INVALID_SHIPPING/);
  }
});

test('malformed carts and addresses are rejected before reaching the database', () => {
  const shipping = {
    company: 'ACME', recipient: 'Kim', phone: '+82', addressLine1: 'a',
    city: 'Seoul', zipCode: '06236', country: 'South Korea',
  };
  assert.throws(() => parseOrderRequest({ items: [], shipping }), /EMPTY_CART/);
  assert.throws(() => parseOrderRequest({ items: [{ product_id: 1, quantity: 0 }], shipping }), /INVALID_QUANTITY/);
  assert.throws(() => parseOrderRequest({ items: [{ product_id: 1, quantity: 10001 }], shipping }), /INVALID_QUANTITY/);
  assert.throws(() => parseOrderRequest({ items: [{ product_id: 1.5, quantity: 1 }], shipping }), /INVALID_PRODUCT_ID/);
  assert.throws(() => parseOrderRequest({ items: [{ product_id: 1, quantity: 1 }] }), /INVALID_SHIPPING/);
  assert.throws(
    () => parseOrderRequest({ items: [{ product_id: 1, quantity: 1 }], shipping: { ...shipping, city: ' ' } }),
    /INVALID_SHIPPING/,
  );
  assert.throws(
    () => parseOrderRequest({ items: Array.from({ length: 201 }, () => ({ product_id: 1, quantity: 1 })), shipping }),
    /TOO_MANY_LINES/,
  );
});

test('a capture for the full quoted amount in the quoted currency passes', () => {
  const result = verifyCapture(captureBody({ amount: '123.45' }), expected);
  assert.equal(result.ok, true);
  assert.equal(result.captureId, 'CAP-1');
  assert.equal(result.paidAmount, 123.45);
  assert.equal(result.paidCurrency, 'USD');
});

test('underpayment is a failed payment, not a discount', () => {
  // This is the exact attack the old client-side flow allowed: edit the amount
  // in the browser, pay one cent, receive the goods.
  const underpaid = verifyCapture(captureBody({ amount: '0.01' }), expected);
  assert.equal(underpaid.ok, false);
  assert.match(underpaid.reason, /AMOUNT_MISMATCH/);

  const short = verifyCapture(captureBody({ amount: '123.44' }), expected);
  assert.equal(short.ok, false, 'a one-cent shortfall must still fail');
  assert.match(short.reason, /AMOUNT_MISMATCH/);
});

test('overpayment and wrong currency are rejected too', () => {
  const over = verifyCapture(captureBody({ amount: '200.00' }), expected);
  assert.equal(over.ok, false);
  assert.match(over.reason, /AMOUNT_MISMATCH/);

  // 123.45 JPY is worth far less than 123.45 USD
  const wrongCurrency = verifyCapture(captureBody({ amount: '123.45', currency: 'JPY' }), expected);
  assert.equal(wrongCurrency.ok, false);
  assert.match(wrongCurrency.reason, /CURRENCY_MISMATCH/);
});

test('a capture belonging to another order cannot be replayed onto this one', () => {
  const foreign = verifyCapture(captureBody({ amount: '123.45', customId: 'ORD-20260922-ZZZZZ' }), expected);
  assert.equal(foreign.ok, false);
  assert.match(foreign.reason, /ORDER_MISMATCH/);
});

test('a capture without our order reference cannot establish payment for this order', () => {
  for (const customId of [null, '']) {
    const missing = verifyCapture(captureBody({ amount: '123.45', customId }), expected);
    assert.equal(missing.ok, false);
    assert.match(missing.reason, /ORDER_MISMATCH/);
  }
  const withoutField = captureBody({ amount: '123.45' });
  delete withoutField.purchase_units[0].custom_id;
  assert.equal(verifyCapture(withoutField, expected).ok, false);
});

test('only COMPLETED captures count as paid', () => {
  for (const status of ['PENDING', 'DECLINED', 'FAILED']) {
    const result = verifyCapture(captureBody({ amount: '123.45', status }), expected);
    assert.equal(result.ok, false, `${status} must not be treated as paid`);
    assert.match(result.reason, /CAPTURE_NOT_COMPLETED/);
  }
  const empty = verifyCapture({ purchase_units: [{}] }, expected);
  assert.equal(empty.ok, false);
  assert.equal(empty.reason, 'NO_CAPTURE_IN_RESPONSE');
});

test('JPY captures are compared without decimals', () => {
  const jpyExpected = { amount: 110000, currency: 'JPY', orderId: 'ORD-20260922-AB12C' };
  assert.equal(verifyCapture(captureBody({ amount: '110000', currency: 'JPY' }), jpyExpected).ok, true);
  assert.equal(verifyCapture(captureBody({ amount: '109999', currency: 'JPY' }), jpyExpected).ok, false);
});

test('errors map to buyer-facing codes with sane HTTP statuses', () => {
  assert.deepEqual(classifyError('INSUFFICIENT_STOCK:42'), { status: 409, code: 'INSUFFICIENT_STOCK' });
  assert.deepEqual(classifyError('PRODUCT_INACTIVE:9'), { status: 409, code: 'INSUFFICIENT_STOCK' });
  assert.deepEqual(classifyError('MEMBER_NOT_APPROVED'), { status: 403, code: 'MEMBER_NOT_APPROVED' });
  assert.deepEqual(classifyError('NOT_AUTHENTICATED'), { status: 401, code: 'NOT_AUTHENTICATED' });
  assert.deepEqual(classifyError('AMOUNT_MISMATCH:1!=2'), { status: 409, code: 'PAYMENT_VERIFICATION_FAILED' });
  assert.deepEqual(classifyError('something odd'), { status: 500, code: 'ORDER_FAILED' });
});
