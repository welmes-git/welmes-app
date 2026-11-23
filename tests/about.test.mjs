import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { company } from '../src/content/company.ts';
import { aboutPrimaryAction } from '../src/lib/about.ts';
import { buildPublicPageSeo, renderPublicPageSeoHead } from '../src/lib/publicPageSeo.ts';
import { aboutSeoCopy } from '../src/content/publicSeoCopy.ts';
import { LOCALES, localePath, isPublicLanguagePath } from '../src/lib/localeRouting.ts';
import { safePage } from '../server/traffic-attribution.mjs';
import { createSsrHandler } from '../server/runtime.mjs';

const origin = 'https://www.welmes.business';
const copies = Object.fromEntries(await Promise.all(LOCALES.map(async locale => [locale, JSON.parse(await fs.readFile(new URL(`../src/locales/${locale}/translation.json`, import.meta.url), 'utf8')).about])));

test('business CTA follows existing application and member status without granting access', () => {
  assert.deepEqual(aboutPrimaryAction(null), { to: '/register', key: 'create' });
  for (const applicationState of ['draft', 'changes_requested', undefined]) assert.deepEqual(aboutPrimaryAction({ status: 'pending', applicationState }), { to: '/register', key: 'continue' });
  assert.deepEqual(aboutPrimaryAction({ status: 'pending', applicationState: 'submitted' }), { to: '/pending', key: 'status' });
  assert.deepEqual(aboutPrimaryAction({ status: 'approved', applicationState: 'submitted' }), { to: '/products', key: 'explore' });
  for (const status of ['rejected', 'suspended']) assert.deepEqual(aboutPrimaryAction({ status, applicationState: 'submitted' }), { to: '/pending', key: 'accountStatus' });
});

test('13 complete authored translations keep company data separate and metadata labels aligned', () => {
  assert.deepEqual(Object.keys(aboutSeoCopy).sort(), [...LOCALES].sort());
  for (const locale of LOCALES) {
    const copy = copies[locale];
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(copies.en).sort(), locale);
    for (const [key, value] of Object.entries(copy)) {
      assert.equal(typeof value, 'string', `${locale}.${key}`);
      assert.ok(value.trim(), `${locale}.${key}`);
      assert.ok(!value.includes(company.companyRegistrationNumber), 'registry number belongs in company data');
      assert.ok(!value.includes(company.registeredOffice), 'registered office belongs in company data');
    }
    assert.equal(copy.label, aboutSeoCopy[locale].label);
    assert.ok(copy.introCompany.includes('{{company}}'));
    if (locale !== 'en') assert.notEqual(copy.introBody, copies.en.introBody);
  }
});

test('About metadata has self canonical, reciprocal alternates and verified registry facts only', () => {
  for (const locale of LOCALES) {
    const seo = buildPublicPageSeo('/about', origin, undefined, locale, '?utm_source=test');
    assert.equal(seo.canonical, origin + localePath('/about', locale));
    assert.equal(seo.title, aboutSeoCopy[locale].title);
    assert.equal(seo.robots, 'index,follow');
    assert.equal(seo.alternates.length, 14);
    for (const language of LOCALES) assert.equal(seo.alternates.find(item => item.language === language).href, origin + localePath('/about', language));
    assert.equal(seo.alternates.find(item => item.language === 'x-default').href, origin + '/about');
    assert.equal(seo.jsonLd.filter(item => item['@type'] === 'AboutPage').length, 1);
    assert.equal(seo.jsonLd.filter(item => item['@type'] === 'WebPage').length, 0);
    const organization = seo.jsonLd.find(item => item['@type'] === 'Organization');
    assert.equal(organization['@id'], origin + '/#organization');
    assert.equal(organization.foundingDate, '2026-10-02');
    assert.deepEqual(organization.address, { '@type': 'PostalAddress', ...company.address });
    assert.equal(organization.identifier.value, '4010401202702');
    assert.match(organization.identifier.propertyID, /法人番号/);
    for (const key of ['taxID', 'vatID', 'postalCode', 'sameAs', 'founder', 'award']) assert.equal(organization[key], undefined);
    const breadcrumb = seo.jsonLd.find(item => item['@type'] === 'BreadcrumbList');
    assert.equal(breadcrumb.itemListElement[1].name, copies[locale].label);
    const head = renderPublicPageSeoHead(seo);
    assert.equal((head.match(/rel="canonical"/g) || []).length, 1);
    assert.match(head, /property="og:type" content="website"/);
    assert.match(head, /about\/welmes-about-og.png/);
    assert.match(head, /name="twitter:card"/);
  }
});

test('public language switching and existing consent-based tracking recognize About', () => {
  assert.equal(isPublicLanguagePath('/about'), true);
  for (const locale of LOCALES) assert.equal(safePage(localePath('/about', locale) + '?private=discard#company'), '/about');
  assert.equal(safePage('/ko/admin'), null);
  assert.equal(safePage('/about/private'), null);
});

test('regenerating Traditional Chinese preserves the authored Taiwan About copy', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'welmes-about-zh-tw-'));
  try {
    await fs.mkdir(path.join(directory, 'scripts'), { recursive: true });
    for (const locale of ['zh', 'zh-TW']) await fs.mkdir(path.join(directory, 'src/locales', locale), { recursive: true });
    await fs.symlink(new URL('../node_modules', import.meta.url).pathname, path.join(directory, 'node_modules'));
    await fs.copyFile(new URL('../scripts/build-zh-tw-locale.mjs', import.meta.url), path.join(directory, 'scripts/build-zh-tw-locale.mjs'));
    await fs.writeFile(path.join(directory, 'src/locales/zh/translation.json'), JSON.stringify({ common: { catalogue: '商品目录' }, about: copies.zh }));
    await fs.writeFile(path.join(directory, 'src/locales/zh-TW/translation.json'), JSON.stringify({ about: copies['zh-TW'] }));
    execFileSync(process.execPath, ['scripts/build-zh-tw-locale.mjs'], { cwd: directory });
    const regenerated = JSON.parse(await fs.readFile(path.join(directory, 'src/locales/zh-TW/translation.json'), 'utf8'));
    assert.deepEqual(regenerated.about, copies['zh-TW']);
    assert.equal(regenerated.common.catalogue, '商品目錄');
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});

test('all About locales serve complete anonymous HTML even when every database loader fails', async () => {
  let calls = 0;
  const unavailable = async () => { calls++; throw new Error('database must not be called for About'); };
  const handler = createSsrHandler({ env: { PUBLIC_SITE_URL: origin }, loadProduct: unavailable, listProducts: unavailable, listCatalog: unavailable, listFacets: unavailable, loadFacets: unavailable, loadPage: unavailable });
  for (const locale of LOCALES) {
    const path = localePath('/about', locale);
    const response = await handler(new Request(origin + path));
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('cache-control'), /public/);
    const html = await response.text();
    assert.ok(html.includes(`<html lang="${locale}"`));
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.ok(html.includes('about-company-title'));
    assert.ok(html.includes(company.registeredOffice));
    assert.ok(html.includes(company.companyRegistrationNumber));
    assert.match(html, /datetime="2026-10-02"/i);
    assert.ok(html.includes(`href="${localePath('/register', locale)}"`));
    assert.ok(html.includes(`href="${localePath('/support', locale)}"`));
    assert.ok(html.includes(copies[locale].step3Title));
    assert.ok(html.includes(copies[locale].introBody.replaceAll('&', '&amp;')));
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert.doesNotMatch(html, /The server did not finish|Switched to client rendering|Teheran-ro|WELMES Tower|IMG_5554|wholesalePrice|setOptions|taxID|vatID/);
    assert.match(html, /"facetsUnavailable":true/);
  }
  assert.equal(calls, 0);
  for (const path of ['/en/about?ref=test', '/ja/about/']) {
    const response = await handler(new Request(origin + path));
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), origin + (path.startsWith('/en') ? '/about?ref=test' : '/ja/about'));
  }
  assert.equal((await handler(new Request(origin + '/about/missing'))).status, 404);
});

test('language sitemaps retain About during a catalogue outage', async () => {
  const unavailable = async () => { throw new Error('catalogue unavailable'); };
  const handler = createSsrHandler({ env: { PUBLIC_SITE_URL: origin }, listProducts: unavailable, loadFacets: unavailable });
  for (const locale of LOCALES) {
    const response = await handler(new Request(`${origin}/sitemaps/${locale}.xml`));
    assert.equal(response.status, 200);
    const xml = await response.text();
    assert.ok(xml.includes(`<loc>${origin}${localePath('/about', locale)}</loc>`));
  }
});
