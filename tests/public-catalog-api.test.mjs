import test from 'node:test';
import assert from 'node:assert/strict';
import { createCatalogHandler } from '../api/catalog.ts';
import { shouldUseSharedPublicCatalog } from '../src/lib/publicCatalogClient.ts';
const request = (query, method = 'GET') => new Request(`https://www.welmes.business/api/catalog?${query}`, { method });

test('anonymous catalogue API never returns member prices or card description blobs', async () => {
  const product = { id: 1, name: 'Public product', wholesalePrice: 999, originalPrice: 1000, setOptions: [{ wholesalePrice: 123 }], sdDealerName: 'Private', description: 'Detail', descriptionI18n: { en: { overview: 'Translated' } }, image: '/image.png' };
  const handler = createCatalogHandler({ page: async () => ({ total: 1, items: [product] }), product: async () => product });
  const cards = await (await handler(request('kind=page'))).json();
  assert.equal(cards.total, 1);
  assert.equal(cards.items[0].image, '/image.png');
  for (const key of ['wholesalePrice', 'originalPrice', 'setOptions', 'sdDealerName', 'description', 'descriptionI18n']) assert.equal(key in cards.items[0], false, key);
  const details = await (await handler(request('kind=ids&ids=1'))).json();
  assert.equal(details[0].description, 'Detail');
  assert.equal('wholesalePrice' in details[0], false);
});

test('cached API bounds requests, ignores private price filters and preserves public search', async () => {
  const queries = [];
  const handler = createCatalogHandler({ page: async query => { queries.push(query); return { total: 0, items: [] }; } });
  assert.equal((await handler(request('kind=page&search=mask&brand=Acme&limit=24&offset=24&priceMin=999'))).status, 200);
  assert.equal(queries[0].search, 'mask');
  assert.deepEqual(queries[0].brands, ['Acme']);
  assert.equal('priceMin' in queries[0], false);
  for (const query of ['kind=page&limit=1000', 'kind=page&offset=-1', 'kind=page&sort=unsafe', 'kind=ids&ids=1,-1', 'kind=ids&ids=9007199254740993', 'kind=unknown']) assert.equal((await handler(request(query))).status, 400, query);
  assert.equal((await handler(request('kind=page', 'POST'))).status, 405);
});

test('catalogue failures are 503 rather than a cached empty success, HEAD omits body', async () => {
  const failure = createCatalogHandler({ facets: async () => { throw new Error('Private upstream details'); } });
  const response = await failure(request('kind=facets'));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.doesNotMatch(await response.text(), /Private upstream/);
  const handler = createCatalogHandler({ facets: async () => ({ total: 10, brands: [], priceMin: 0, priceMax: 0 }) });
  const head = await handler(request('kind=facets', 'HEAD'));
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('signed-in users always use the authenticated catalogue for current prices', () => {
  assert.equal(shouldUseSharedPublicCatalog('www.welmes.business', false), true);
  assert.equal(shouldUseSharedPublicCatalog('www.welmes.business', true), false);
  assert.equal(shouldUseSharedPublicCatalog('welmes.business', true), false);
  assert.equal(shouldUseSharedPublicCatalog('untrusted.example', false), false);
});

test('saved public pages revalidate promptly after upstream recovery', async () => {
  const timestamp = '2026-10-12T09:00:00.000Z';
  const handler = createCatalogHandler({
    page: async () => ({ total: 0, items: [], snapshotGeneratedAt: timestamp }),
    product: async id => id === 1 ? { id: 1, snapshotGeneratedAt: timestamp } : null,
    facets: async () => ({ total: 0, brands: [], priceMin: 0, priceMax: 0 }),
  });
  for (const query of ['kind=ids&ids=1', 'kind=page']) {
    const response = await handler(request(query));
    assert.equal(response.headers.get('x-welmes-catalogue-source'), 'saved-public-catalogue');
    assert.equal(response.headers.get('cache-control'), 'public, max-age=0, s-maxage=30, must-revalidate');
  }
  const empty = await handler(request('kind=ids&ids=2'));
  assert.equal(empty.headers.get('x-welmes-catalogue-source'), 'unconfirmed-empty');
  assert.equal(empty.headers.get('cache-control'), 'public, max-age=0, s-maxage=30, must-revalidate');
  const live = await handler(request('kind=facets'));
  assert.match(live.headers.get('cache-control'), /s-maxage=300,/);
});
