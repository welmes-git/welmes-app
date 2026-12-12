import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = process.env.PARTNERS_BASE_URL || 'http://127.0.0.1:4179';
const widths = [375, 390, 768, 1024, 1440];

test('WELMES Partners public pages render at supported viewport widths', async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  try {
    await mkdir(new URL('../output/affiliate-screenshots/', import.meta.url), { recursive: true });
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    page.on('pageerror', error => errors.push(error.message));
    for (const width of widths) {
      await page.setViewportSize({ width, height: 1000 });
      for (const [path, heading, name] of [
        ['/partners', 'WELMES Partners — applications and information', 'overview'],
        ['/partners/apply', 'Apply to WELMES Partners', 'apply'],
        ['/partners/products', 'Products', 'products'],
        ['/partners/links', 'Links', 'links'],
      ]) {
        const response = await page.goto(new URL(path, baseUrl).href, { waitUntil: 'domcontentloaded' });
        assert.equal(response?.status(), 200, `${path} at ${width}px`);
        await page.getByRole('heading', { name: heading, exact: true }).waitFor();
        const overflow = await page.evaluate(() => ({
          viewport: window.innerWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth,
        }));
        assert.ok(overflow.document <= overflow.viewport, `${path} horizontal document overflow at ${width}px: ${JSON.stringify(overflow)}`);
        await page.screenshot({ path: new URL(`../output/affiliate-screenshots/${name}-${width}.png`, import.meta.url).pathname, fullPage: true });
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
