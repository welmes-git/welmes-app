import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const directory = new URL('../src/content/nmn-locales/', import.meta.url);
const locales = ['en', 'ko', 'zh', 'zh-TW', 'es', 'fr', 'de', 'vi', 'th', 'id', 'fil', 'ru'];
const dictionaries = Object.fromEntries(locales.map(locale => [locale, JSON.parse(fs.readFileSync(new URL(`${locale}.json`, directory)))]));
function leaves(value, prefix = '') {
  if (typeof value === 'string') return [[prefix, value]];
  return Object.entries(value).flatMap(([key, child]) => leaves(child, `${prefix}.${key}`));
}
const reference = new Map(leaves(dictionaries.en));
// "Per capsule" may naturally be written "1 capsule" in another language.
const numbers = text => (text.match(/\d[\d,.]*/g) || []).filter(value => value !== '1').sort();
const placeholders = text => (text.match(/\{\w+\}/g) || []).sort();

test('all twelve authored translations retain structure, numeric facts and interpolation tokens', () => {
  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    const translated = new Map(leaves(dictionary));
    assert.deepEqual([...translated.keys()], [...reference.keys()], locale);
    for (const [key, original] of reference) {
      const value = translated.get(key);
      assert.ok(value.trim(), `${locale}${key} is empty`);
      if (key !== '.testTitle') assert.deepEqual(numbers(value), numbers(original), `${locale}${key}: numeric facts`);
      assert.deepEqual(placeholders(value), placeholders(original), `${locale}${key}: tokens`);
      assert.ok(!/[\u3041-\u3096\u30a1-\u30fa]/u.test(value), `${locale}${key}: Japanese leaked`);
    }
    assert.equal(dictionary.methods.length, 3);
    assert.equal(dictionary.infoTitles.length, 5);
    assert.equal(dictionary.blendCards.length, 4);
    assert.ok(dictionary.timing.includes('1'), `${locale}: one hour before bedtime`);
  }
});

test('distinct ingredient lists preserve shared and product-specific ingredients', () => {
  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    for (const number of ['60000', '36000', '12000']) {
      assert.ok(dictionary[`ingredients${number}`].includes('NMN'), locale);
      assert.ok(dictionary[`ingredients${number}`].includes('HPMC'), locale);
    }
    assert.ok(dictionary.ingredients12000.includes(dictionary.blendCards[2].title), `${locale}: L-cystine`);
    assert.ok(dictionary.ingredients12000.includes(dictionary.blendCards[3].title.toLowerCase()) || dictionary.ingredients12000.toLowerCase().includes(dictionary.blendCards[3].title.toLowerCase()), `${locale}: vitamin C`);
    assert.ok(dictionary.ingredients36000.includes('200mg'), locale);
    assert.ok(dictionary.ingredients36000.includes('99.9%'), locale);
  }
});

test('API description translation commands and adapter are removed', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url)));
  assert.equal(pkg.scripts['translate:desc'], undefined);
  assert.equal(pkg.scripts['backfill:desc'], undefined);
  assert.equal(fs.existsSync(new URL('../scripts/lib/product-description-providers.mjs', import.meta.url)), false);
});
