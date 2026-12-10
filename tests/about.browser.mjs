import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';
import { LOCALES, localePath } from '../src/lib/localeRouting.ts';

const origin = 'http://127.0.0.1:4237';
const output = process.env.WELMES_ABOUT_OUTPUT || 'output/about-20261028';
let server, browser;
const copies = Object.fromEntries(await Promise.all(LOCALES.map(async locale => [locale, JSON.parse(await fs.readFile(new URL(`../src/locales/${locale}/translation.json`, import.meta.url), 'utf8')).about])));
before(async () => {
  await fs.mkdir(output, { recursive: true });
  server = spawn(process.execPath, ['server/preview.mjs'], { env: { ...process.env, PORT: '4237', SSR_LIVE_CATALOG: '0', PUBLIC_SITE_URL: origin, SUPABASE_URL: '', VITE_SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '', TRAFFIC_ANALYTICS_ENABLED: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('SSR preview startup timed out')), 10000);
    server.stdout.on('data', bytes => { if (String(bytes).includes('WELMES SSR preview')) { clearTimeout(timer); resolve(); } });
    server.on('error', reject);
  });
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.kill('SIGTERM'); });

async function setup(context) {
  await context.addInitScript(() => localStorage.setItem('welmes-language-dismissed', '1'));
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && !url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname === '/api/fx') return route.fulfill({ json: { rates: { JPY: 1 }, asOf: null } });
    if (url.pathname === '/api/locale') return route.fulfill({ json: { country: null } });
    if (url.pathname === '/api/support') return route.fulfill({ json: { rooms: [], messages: [], online: false } });
    if (url.pathname === '/api/catalog') return route.fulfill({ json: { total: 0, brands: [], categories: [], items: [], priceMin: 0, priceMax: 0 } });
    if (url.hostname.endsWith('.supabase.co') || url.port === '54321') return route.fulfill({ json: url.pathname.includes('catalog_facets') ? { total: 0, brands: [], categories: [] } : url.pathname.includes('catalog_list') ? { items: [], total: 0 } : [] });
    return route.abort();
  });
}

for (const locale of LOCALES) test(`About ${locale}: SSR hydration, localized links, metadata and mobile reflow`, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(context);
  const page = await context.newPage(), errors = [], loaded = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && /hydration|Minified React error/i.test(message.text())) errors.push(message.text()); });
  page.on('request', request => { const match = new URL(request.url()).pathname.match(/\/assets\/locale-(en|ja|zh-TW|zh|ko|es|fr|de|vi|th|id|fil|ru)-/); if (match) loaded.add(match[1]); });
  try {
    const response = await page.goto(origin + localePath('/about', locale), { waitUntil: 'networkidle' });
    assert.equal(response.status(), 200);
    await page.getByRole('heading', { level: 1, name: copies[locale].heroTitle.replaceAll('\n', ' ') }).waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), locale);
    assert.equal(await page.locator('article.wm-about section').count(), 6);
    assert.equal(await page.locator('.about-steps > li').count(), 5);
    assert.equal(await page.locator('.about-company-row').count(), 11);
    assert.equal(await page.locator('.wm-about [data-about-primary]').first().getAttribute('href'), localePath('/register', locale));
    for (const path of ['/products', '/brands', '/support', '/buying-guide']) assert.ok(await page.locator(`.wm-about a[href="${localePath(path, locale)}"]`).count(), path);
    assert.equal(await page.locator('footer a[href="' + localePath('/support', locale) + '"]').count(), 1);
    assert.equal(await page.locator('link[rel="canonical"]').count(), 1);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), origin + localePath('/about', locale));
    assert.equal(await page.locator('link[hreflang]').count(), 14);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    assert.deepEqual([...loaded].sort(), [...new Set(['en', locale, ...(locale === 'zh-TW' ? ['zh'] : [])])].sort());
    if (['en', 'ko', 'ja', 'zh-TW', 'de', 'ru', 'th'].includes(locale)) await page.screenshot({ path: `${output}/${locale}-390.png`, fullPage: true });
  } finally { await context.close(); }
});

for (const width of [320, 390, 768, 1024, 1440, 1920]) test(`About layout at ${width}px: initial CSS, reflow and semantic information`, async () => {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, javaScriptEnabled: false });
  await setup(context);
  const page = await context.newPage();
  try {
    await page.goto(origin + '/about', { waitUntil: 'networkidle' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await page.locator('h1').evaluate(element => getComputedStyle(element).fontSize), width < 1024 ? '30px' : '52px', 'About styles must be available before JS');
    assert.equal(await page.locator('.about-product img').getAttribute('loading'), 'lazy');
    assert.equal(await page.locator('time').getAttribute('datetime'), '2026-10-02');
    assert.equal(await page.locator('.about-product img').evaluate(element => Math.abs(element.getBoundingClientRect().width - element.getBoundingClientRect().height) < 1), true);
    await page.screenshot({ path: `${output}/en-${width}-ssr.png`, fullPage: true });
  } finally { await context.close(); }
});

test('Home loads no About page chunk; intro and mobile menu navigate to localized About', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setup(context);
  const page = await context.newPage(), modules = [];
  page.on('request', request => { if (request.url().endsWith('.js')) modules.push(request.url()); });
  try {
    await page.goto(origin + '/ko', { waitUntil: 'networkidle' });
    assert.equal(modules.some(url => /\/About-/.test(url)), false);
    const link = page.locator('#brand-statement a[href="/ko/about"]');
    await link.click();
    await page.waitForURL('**/ko/about');
    await page.locator('.wm-about').waitFor();
    assert.equal(modules.some(url => /\/About-/.test(url)), true);
    const menuButton = page.locator('header').first().getByRole('button', { name: /menu/i });
    await menuButton.click();
    const dialog = page.getByRole('dialog', { name: 'Menu', exact: true });
    await dialog.locator('a[href="/ko/about"]').click();
    assert.equal(await dialog.count(), 0);
    assert.equal(await page.locator('footer a[href="/ko/support"]').count(), 1);
    assert.equal(new URL(page.url()).pathname, '/ko/about');
  } finally { await context.close(); }
});

test('Language switching preserves About, query and hash; reduced motion removes transitions', async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await setup(context);
  const page = await context.newPage();
  try {
    await page.goto(origin + '/about?ref=about-test#about-company-title', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await page.getByRole('button', { name: 'KO · 한국어', exact: true }).click();
    await page.waitForURL('**/ko/about?ref=about-test#about-company-title');
    await page.locator('.wm-about').waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), 'ko');
    assert.equal(await page.locator('[data-about-primary]').first().evaluate(element => getComputedStyle(element).transitionDuration), '0s');
    // A native link receives focus and the page provides a visible keyboard outline.
    await page.locator('[data-about-primary]').first().focus();
    assert.equal(await page.locator('[data-about-primary]').first().evaluate(element => getComputedStyle(element).outlineStyle), 'solid');
  } finally { await context.close(); }
});

test('About chunk failure offers localized recovery and reload succeeds', async () => {
  const context = await browser.newContext();
  await setup(context);
  let blocked = true;
  await context.route('**/assets/About-*.js', route => blocked ? route.abort() : route.continue());
  const page = await context.newPage();
  try {
    await page.goto(origin + '/ko/about', { waitUntil: 'networkidle' });
    const recovery = page.locator('[data-public-route-error]');
    await recovery.waitFor();
    assert.equal(await page.locator('footer').isVisible(), true);
    blocked = false;
    await recovery.getByRole('button').click();
    await page.locator('.wm-about').waitFor();
    assert.equal(await recovery.count(), 0);
  } finally { await context.close(); }
});
