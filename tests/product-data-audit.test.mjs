import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { auditProducts, classifyImage, validateGtin } from '../scripts/audit-product-data.mjs';

const generatedAt = '2026-10-19T00:00:00Z';
const product = overrides => ({ id: 1, name: '商品', name_en: 'Product', brand: 'Brand', category: 'Skincare', image: '/product.png', images: [], description: 'Details', jan: '4580554980905', status: 'active', stock: 50, ...overrides });

test('GTIN validation preserves leading zeros and checks all supported lengths', () => {
  for (const value of ['96385074', '036000291452', '4006381333931', '00012345600012']) assert.equal(validateGtin(value), 'valid_checksum', value);
  assert.equal(validateGtin('4580554980906'), 'invalid_checksum');
  for (const value of ['4580554980905 ', 4580554980905, '123456789', 'ABC12345']) assert.equal(validateGtin(value), 'invalid_format');
  assert.equal(validateGtin(null), 'missing');
});

test('public zero or omitted price and stock do not become original-data defects', () => {
  const report = auditProducts([product({ stock: 0, wholesale_price: 0, set_options: [] }), product({ id: 2, stock: null, wholesale_price: null, jan: '4901234567894' })], { generatedAt, auditDate: generatedAt });
  assert.equal(report.coverage.prices.status, 'UNKNOWN');
  assert.equal(report.coverage.prices.pricesChecked, 0);
  assert.equal(report.coverage.prices.originalPriceDefects, null);
  assert.equal(report.coverage.prices.stockDefects, null);
  assert.ok(!report.issues.some(issue => /price|stock/i.test(issue.title)));
});

test('duplicate JAN is review evidence and cannot prove duplicate internal SKU', () => {
  const report = auditProducts([product(), product({ id: 2, name: 'Different case pack' })], { generatedAt, auditDate: generatedAt });
  assert.deepEqual(report.issues.find(issue => issue.id === 'DATA-006').groups[0].productIds, [1, 2]);
  assert.equal(report.issues.find(issue => issue.id === 'DATA-006').severity, 'REVIEW');
  assert.equal(report.uniqueIdCount, 2);
  assert.equal(report.coverage.sku.status, 'UNKNOWN');
});

test('presence, status and checksum failures are distinguished from unknown fields', () => {
  const report = auditProducts([product({ brand: '', jan: '4580554980906', status: 'published' })], { generatedAt, auditDate: generatedAt, categories: ['Skincare'] });
  assert.equal(report.metrics.requiredMissing.brand, 1);
  assert.ok(report.issues.some(issue => issue.id === 'DATA-005'));
  assert.ok(report.issues.some(issue => issue.id === 'DATA-008'));
  assert.equal(report.coverage.weight.status, 'UNKNOWN');
  assert.equal(report.coverage.suppliers.status, 'UNKNOWN');
});

test('image audit accepts relative and HTTP URLs but never claims availability', () => {
  assert.equal(classifyImage('/brands/image.png'), 'local');
  assert.equal(classifyImage('https://cdn.example/image.png?width=600'), 'https');
  for (const value of ['//other.example/a.png', 'javascript:alert(1)', 'data:image/png,AAA', 'https://user:pass@example.test/a', 'bad value']) assert.equal(classifyImage(value), 'invalid');
  const report = auditProducts([product()], { generatedAt, auditDate: generatedAt });
  assert.match(report.coverage.imageReachability, /UNKNOWN/);
});

test('CLI rejects writes outside evidence directory before loading any data', () => {
  const child = spawnSync(process.execPath, ['scripts/audit-product-data.mjs', '--output', 'server/data/should-not-write.json'], { encoding: 'utf8' });
  assert.equal(child.status, 1);
  assert.match(child.stderr, /Output must be a JSON file beneath docs\/audit\/evidence/);
});
