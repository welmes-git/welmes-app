#!/usr/bin/env node
// Local fixture audit only. External requests are intercepted, never forwarded.
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const port = 4215, origin = `http://127.0.0.1:${port}`;
const output = process.argv[2] || 'docs/audit/evidence';
await fs.mkdir(output, { recursive: true });
const server = spawn(process.execPath, ['server/preview.mjs'], {
  env: { ...process.env, PORT: String(port), SSR_LIVE_CATALOG: '0', PUBLIC_SITE_URL: origin,
    SUPABASE_URL: '', VITE_SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '',
    TRAFFIC_ANALYTICS_ENABLED: '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let browser;
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Fixture server startup timeout')), 10000);
    server.stdout.on('data', bytes => {
      if (String(bytes).includes('WELMES SSR preview')) { clearTimeout(timer); resolve(); }
    });
    server.on('error', error => { clearTimeout(timer); reject(error); });
    server.on('exit', code => { clearTimeout(timer); reject(Error(`Fixture server exited ${code}`)); });
  });
  const productPath = '/products/167/biore-uv-aqua-rich-watery-essence-spf50-pa-70g-167';
  const http = [];
  for (const route of ['/', '/brands', '/buying-guide', productPath]) {
    const samples = [];
    for (let i = 0; i < 5; i++) {
      const start = performance.now(), response = await fetch(origin + route);
      const headersMs = performance.now() - start, body = await response.text();
      samples.push({ status: response.status, headersMs: +headersMs.toFixed(2),
        totalMs: +(performance.now() - start).toFixed(2), bytes: Buffer.byteLength(body) });
      assert.equal(response.status, 200, route);
      assert.doesNotMatch(body, /"(?:wholesalePrice|sourcePrice|wholesale_price|source_price)"\s*:/);
    }
    http.push({ route, samples });
  }
  const bundles = [];
  for (const name of await fs.readdir('dist/client/assets')) {
    if (!name.endsWith('.js')) continue;
    const bytes = await fs.readFile('dist/client/assets/' + name);
    bundles.push({ name, bytes: bytes.length, gzipBytes: gzipSync(bytes).length });
  }
  browser = await chromium.launch();
  const pages = [];
  const product = { id: 167, name: 'ビオレ UV アクアリッチ ウォータリーエッセンス 70g',
    name_en: 'Biore UV Aqua Rich Watery Essence SPF50+ PA++++ 70g',
    name_en_status: 'auto_approved', brand: 'Biore', category: 'Sun Care',
    image: '/hero/hero-poster.jpg', images: [], tags: [], rating: 0, reviews: 0,
    description: 'Japanese sunscreen essence in a 70g format.', stock: 10, status: 'active' };
  const routes = ['/', '/products?search=Biore', productPath, '/brands', '/buying-guide',
    '/register', '/login', '/support', '/terms', '/privacy', '/ko/buying-guide',
    '/zh-TW/buying-guide', '/fil/buying-guide'];
  for (const profile of ['desktop', 'mobile', 'slow-mobile']) {
    for (const route of profile === 'slow-mobile' ? ['/', productPath] : routes) {
      const context = await browser.newContext({ viewport: profile === 'desktop'
        ? { width: 1440, height: 900 } : { width: 390, height: 844 }, reducedMotion: 'reduce' });
      const page = await context.newPage(), errors = [], blocked = new Set();
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() === 'error' && /hydration|Minified React error/i.test(message.text())) errors.push(message.text());
      });
      await context.route('**/*', async request => {
        const url = new URL(request.request().url());
        if (url.pathname.startsWith('/api/')) {
          if (url.pathname === '/api/fx') return request.fulfill({ json: { rates: { JPY: 1 }, asOf: null } });
          if (url.pathname === '/api/locale') return request.fulfill({ json: { country: null } });
          return request.fulfill({ status: 503, json: { error: 'fixture integration disabled' } });
        }
        if (url.origin === origin) return request.continue();
        if (url.hostname.endsWith('.supabase.co') || url.port === '54321') {
          const data = url.pathname.includes('catalog_facets')
            ? { total: 1, brands: [['Biore', 1]], price_min: 0, price_max: 0 }
            : url.pathname.includes('catalog_list') ? { total: 1, items: [product] }
              : url.pathname.includes('catalog_by_ids') ? [product] : [];
          return request.fulfill({ json: data });
        }
        blocked.add(url.origin);
        return request.abort();
      });
      await page.addInitScript(() => {
        window.__auditVitals = { lcpMs: null, clsObserved: 0 };
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) window.__auditVitals.lcpMs = entry.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__auditVitals.clsObserved += entry.value;
        }).observe({ type: 'layout-shift', buffered: true });
      });
      if (profile === 'slow-mobile') {
        const cdp = await context.newCDPSession(page);
        await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150,
          downloadThroughput: 200000, uploadThroughput: 93750 });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      }
      const response = await page.goto(origin + route, { waitUntil: 'networkidle', timeout: 30000 });
      assert.equal(response.status(), 200, `${profile} ${route}`);
      await page.locator('h1').first().waitFor();
      const measurement = await page.evaluate(() => {
        const navigation = performance.getEntriesByType('navigation')[0];
        return { ...window.__auditVitals, ttfbMs: navigation.responseStart - navigation.requestStart,
          domContentLoadedMs: navigation.domContentLoadedEventEnd,
          horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
          h1Count: document.querySelectorAll('h1').length, title: document.title, language: document.documentElement.lang };
      });
      pages.push({ profile, route, status: response.status(), ...measurement,
        inp: 'NOT_MEASURED: no representative interaction/field population', errors, blockedOrigins: [...blocked] });
      if (['/', '/register', '/buying-guide'].includes(route) && profile !== 'slow-mobile') {
        await page.screenshot({ path: `${output}/${profile}-${route === '/' ? 'home' : route.slice(1)}.png`, fullPage: true });
      }
      if (route === '/products?search=Biore') {
        await page.locator('main a[href*="/products/167/"]').first().click();
        await page.waitForURL(/\/products\/167\//);
        await page.getByRole('heading', { level: 1 }).filter({ hasText: 'Biore' }).waitFor();
        pages.at(-1).searchToDetail = 'PASS (anonymous fixture navigation)';
      }
      await context.close();
    }
  }
  const result = { checkedAt: new Date().toISOString(), mode: 'local SSR fixtures; no live backend/payment/mail; synthetic observations, not field CWV',
    slowProfile: '390px, 150ms latency, 1.6Mbps down / 0.75Mbps up, CPU 4x; no country emulation',
    http, bundles, pages };
  await fs.writeFile(`${output}/performance-after.json`, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ pages: pages.length, httpRoutes: http.length,
    pageErrors: pages.filter(page => page.errors.length).map(page => ({ route: page.route, profile: page.profile, errors: page.errors })),
    overflowing: pages.filter(page => page.horizontalOverflow).map(page => ({ route: page.route, profile: page.profile })) }, null, 2));
  assert.equal(pages.filter(page => page.errors.length).length, 0, 'Browser runtime errors');
  assert.equal(pages.filter(page => page.horizontalOverflow).length, 0, 'Horizontal overflow');
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
