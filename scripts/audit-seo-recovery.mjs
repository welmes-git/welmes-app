import fs from 'node:fs/promises';
import { LOCALES, localePath } from '../src/lib/localeRouting.ts';
import { wholesalePaths } from '../src/lib/wholesale.ts';

const origin = 'https://www.welmes.business';
const approved = JSON.parse(await fs.readFile(new URL('../output/seo/approved-product-seo-applied-2026-10-12.json', import.meta.url), 'utf8')).products;
const paths = [
  ...LOCALES.flatMap(locale => wholesalePaths().map(path => localePath(path, locale))),
  ...LOCALES.map(locale => `/sitemaps/${locale}.xml`),
  '/', '/zh-TW/buying-guide', '/robots.txt', '/llms.txt',
  '/api/catalog?kind=facets', '/api/catalog?kind=page&category=Skincare&limit=3',
  ...['en', 'ja'].flatMap(locale => approved.map(product => localePath(`/products/${product.id}/${product.seo_slug}`, locale))),
];
const checks = new Array(paths.length);
let cursor = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (cursor < paths.length) {
    const index = cursor++;
    const path = paths[index];
    try {
      const response = await fetch(origin + path, { signal: AbortSignal.timeout(30_000) });
      const body = await response.text();
      const check = { path, status: response.status, type: response.headers.get('content-type'), source: response.headers.get('x-welmes-sitemap-status') || response.headers.get('x-welmes-catalogue-source') || response.headers.get('x-welmes-catalog-source'), errors: [] };
      if (response.status !== 200) check.errors.push(`HTTP ${response.status}`);
      if (check.type?.includes('text/html')) {
        check.canonical = body.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
        check.language = body.match(/<html\s+lang="([^"]+)"/)?.[1];
        check.h1s = (body.match(/<h1(?:\s|>)/g) || []).length;
        check.hreflangs = (body.match(/hreflang="/g) || []).length;
        check.robots = body.match(/<meta name="robots" content="([^"]+)"/)?.[1];
        if (check.canonical !== origin + path) check.errors.push('Canonical mismatch');
        if (check.h1s !== 1) check.errors.push('H1 mismatch');
        if (check.robots !== 'index,follow') check.errors.push('Unexpected noindex');
        if (/"(?:wholesalePrice|originalPrice|setOptions|sdDealerId|sdDealerName)"\s*:/.test(body)) check.errors.push('Private field in HTML');
        if (path === '/') check.homeCards = (body.match(/class="group flex h-full flex-col/g) || []).length;
      } else if (path.startsWith('/sitemaps/')) {
        check.urls = (body.match(/<loc>/g) || []).length;
        check.products = (body.match(/<loc>[^<]*\/products\//g) || []).length;
        check.wholesale = (body.match(/<loc>[^<]*\/wholesale(?:<|\/)/g) || []).length;
        if (check.wholesale !== 7) check.errors.push('Missing wholesale routes');
        if (!/^<\?xml/.test(body)) check.errors.push('Invalid XML response');
      } else if (path.startsWith('/api/catalog')) {
        const data = JSON.parse(body);
        check.total = data.total;
        check.snapshotGeneratedAt = data.snapshotGeneratedAt;
        if (data.total <= 0) check.errors.push('Missing catalogue');
        if (/"(?:wholesalePrice|originalPrice|setOptions|sdDealerId|sdDealerName)"\s*:/.test(body)) check.errors.push('Private field in public API');
      }
      checks[index] = check;
    } catch (error) { checks[index] = { path, errors: [error.message] }; }
  }
}));
const failures = checks.filter(check => check.errors.length);
const report = { checkedAt: new Date().toISOString(), origin, checked: checks.length, failures: failures.length, wholesalePages: 91, approvedProductPages: 44, checks };
await fs.writeFile(new URL('../output/seo/production-recovery-audit-2026-10-12.json', import.meta.url), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ checked: checks.length, failures: failures.length, home: checks.find(check => check.path === '/'), sitemaps: checks.filter(check => check.path.startsWith('/sitemaps/')).map(({ path, status, urls, products, wholesale, source }) => ({ path, status, urls, products, wholesale, source })), errors: failures }, null, 2));
if (failures.length) process.exitCode = 1;
