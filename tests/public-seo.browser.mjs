import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { buyingGuide } from '../src/content/buyingGuide.ts';

test('public pages hydrate their safe snapshots and keep signup navigation working', async () => {
  const port = 4199;
  const server = spawn(process.execPath, ['server/preview.mjs'], { env: { ...process.env, PORT: String(port), SSR_LIVE_CATALOG: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let browser;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Preview startup timed out')), 10000);
      server.stdout.on('data', chunk => { if (String(chunk).includes('WELMES SSR preview')) { clearTimeout(timer); resolve(); } });
      server.on('exit', code => { clearTimeout(timer); reject(new Error(`Preview exited ${code}`)); });
    });
    browser = await chromium.launch();
    for (const path of ['/', '/brands', '/brands/smily-method', '/buying-guide']) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error' && /hydr|Minified React error/i.test(message.text())) errors.push(message.text()); });
      await page.route('**/rest/v1/**', route => {
        const data = route.request().url().includes('catalog_facets') ? { total: 1, brands: [['Biore', 1]], price_min: 0, price_max: 0 } : { total: 0, items: [] };
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) });
      });
      await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(700);
      assert.equal(await page.locator('h1').count(), 1, path);
      assert.deepEqual(errors, [], path);
      if (path === '/buying-guide') {
        await page.getByRole('link', { name: 'Register your business', exact: true }).click();
        await page.waitForURL('**/register');
      }
      await page.close();
    }
    for (const [language, guide] of Object.entries(buyingGuide)) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(locale => localStorage.setItem('welmes-lang', locale), language);
      await page.goto(`http://127.0.0.1:${port}/buying-guide`, { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { level: 1, name: guide.title, exact: true }).waitFor();
      await page.waitForFunction(title => document.title === title, guide.title);
      const faq = await page.locator('script[type="application/ld+json"]').evaluateAll(nodes => nodes.map(node => JSON.parse(node.textContent)).find(item => item['@type'] === 'FAQPage'));
      assert.equal(faq.inLanguage, language);
      assert.deepEqual(faq.mainEntity.map(item => [item.name, item.acceptedAnswer.text]), guide.faq);
      assert.deepEqual(errors, [], language);
      await page.close();
    }
  } finally { await browser?.close(); server.kill('SIGTERM'); }
});
