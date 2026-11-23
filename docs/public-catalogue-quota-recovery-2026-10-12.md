# Public catalogue recovery — 2026-10-12

## Confirmed production failure

Anonymous requests to `products_public`, `catalog_facets` and `catalog_list` returned HTTP 402 with `exceed_egress_quota`. The homepage returned HTTP 200 but its server snapshot contained zero facets/cards and `facetsUnavailable: true`. Both sampled language child sitemaps, `/sitemaps/en.xml` and `/sitemaps/ko.xml`, returned HTTP 503. The independent sitemap index and robots file remained HTTP 200, so checking only the index missed the catalogue failure.

Supabase documents that egress restrictions clear at the beginning of the next billing cycle. A subsequent authenticated, read-only Dashboard inspection confirmed the current cycle as **16 September–16 October 2026** and uncached egress as **24.12 GB / 5 GB**. Restrictions are expected to clear with the next cycle on **16 October**, potentially after a short delay; the exact reset hour/time zone was not verified. See [account usage evidence](./supabase-usage-audit-2026-10-12.md). No subscription, spend cap, project restart, approval, inventory or pricing setting was changed for this recovery.

Reference: https://supabase.com/docs/guides/platform/manage-your-usage/egress

## Saved public catalogue

The final snapshot was retrieved with read-only management queries against the existing anonymous `products_public` projection at **2026-10-12 18:57:30 JST** (`2026-10-12T09:57:30.254Z`). It contains 5,990 public records, including 5,986 active records and 22 active records with previously approved English names plus a stored SEO slug. The source product statuses and naming approval states were preserved.

`server/data/public-catalog-snapshot.json.gz` contains only the explicit allowlist in `PUBLIC_CATALOG_FIELDS`. Wholesale/original prices, set options, supplier/dealer metadata, member records and credentials are excluded. The 59.8 MB JSON is compressed to 9.27 MB and is read only on the server. Page/card responses omit descriptions, translated descriptions and image arrays; detail responses keep public descriptions. Every public product has `publicOnly: true`; saved data also has `snapshotGeneratedAt` so the client can retain account price guards and display when the reference data was saved.

This is reference catalogue recovery. It does not restore restricted authentication, current account prices or ordering. These operations continue to use the live services, and saved product information does not establish current inventory or an order quote.

## Runtime and SEO behavior

- Only HTTP 402 triggers the disk snapshot fallback. Other failures retain the existing error/stale-cache behavior.
- A project-wide 60-second circuit breaker suppresses repeated restricted upstream calls. Successful facets are cached for 10 minutes, cards for 60 seconds, and sitemap candidate metadata for 5 minutes. Saved page/facet results are cached for 30 seconds so restoration can be detected promptly.
- Sitemap generation uses aggregate facets instead of scanning all public product records for brand counts. Candidate products still pass the active/approved/stored-slug gate, followed by the same locale, name and description checks as the page. No bulk approval or blanket catalogue indexing was introduced.
- Sitemaps backed by saved reference data return `X-Welmes-Sitemap-Status: saved-public-catalogue`. A full live result returns `complete`. If no valid saved data is available, authored public resources remain in a valid, uncached sitemap marked `degraded` rather than every child sitemap returning 503.
- Saved product pages keep their existing publication eligibility, omit price/Offer data and include `X-Welmes-Catalog-Source: public-snapshot`.
- The snapshot expires after 32 days, on approximately **2026-11-13 18:57 JST**. The loader rechecks expiry for each use. Restore the live service or refresh the public snapshot before then.
- `/llms.txt`, `/robots.txt` and `/sitemap-index.xml` are independent of the database and React renderer. The AI reference text links to the buying guide, wholesale category guides and language editions.

## Refresh and verify

Run `node scripts/export-public-catalog-snapshot.mjs` with the existing authorized management access. The script performs SELECT queries, validates the allowlist/IDs, and atomically replaces the compressed snapshot. It never changes publication state. Deploy the updated artifact; deployed snapshots do not refresh automatically.

Focused checks:

```sh
npm run build
node --test tests/crawl-files.test.mjs tests/public-catalog-snapshot.test.mjs tests/public-catalog-packaging.test.mjs tests/ssr-api-routing.test.mjs tests/product-publication.test.mjs tests/ssr-product-projection.test.mjs tests/ssr-catalog-performance.test.mjs
node --test tests/ssr-http.http.mjs
```

After deployment, verify a language child sitemap, homepage catalogue cards, a saved product detail and the public catalogue API. Confirm that private prices/set options are absent, `snapshotGeneratedAt` is present where appropriate, canonical/hreflang URLs match their page, and account operations still rely on live authorization.

### Function packaging

Server `.mjs` modules must not import frontend `.ts` source directly: Vercel can copy them as native modules while omitting the referenced TypeScript files, causing `ERR_MODULE_NOT_FOUND` before the handler starts. The build now compiles `src/lib/catalogQuery.ts` into the dedicated, React-free `dist/catalog/entry-server.js` bundle. The server loads this built helper at runtime. Function include patterns ship `dist/catalog/**` and the public snapshot; the SSR function additionally ships `dist/server/**`, including its production HTML template. Static client assets remain separate. The packaging regression test runs the catalogue with no `src` or `node_modules` directory.
