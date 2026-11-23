import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function actualFallback({ development, products }) {
  const source = fs.readFileSync(new URL('../src/lib/db.ts', import.meta.url), 'utf8');
  const start = source.indexOf('async function legacyCatalogFor(');
  const end = source.indexOf('/** Drop the fallback copy', start);
  assert.ok(start > 0 && end > start, 'read the actual application fallback');
  const section = source.slice(start, end).replaceAll('import.meta.env?.DEV', '__DEV__');
  const code = ts.transpileModule(`let legacyCatalog = null;\n${section}`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  return vm.runInNewContext(code + '\nlegacyCatalogFor', {
    __DEV__: development,
    supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
    fetchAllProducts: async () => products,
    initialProducts: [{ id: 999, name: 'DEMO ONLY', wholesalePrice: 1000, reviews: 1234, stock: 50 }],
  })();
}

test('missing RPC and empty legacy catalogue never replace production data with demo offers or reviews', async () => {
  for (const development of [false, undefined]) {
    const result = await actualFallback({ development, products: [] });
    assert.equal(result.products.length, 0);
    assert.equal(result.canSeePrices, false);
  }
});

test('development retains its demo catalogue and real rows win in every environment', async () => {
  assert.equal((await actualFallback({ development: true, products: [] })).products[0].name, 'DEMO ONLY');
  const products = [{ id: 7, name: 'Real catalogue row' }];
  for (const development of [false, true])
    assert.equal((await actualFallback({ development, products })).products, products);
});
