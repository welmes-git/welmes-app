import test from 'node:test';
import assert from 'node:assert/strict';
import { cartQuoteMatches, requestCartQuote } from '../src/lib/cartQuote.ts';

const cart = [
  { product: { id: 1, wholesalePrice: 509 }, setOption: { id: 'S1', wholesalePrice: 509 }, quantity: 1 },
  { product: { id: 2, wholesalePrice: 22883 }, setOption: { id: 'S2', wholesalePrice: 22883 }, quantity: 1 },
  { product: { id: 5996, wholesalePrice: 1980 }, setOption: { id: 'SMILY_CASE', wholesalePrice: 95040 }, quantity: 1 },
];
const quote = {
  subtotal: 118502, tax: 0, total: 118502, shipTo: null,
  lines: [
    { productId: 1, setOptionId: 'S1', quantity: 1, unitPrice: 579 },
    { productId: 2, setOptionId: 'S2', quantity: 1, unitPrice: 22883 },
    { productId: 5996, setOptionId: 'SMILY_CASE', quantity: 1, unitPrice: 95040 },
  ],
};

test('a current server quote replaces stale display prices without changing saved cart snapshots', () => {
  const saved = JSON.stringify(cart);
  assert.equal(cartQuoteMatches(quote, cart), true);
  assert.equal(quote.lines[0].unitPrice, 579);
  assert.equal(quote.subtotal, quote.lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0));
  assert.equal(JSON.stringify(cart), saved);
  assert.equal(cart[0].setOption.wholesalePrice, 509);
});

test('quantity changes, removed lines, wrong options and duplicate quote lines cannot price the current cart', () => {
  assert.equal(cartQuoteMatches(quote, [{ ...cart[0], quantity: 2 }, ...cart.slice(1)]), false);
  assert.equal(cartQuoteMatches(quote, cart.slice(1)), false);
  assert.equal(cartQuoteMatches(quote, [{ ...cart[0], setOption: { id: 'S9' } }, ...cart.slice(1)]), false);
  assert.equal(cartQuoteMatches({ ...quote, lines: [quote.lines[0], quote.lines[0], quote.lines[2]] }, cart), false);
  assert.equal(cartQuoteMatches({ ...quote, subtotal: Number.NaN }, cart), false);
  assert.equal(cartQuoteMatches({ ...quote, lines: [{ ...quote.lines[0], unitPrice: Number.NaN }, ...quote.lines.slice(1)] }, cart), false);
  assert.equal(cartQuoteMatches(null, cart), false);
});

test('concurrent identical reads share one request but member, quantity and destination changes remain separate', async () => {
  let resolve;
  let calls = 0;
  const load = () => { calls++; return new Promise(done => { resolve = done; }); };
  const first = requestCartQuote('buyer-a', cart, {}, load);
  const second = requestCartQuote('buyer-a', cart, { countryCode: '' }, load);
  assert.equal(first, second);
  await Promise.resolve();
  assert.equal(calls, 1);
  resolve({ quote });
  assert.deepEqual(await first, { quote });

  const next = async () => { calls++; return { quote }; };
  await requestCartQuote('buyer-a', cart, {}, next);
  assert.equal(calls, 2, 'resolved prices are not cached across openings');
  const requests = [
    requestCartQuote('buyer-a', cart, {}, next),
    requestCartQuote('buyer-b', cart, {}, next),
    requestCartQuote('buyer-a', cart, { countryCode: 'JP' }, next),
    requestCartQuote('buyer-a', [{ ...cart[0], quantity: 2 }, ...cart.slice(1)], {}, next),
  ];
  assert.equal(new Set(requests).size, 4);
  await Promise.all(requests);
  assert.equal(calls, 6);
});

test('failed quote requests can be retried', async () => {
  await assert.rejects(requestCartQuote('retry-buyer', cart, {}, async () => { throw new Error('offline'); }), /offline/);
  const retried = await requestCartQuote('retry-buyer', cart, {}, async () => ({ quote }));
  assert.equal(retried.quote.subtotal, 118502);
});
