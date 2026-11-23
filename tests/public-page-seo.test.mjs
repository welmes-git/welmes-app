import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPublicPageSeo } from '../src/lib/publicPageSeo.ts';
import { normalizeSiteOrigin } from '../src/lib/productSeo.ts';
import { buildSeoReviewSeed } from '../src/lib/seoReviewSeed.ts';

test('legacy canonical domains resolve to the current business domain', () => {
  assert.equal(normalizeSiteOrigin('https://welmes.com'), 'https://www.welmes.business');
  assert.equal(normalizeSiteOrigin(''), 'https://www.welmes.business');
  assert.equal(normalizeSiteOrigin('http://127.0.0.1:4190'), 'http://127.0.0.1:4190');
});

test('guide structured answers use the same source as visible localized copy', () => {
  const seo = buildPublicPageSeo('/buying-guide', 'https://www.welmes.business', undefined, 'ko');
  assert.match(seo.title, /일본 상품/);
  assert.match(seo.jsonLd.find(item => item['@type'] === 'FAQPage').mainEntity[0].name, /회원 심사/);
  assert.equal(buildPublicPageSeo('/brands/unknown', 'https://www.welmes.business'), null);
});

test('legacy Japanese SEO fields propose existing English translations without changing approval state', () => {
  const product = { nameEn: '日本語', nameEnStatus: 'pending', nameI18n: { en: 'Biore Facial Wash 200ml' } };
  const seed = buildSeoReviewSeed(product);
  assert.equal(seed.candidate, product.nameI18n.en);
  assert.equal(seed.fromTranslation, true);
  assert.match(seed.seoDescription, /approved business/);
  assert.equal(product.nameEnStatus, 'pending');
});

test('a current review candidate and existing approved English metadata remain authoritative', () => {
  const seed = buildSeoReviewSeed({ nameEn: 'Previous Name', nameEnStatus: 'review_required', nameI18n: { en: 'Older Translation' } }, { candidateName: 'New Candidate' });
  assert.equal(seed.candidate, 'New Candidate');
  assert.equal(buildSeoReviewSeed({ nameEn: 'Approved Name', nameEnStatus: 'human_approved', seoTitle: 'Saved Title', nameI18n: { en: 'Older Translation' } }).seoTitle, 'Saved Title');
});

test('all supported languages have matching localized guide and public metadata', async () => {
  const { buyingGuide } = await import('../src/content/buyingGuide.ts');
  const { publicSeoCopy } = await import('../src/content/publicSeoCopy.ts');
  const { LOCALES: languages } = await import('../src/lib/localeRouting.ts');
  assert.deepEqual(Object.keys(buyingGuide).sort(), [...languages].sort());
  assert.deepEqual(Object.keys(publicSeoCopy).sort(), [...languages].sort());
  for (const language of languages) {
    const seo = buildPublicPageSeo('/buying-guide', 'https://www.welmes.business', undefined, language);
    assert.equal(seo.title, buyingGuide[language].title);
    const faq = seo.jsonLd.find(item => item['@type'] === 'FAQPage');
    assert.equal(faq.inLanguage, language);
    assert.deepEqual(faq.mainEntity.map(item => [item.name, item.acceptedAnswer.text]), buyingGuide[language].faq);
    for (const path of ['/', '/brands', '/brands/smily-method']) {
      assert.ok(buildPublicPageSeo(path, 'https://www.welmes.business', undefined, language));
    }
  }
});

test('Traditional Chinese keeps its own canonical, authored copy and language', () => {
  const seo = buildPublicPageSeo('/buying-guide', 'https://www.welmes.business', undefined, 'zh-TW');
  assert.equal(seo.canonical, 'https://www.welmes.business/zh-TW/buying-guide');
  assert.match(seo.title, /採購/);
  assert.equal(seo.jsonLd.find(item => item['@type'] === 'FAQPage').inLanguage, 'zh-TW');
  assert.equal(seo.alternates.find(item => item.language === 'zh-TW').href, seo.canonical);
});

test('brand pagination is self canonical while filters and empty placeholders are noindex', () => {
  const facets = { brands: [['Acme', 60]], total: 60 };
  const page = buildPublicPageSeo('/brands/Acme', 'https://www.welmes.business', facets, 'ko', '?page=2');
  assert.equal(page.canonical, 'https://www.welmes.business/ko/brands/Acme?page=2');
  assert.equal(page.indexable, true);
  assert.ok(page.alternates.every(link => link.href.endsWith('?page=2')));
  for (const search of ['?category=Skincare', '?sort=recent', '?page=999', '?page=wat']) assert.equal(buildPublicPageSeo('/brands/Acme', 'https://www.welmes.business', facets, 'en', search).robots, 'noindex,follow');
  assert.equal(buildPublicPageSeo('/brands/sun-flore', 'https://www.welmes.business').indexable, false);
});

test('brand SEO follows display language and keeps established canonical paths',()=>{
 const facets={brands:[['花王',25]],total:25};
 const path='/brands/%E8%8A%B1%E7%8E%8B';
 assert.match(buildPublicPageSeo(path,'https://www.welmes.business',facets,'ko').title,/Kao/);
 assert.match(buildPublicPageSeo(path,'https://www.welmes.business',facets,'ja').title,/花王/);
 assert.equal(buildPublicPageSeo(path,'https://www.welmes.business',facets,'ko').canonical,`https://www.welmes.business/ko${path}`);
});
