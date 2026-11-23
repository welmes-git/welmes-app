import test from 'node:test';
import assert from 'node:assert/strict';
import { getWholesalePage, wholesalePaths, wholesaleCategoryPath, WHOLESALE_CATEGORIES, WHOLESALE_LOCALES } from '../src/lib/wholesale.ts';
import { buildPublicPageSeo } from '../src/lib/publicPageSeo.ts';
import { localePath, LOCALES } from '../src/lib/localeRouting.ts';
import { categoryMenuColumns } from '../src/config/categoryMenu.ts';
import { wholesaleCopy, wholesaleCategoryCopy } from '../src/content/wholesale.ts';
import { expandedWholesaleCopy } from '../src/content/wholesaleExpanded.ts';

test('every published buyer guide locale contains authored category text rather than an English fallback', () => {
  assert.deepEqual(WHOLESALE_LOCALES, LOCALES);
  assert.deepEqual(Object.keys(wholesaleCopy).sort(), [...LOCALES].sort());
  for (const category of WHOLESALE_CATEGORIES) {
    assert.deepEqual(Object.keys({...wholesaleCategoryCopy,...expandedWholesaleCopy}[category.slug]).sort(), [...LOCALES].sort());
    for (const locale of LOCALES) {
      const page = getWholesalePage(`/wholesale/${category.slug}`, locale);
      assert.equal(page.locale, locale);
      assert.equal(page.checklist.length, 3);
      assert.equal(page.faq.length, locale === 'en' ? 7 : 4);
      assert.ok(page.checklist.every(value => value.trim().length > 0));
      assert.ok(page.faq.every(([question, answer]) => question && answer));
      if (locale !== 'en') {
        assert.notEqual(page.title, getWholesalePage(page.path, 'en').title);
        assert.notEqual(page.intro, getWholesalePage(page.path, 'en').intro);
        assert.notEqual(page.faq[0][1], getWholesalePage(page.path, 'en').faq[0][1]);
      }
    }
  }
});

test('buyer guide catalogue links reuse existing taxonomy and unknown guide URLs remain unavailable', () => {
  assert.equal(wholesalePaths().length, 9);
  for (const category of WHOLESALE_CATEGORIES) {
    const page = getWholesalePage(`/wholesale/${category.slug}`);
    const group = categoryMenuColumns.flat().find(item => item.key === category.menuKey);
    assert.ok(group);
    assert.equal(page.catalogPath, `/products?category=${encodeURIComponent(category.category)}`);
    assert.equal(wholesaleCategoryPath(category.menuKey), page.path);
  }
  for (const path of ['/wholesale/unknown', '/wholesale/skincare/extra', '/wholesale?category=skincare', '/products']) {
    assert.equal(getWholesalePage(path), null);
  }
  assert.equal(wholesaleCategoryPath('unmapped-category'), null);
});

test('the indexed buyer guide answers and language alternatives agree with the visible content for every locale', () => {
  for (const path of wholesalePaths()) {
    for (const locale of LOCALES) {
      const page = getWholesalePage(path, locale);
      const seo = buildPublicPageSeo(path, 'https://www.welmes.business', undefined, locale);
      assert.equal(seo.title, page.seoTitle);
      assert.equal(seo.description, page.description);
      assert.equal(seo.canonical, `https://www.welmes.business${localePath(path, locale)}`);
      assert.equal(seo.indexable, true);
      assert.deepEqual(seo.jsonLd.find(item => item['@type'] === 'FAQPage').mainEntity.map(item => [item.name, item.acceptedAnswer.text]), page.faq);
      assert.deepEqual(seo.alternates.map(item => item.language), [...LOCALES, 'x-default']);
    }
  }
  assert.equal(buildPublicPageSeo('/wholesale/not-a-category', 'https://www.welmes.business'), null);
});
