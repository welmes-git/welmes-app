import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProductPage } from '../scripts/lib/sd-core.mjs';

async function observe(blocks) {
  const page = { evaluate: async () => ({
    setBlocks: blocks, name: 'Fixture', imageCandidates: [], overviewRaw: '', descSections: [],
  }) };
  return parseProductPage(page, 'https://www.superdelivery.com/p/r/pd_p/123/');
}

test('a visible price alone gives no stock evidence', async () => {
  const p = await observe(['S1 Test 卸単価 ¥800']);
  assert.equal(p.completeSets, true);
  assert.equal(p.stock, null);
  assert.equal(p.observedStock, null);
});

test('one sold-out option does not close the whole product', async () => {
  const p = await observe(['S1 Test 卸単価 ¥800 在庫なし', 'S2 Another 卸単価 ¥900 残り 5']);
  assert.equal(p.observedStock, null);
  assert.deepEqual(p.soldOutOptions, ['S1']);
});

test('all options confirmed sold out, and unpriced options are distinguished', async () => {
  const p = await observe(['S1 Test 卸単価 ¥800 在庫なし', 'S2 Another 卸単価 ¥900 在庫切れ']);
  assert.equal(p.observedStock, 0);
  const partial = await observe(['S1 Test 卸単価 ¥800 在庫なし', 'S2 Another']);
  assert.equal(partial.completeSets, false);
  assert.equal(partial.observedStock, null);
});

test('an explicit remaining single-piece count may be reported', async () => {
  assert.equal((await observe(['S1 Test 卸単価 ¥800 残り 6'])).observedStock, 6);
});

test('remaining case quantity cannot become an individual piece count', async () => {
  const p = await observe(['S1 Test 1セット（6点）：¥4800 残り 3']);
  assert.equal(p.observedStock, null);
});

test('the supplier SOLD OUT badge includes nonbreaking spaces', async () => {
  const p = await observe(['S1 Test SOLD\u00a0OUT 再入荷通知 卸単価 ¥800']);
  assert.equal(p.observedStock, 0);
});

test('a reference retail price alone cannot trigger repricing', async () => {
  assert.equal((await observe(['S1 Test 参考上代 ¥2000'])).completeSets, false);
});
