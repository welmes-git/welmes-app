import fs from 'node:fs/promises';
import {crawlFile} from './crawl-files.mjs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  loadPublicProduct,
  listIndexableProducts,
  listPublicCatalogProducts,
  listPublicFacetProducts,
  loadPublicCatalogFacets,
  loadPublicCatalogPage,
} from './catalog.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
let templatePromise;
let rendererPromise;

// The renderer is the Vite-built SSR bundle, loaded at RUNTIME on purpose.
//
// It must never be inlined by a bundler. Vite's SSR build leaves `react-dom/server`
// as an external ESM import, which Node resolves correctly; but if a bundler
// (esbuild, as used to package Vercel Functions) re-bundles that CJS module into
// ESM, its internal `require('util')` becomes a "Dynamic require of \"util\" is
// not supported" error thrown at module-init time — taking down every SSR route
// with FUNCTION_INVOCATION_FAILED before any handler code runs.
//
// Building the specifier as a runtime value keeps it un-analyzable, so bundlers
// leave the import alone and Node loads the real file from disk (Vercel ships it
// via the `includeFiles: "dist/**"` entry in vercel.json).
//
// `here` moves when this module is bundled into a function, so dist/ is searched
// rather than assumed at a fixed depth.
const DIST_CANDIDATES = [
  path.resolve(here, '../dist'),
  path.resolve(here, './dist'),
  path.resolve(here, '../../dist'),
  path.resolve(process.cwd(), 'dist'),
];

async function distDir() {
  for (const candidate of DIST_CANDIDATES) {
    try {
      await fs.access(path.join(candidate, 'server/entry-server.js'));
      return candidate;
    } catch {
      /* try the next candidate */
    }
  }
  throw new Error(
    `Built SSR bundle not found. Looked in: ${DIST_CANDIDATES.join(', ')}`,
  );
}

function template() {
  templatePromise ??= distDir().then(async (dir) => {
    try {
      return await fs.readFile(path.join(dir, 'server/template.html'), 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return fs.readFile(path.join(dir, 'client/index.html'), 'utf8');
    }
  });
  return templatePromise;
}
function renderer() {
  rendererPromise ??= distDir().then(
    (dir) =>
      import(pathToFileURL(path.join(dir, 'server/entry-server.js')).href),
  );
  return rendererPromise;
}
function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
function safeJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/-->/g, '--\\u003e');
}
function configuredOrigin(_requestUrl, env) {
  const configured =
    env.PUBLIC_SITE_URL ||
    env.VITE_PUBLIC_SITE_URL ||
    'https://www.welmes.business';
  const url = new URL(configured);
  return ['welmes.com', 'www.welmes.com'].includes(url.hostname)
    ? 'https://www.welmes.business'
    : url.origin;
}
function response(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      ...headers,
    },
  });
}
function notFound(locale, rendererModule) {
  const copy = rendererModule.recoveryPageForServer(locale);
  const products = rendererModule.localePath('/products', locale);
  const home = rendererModule.localePath('/', locale);
  const body = `<!doctype html><html lang="${xmlEscape(locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${xmlEscape(copy.title)} | WELMES</title><meta name="robots" content="noindex,nofollow"></head><body><main><p>WELMES / 404</p><h1>${xmlEscape(copy.title)}</h1><p>${xmlEscape(copy.description)}</p><a href="${xmlEscape(products)}">${xmlEscape(copy.search)}</a> <a href="${xmlEscape(home)}">${xmlEscape(copy.home)}</a></main></body></html>`;
  return response(body, 404, {
    'cache-control': 'public, max-age=0, s-maxage=60',
    'x-robots-tag': 'noindex, nofollow',
  });
}

export function createSsrHandler({
  loadProduct = loadPublicProduct,
  listProducts = listIndexableProducts,
  listCatalog = listPublicCatalogProducts,
  listFacets = listCatalog === listPublicCatalogProducts ? listPublicFacetProducts : listCatalog,
  loadFacets = listCatalog === listPublicCatalogProducts ? loadPublicCatalogFacets : null,
  loadPage = loadPublicCatalogPage,
  catalogueTimeoutMs = 3000,
  env = process.env,
} = {}) {
  return async function handle(request) {
    const requestUrl = new URL(request.url);
    const origin = configuredOrigin(requestUrl, env);
    const crawl = crawlFile(requestUrl.pathname, origin);
    if (crawl) return crawl;
    const rendererModule = await renderer();
    const { localeRoute, localePath, LOCALES } = rendererModule;
    const languageRoute = localeRoute(requestUrl.pathname);
    const locale = languageRoute.locale;
    if (locale === 'zh-TW') await rendererModule.prepareTraditionalChinese();
    const routePath = languageRoute.path;
    if (languageRoute.explicit && locale === 'en')
      return response('', 301, {
        location: origin + routePath + requestUrl.search,
        'cache-control': 'public, max-age=3600',
      });
    const localizedHtml = (html) =>
      html.replace(/<html\s+lang="[^"]*"/, `<html lang="${locale}"`);

    if (requestUrl.pathname.length > 1 && requestUrl.pathname.endsWith('/'))
      return response('', 301, {
        location: `${origin}${requestUrl.pathname.replace(/\/+$/, '')}${requestUrl.search}`,
      });

    const sitemapLanguage = requestUrl.pathname.match(
      /^\/sitemaps\/(en|ja|zh|zh-TW|ko|es|fr|de|vi|th|id|fil|ru)\.xml$/,
    )?.[1];
    if (requestUrl.pathname === '/sitemap.xml' || sitemapLanguage) {
      try {
        const language = sitemapLanguage || 'en';
        const options = { env, signal: AbortSignal.timeout(catalogueTimeoutMs) };
        const results = await Promise.allSettled([
          listProducts(options),
          loadFacets ? loadFacets(options) : listFacets(options),
        ]);
        const degraded = results.some(result => result.status === 'rejected');
        const savedPublicCatalogue = results.some(result => result.status === 'fulfilled' && result.value?.snapshotGeneratedAt);
        // A database restriction must not take evergreen buyer guides out of
        // every language sitemap. Keep successful public data, and fall back
        // only to authored routes when no authoritative catalogue is available.
        const products = results[0].status === 'fulfilled' ? results[0].value : [];
        const catalogue = results[1].status === 'fulfilled' ? results[1].value : [];
        if (degraded) console.error('[ssr-sitemap]', language, 'public catalogue unavailable; serving known public routes');
        const {
          productPathForServer,
          productSeoForServer,
          publicPathsForServer,
          productLocalesForServer,
        } = await renderer();
        const alternates = (path, languages) =>
          [
            ...languages.map(
              (l) =>
                `<xhtml:link rel="alternate" hreflang="${l}" href="${xmlEscape(origin + localePath(path, l))}"/>`,
            ),
            `<xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(origin + localePath(path,languages.includes('en')?'en':languages[0]||'en'))}"/>`,
          ].join('');
        const urls = products
          .filter(
            (product) => product.seoReadinessVersion === 2
              ? productLocalesForServer(product).includes(language)
              : productSeoForServer(product, origin, language).indexable,
          )
          .map((product) => {
            const path = productPathForServer(product);
            const updated = product.updatedAt ? new Date(product.updatedAt) : null;
            const lastmod = updated && Number.isFinite(updated.getTime())
              ? `<lastmod>${xmlEscape(updated.toISOString())}</lastmod>`
              : '';
            return `<url><loc>${xmlEscape(origin + localePath(path, language))}</loc>${lastmod}${alternates(path, productLocalesForServer(product))}</url>`;
          });
        urls.unshift(
          ...publicPathsForServer(catalogue).map(
            (path) =>
              `<url><loc>${xmlEscape(origin + localePath(path, language))}</loc>${alternates(path, LOCALES)}</url>`,
          ),
        );
        if (urls.length > 50000)
          throw new Error('Sitemap requires further pagination');
        const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join('')}</urlset>`;
        return new Response(xml, {
          headers: {
            'content-type': 'application/xml; charset=utf-8',
            'cache-control': degraded ? 'no-store' : savedPublicCatalogue ?
              'public, max-age=0, s-maxage=300, stale-while-revalidate=3600' :
              'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
            'x-welmes-sitemap-status': degraded ? 'degraded' : savedPublicCatalogue ? 'saved-public-catalogue' : 'complete',
          },
        });
      } catch {
        return new Response('Sitemap temporarily unavailable', {
          status: 503,
          headers: { 'retry-after': '300' },
        });
      }
    }

    const legacy = routePath.match(/^\/product\/(\d+)\/?$/);
    const canonical = routePath.match(/^\/products\/(\d+)(?:\/([^/]+))?\/?$/);
    const match = legacy || canonical;
    if (!match) {
      const pathname = routePath;
      if (
        pathname === '/' ||
        pathname === '/brands' ||
        pathname === '/buying-guide' ||
        pathname === '/about' ||
        pathname === '/partners' ||
        pathname === '/wholesale' ||
        /^\/wholesale\/[^/]+$/.test(pathname) ||
        /^\/brands\/[^/]+$/.test(pathname)
      ) {
        const started = performance.now();
        let degraded = false;
        try {
          const {
            preparePublicCatalog,
            publicCatalogQueriesForServer,
            renderPublicApp,
            publicPageSeoForServer,
            publicPageCanonicalPathForServer,
          } = await renderer();
          const url = requestUrl.pathname + requestUrl.search;
          let snapshot;
          if (pathname === '/about' || pathname === '/partners') {
            // Corporate content must render even when the catalogue is unavailable.
            // Missing facets are not evidence that the catalogue has zero products.
            snapshot = { facets: { total: 0, brands: [], priceMin: 0, priceMax: 0 }, facetsUnavailable: true, pages: [] };
          } else if (pathname === '/wholesale' || pathname.startsWith('/wholesale/')) {
            snapshot = { facets: { total: 0, brands: [], priceMin: 0, priceMax: 0 }, pages: [] };
          } else if (loadFacets) {
            const options = { env, signal: AbortSignal.timeout(catalogueTimeoutMs) };
            const emptyFacets = { total: 0, brands: [], priceMin: 0, priceMax: 0 };
            const publicUrl = pathname + requestUrl.search;
            try {
              if (pathname === '/') {
                const queries = publicCatalogQueriesForServer(emptyFacets, publicUrl);
                const results = await Promise.allSettled([
                  loadFacets(options),
                  ...queries.map(async query => ({ query, data: await loadPage(query, options) })),
                ]);
                degraded = results.some(result => result.status === 'rejected');
                if (degraded) console.error('[ssr-catalog]', pathname, 'partial catalogue unavailable');
                snapshot = {
                  facets: results[0].status === 'fulfilled' ? results[0].value : emptyFacets,
                  facetsUnavailable: results[0].status === 'rejected',
                  pages: results.slice(1).filter(result => result.status === 'fulfilled').map(result => result.value),
                };
              } else {
                const facets = await loadFacets(options);
                const queries = publicCatalogQueriesForServer(facets, publicUrl);
                const pages = await Promise.all(queries.map(async query => ({ query, data: await loadPage(query, options) })));
                snapshot = { facets, pages };
              }
            } catch (error) {
              // Keep the landing usable during a database outage. Empty pages
              // intentionally leave the client hooks loading/retrying, rather
              // than falsely bootstrapping a successful zero-product result.
              if (!['/', '/brands', '/buying-guide'].includes(pathname)) throw error;
              console.error('[ssr-catalog]', pathname, error.name, error.message);
              snapshot = { facets: emptyFacets, facetsUnavailable: true, pages: [] };
              degraded = true;
            }
          } else {
            const products = await (pathname === '/buying-guide' || pathname === '/brands' ? listFacets : listCatalog)({ env });
            snapshot = preparePublicCatalog(products, pathname + requestUrl.search);
          }
          const head = publicPageSeoForServer(
            pathname,
            origin,
            snapshot,
            locale,
            requestUrl.search,
          );
          if(snapshot.facets?.snapshotGeneratedAt || snapshot.pages?.some(page=>page.data?.snapshotGeneratedAt)) degraded=true;
          if (!head) return notFound(locale, rendererModule);
          const canonicalPublicPath = publicPageCanonicalPathForServer?.(pathname, snapshot, locale);
          if (canonicalPublicPath && requestUrl.pathname !== canonicalPublicPath) {
            return response('', 301, {
              location: origin + canonicalPublicPath + requestUrl.search,
              'cache-control': 'public, max-age=3600',
            });
          }
          let html = await template();
          html = html.replace(
            /<!--default-head-start-->[\s\S]*?<!--default-head-end-->\s*<!--ssr-head-->/,
            head,
          );
          html = html.replace(
            '<!--ssr-outlet-->',
            renderPublicApp(snapshot, url),
          );
          // Strip the in-memory zero-value placeholders as well as any private fields.
          const bootstrap = JSON.parse(
            JSON.stringify(snapshot, (key, value) =>
              ['originalPrice', 'wholesalePrice', 'setOptions'].includes(key)
                ? undefined
                : value,
            ),
          );
          html = html.replace(
            '</head>',
            `<script>window.__WELMES_SSR_CATALOG__=${safeJson(bootstrap)}</script></head>`,
          );
          return response(localizedHtml(html), 200, {
            'cache-control': degraded ? 'no-store' :
              'public, max-age=0, s-maxage=300, stale-while-revalidate=3600',
            'server-timing': `catalogue;dur=${(performance.now() - started).toFixed(1)}`,
          });
        } catch {
          return response(
            '<!doctype html><html><head><meta name="robots" content="noindex,nofollow"><title>Temporarily unavailable | WELMES</title></head><body><h1>Temporarily unavailable</h1></body></html>',
            503,
            { 'cache-control': 'no-store', 'retry-after': '60' },
          );
        }
      }
      const clientRoutes =
        /^\/(?:products|support|terms|privacy|login|register|auth\/callback|pending|reset-password|account|wishlist|checkout|quotations|trade-documents|supply-availability|product-reviews|fulfilments|partners\/(?:apply|dashboard|products|links|referrals|earnings|analytics|payouts|resources|settings)|admin(?:\/(?:supply|quotations|trade-documents|operations|supply-evidence|commerce-metrics|product-reviews|fulfilments))?|order\/[^/]+\/print|brands\/smily-method\/products\/\d+)\/?$/;
      if (clientRoutes.test(pathname)) {
        const html = (await template()).replace(
          '<!--ssr-head-->',
          '<meta name="robots" content="noindex,follow">',
        );
        return response(localizedHtml(html), 200, {
          'cache-control': 'private, no-store',
          'x-robots-tag': 'noindex, follow',
        });
      }
      return notFound(locale, rendererModule);
    }

    const productStarted = performance.now();
    let product;
    let productLoadedAt;
    try {
      product = await loadProduct(Number(match[1]), { env });
      productLoadedAt = performance.now();
    } catch (error) {
      return response(
        '<!doctype html><html><head><meta name="robots" content="noindex,nofollow"><title>Service unavailable | WELMES</title></head><body><h1>Service unavailable</h1></body></html>',
        503,
        {
          'cache-control': 'no-store',
          'retry-after': '60',
          'server-timing': `product-load;dur=${(performance.now() - productStarted).toFixed(1)}`,
        },
      );
    }
    if (!product) return notFound(locale, rendererModule);

    const {
      renderProductApp,
      productPathForServer,
      productSeoForServer,
      productSeoHeadForServer,
    } = await renderer();
    const canonicalPath = productPathForServer(product, locale);
    if (legacy || requestUrl.pathname.replace(/\/$/, '') !== canonicalPath) {
      return response('', 301, {
        location: `${origin}${canonicalPath}${requestUrl.search}`,
        'cache-control': 'public, max-age=3600',
      });
    }

    const seo = productSeoForServer(product, origin, locale);
    const app = renderProductApp(
      product,
      `${requestUrl.pathname}${requestUrl.search}`,
    );
    let html = await template();
    html = html.replace(
      /<!--default-head-start-->[\s\S]*?<!--default-head-end-->\s*<!--ssr-head-->/,
      productSeoHeadForServer(product, origin, locale),
    );
    html = html.replace('<!--ssr-outlet-->', app);
    const bootstrapProduct = { ...product };
    delete bootstrapProduct.originalPrice;
    delete bootstrapProduct.wholesalePrice;
    delete bootstrapProduct.setOptions;
    html = html.replace(
      '</head>',
      `<script>window.__WELMES_SSR_PRODUCT__=${safeJson(bootstrapProduct)}</script></head>`,
    );
    const renderedAt = performance.now();
    return response(localizedHtml(html), 200, {
      'cache-control': seo.indexable
        ? 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
        : 'private, no-store',
      'server-timing': `product-load;dur=${(productLoadedAt - productStarted).toFixed(1)}, product-render;dur=${(renderedAt - productLoadedAt).toFixed(1)}, product;dur=${(renderedAt - productStarted).toFixed(1)}`,
      ...(product.snapshotGeneratedAt ? {'x-welmes-catalog-source':'public-snapshot'} : {}),
    });
  };
}

export const handleSsrRequest = createSsrHandler();
