import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { publicRowToProduct } from '../server/catalog.mjs';
import { renderProductApp, renderPublicApp, preparePublicCatalog, productSeoForServer } from '../dist/server/entry-server.js';

const { product: source } = JSON.parse(await fs.readFile(new URL('../docs/sun-flore/product.json', import.meta.url), 'utf8'));
const product = publicRowToProduct({ ...source, id: 900001, seo_readiness_version: 2, seo_languages: ['ja', ...Object.keys(source.name_i18n)] });
const path = `/products/${product.id}/${product.seoSlug}`;

test('SUN FLORE brand card offers a wholesale inquiry without an invented price or sold-out badge', () => {
  const snapshot = preparePublicCatalog([product], '/brands/sun-flore');
  const html = renderPublicApp(snapshot, '/ko/brands/sun-flore');
  assert.match(html, /도매 견적 문의/);
  assert.ok(html.includes(path));
  assert.ok(html.includes(product.image));
  assert.doesNotMatch(html, /COMING SOON|품절|blur-\[8px\]/);
});

test('SUN FLORE detail provides inquiry ordering, six gallery images and verified Japanese specifications', () => {
  const html = renderProductApp(product, '/ko' + path);
  assert.match(html, /SUN FLORE 내추럴 트리트먼트 샴푸 280ml/);
  assert.match(html, /도매 판매가, 최소 주문 수량, 박스 입수량과 납기/);
  assert.match(html, /4595434919012/);
  assert.match(html, /エフシー中央薬理研究所株式会社/);
  for (const image of product.images) assert.ok(html.includes(image));
  assert.doesNotMatch(html, /품절|장바구니 담기/);
});

test('all thirteen product locales retain volume, JAN and public SEO without zero-price offers', () => {
  for (const locale of ['ja', ...Object.keys(source.name_i18n)]) {
    const seo = productSeoForServer(product, 'https://www.welmes.business', locale);
    assert.equal(seo.indexable, true, locale);
    assert.match(seo.title, /280ml/);
    const structured = seo.jsonLd.find(item => item['@type'] === 'Product');
    assert.equal(structured.gtin13, '4595434919012');
    assert.equal(structured.image.length, 6);
    assert.equal(structured.offers, undefined);
    assert.equal(structured.aggregateRating, undefined);
  }
});

test('priced SUN FLORE product shows reference retail and wholesale terms to guests while keeping member prices private', () => {
  const priced = { ...product, tags: product.tags.filter(tag => tag !== 'quote-only'), stock: 1000 };
  const html = renderProductApp(priced, '/ko' + path);
  assert.doesNotMatch(html, /일본 참고 소매가: 세전 13,000엔/);
  assert.match(html, /24개 이상.*별도 견적 문의/);
  assert.doesNotMatch(html, /표시 가격은 세전이며 배송비는 별도/);
  assert.doesNotMatch(html, /SUN_FLORE_1|8,800|25,500|49,200|96,000|6,000/);
});
