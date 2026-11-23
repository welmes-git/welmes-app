# Product SEO and publication operations

Latest verified release: [SEO/GEO improvements and no-upgrade recovery — 2026-10-12](./seo-geo-improvements-2026-10-12.md). Production serves 13 language child sitemaps, 2,202 public URLs (91 buyer guide editions and 44 approved product language URLs), and safe public catalogue snapshots while the Supabase egress restriction remains. Authentication and ordering still require the live service. [Snapshot refresh/expiry](./public-catalogue-quota-recovery-2026-10-12.md).

Current production search operations and the 2026-10-03 audit are documented in [search-launch-operations-2026-10-03.md](./search-launch-operations-2026-10-03.md). The current canonical submission is `https://www.welmes.business/sitemap-index.xml`, with 11 language child sitemaps. Older release notes below are historical baselines.

## Deployment prerequisites

1. Apply migrations in timestamp order through `20260922_product_publication_seo.sql`.
2. Set server-only `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and canonical `PUBLIC_SITE_URL` in Vercel. Do not prefix secrets with `VITE_`.
3. Run `npm test`, `npm run lint`, `npm run build`, and `npm run test:ssr`.
4. Verify an anonymous REST request to `products` is denied while `products_public` succeeds without price, set pricing, SD or dealer columns.

## Search launch checklist

- Request a canonical product with `curl` and confirm HTTP 200 contains one title, description, robots, canonical, OG/Twitter tags, visible English summary and three JSON-LD blocks.
- Confirm `/product/{id}` and stale slugs return HTTP 301 to the stored slug.
- Confirm an unknown ID returns HTTP 404 and inactive/review-pending products return `noindex,nofollow`.
- Confirm `sitemap.xml` contains only active `auto_approved`/`human_approved` products and every URL equals the page canonical.
- Confirm anonymous HTML and bootstrap JSON contain no wholesale/original price or set pricing. Product JSON-LD must not contain `Offer` or `price` while prices require an approved login.
- Run representative URLs through Google Rich Results Test. Product identity, image, brand, SKU and validated GTIN should be present; Merchant Listing eligibility is intentionally unavailable without public price/Offer.
- Add the exact `PUBLIC_SITE_URL` property in Google Search Console, submit `/sitemap.xml`, inspect one URL, then request indexing only after redirects and canonical checks pass.

## Four-week naming pilot

`product_publication_settings.auto_publish_enabled` defaults to false. Keep it false for at least 28 days. Administrators record audited auto-approved samples in `product_name_quality_samples`, including whether the candidate was correct without edits and error codes.

Monitor `product_name_pilot_metrics` and `product_name_queue_health` for:

- auto-approval precision (required >= 99% by default),
- administrator edit rate (required <= 1%),
- review-required rate (required <= 20%),
- estimated API cost,
- p95 latency,
- queued age, expired leases and attempts.

Only after the time, sample-size and quality thresholds pass should an administrator set `auto_publish_enabled=true`. `auto_publish_eligible_products(limit)` rechecks every threshold transactionally before activating any product. Manual activation is also blocked until the English name is approved.

## Incident response

- Disable `auto_publish_enabled` immediately on a naming regression.
- Do not force backfill past a requeued/failed batch cursor; drain queued jobs first and inspect audit runs.
- Set affected products inactive; they disappear from sitemap and become noindex on the next uncached response.
- Purge the product and sitemap CDN cache after correcting a canonical slug, status or SEO description.

## Search foundation update — 2026-10-02

Production baseline (anonymous HTTP, before this change): home and SMILY METHOD brand HTML had empty roots; robots pointed to `https://welmes.com/sitemap.xml`; sitemap had zero URLs; `/llms.txt` served the SPA. The public catalogue has 229 active rows, none with an SEO slug, with English naming statuses 228 pending and 1 review_required. Translations in `name_i18n.en` do not independently satisfy the publication approval gate.

Implemented locally:

- Server-render home, brand directory and brand collections using only the anonymous public projection, with a request snapshot used for matching client hydration. Match existing storefront visibility, including browsable inactive previews. The server keeps a 60-second public-only catalogue cache; only page-size product slices reach the client snapshot.
- Include home, the directory, buying guide and real brand landing pages in sitemap. Individual products retain the existing active/approved/stable-slug/English-description rules. Local live-data check returned 152 landing URLs, not 152 approved individual products.
- Normalize the old `welmes.com` origin to `https://www.welmes.business`; preserve explicitly configured localhost and other origins. Set PUBLIC_SITE_URL in production to the actual canonical domain.
- Add `/buying-guide` with EN/KO/JA/ZH visible copy and FAQ data from the same content source. Add metadata, Organization legalName, CollectionPage/WebPage, OG and Twitter tags. Language switching still uses one URL; language-specific URLs/hreflang are a separate migration and are not asserted here.
- Add text/plain `/llms.txt`, real unknown-route 404 responses, noindex headers for private/client routes, and canonical trailing-slash redirects. llms.txt is a convenience resource, not a ranking or AI-citation guarantee.
- Review panel proposes existing valid English translations where legacy name_en is Japanese and prepares factual metadata. Review and the existing concurrency-guarded approval RPC are still required; no approval statuses are bulk changed.
- Remove placeholder phone and address from the footer; show the user-confirmed legal company and representatives. Guest price placeholders no longer derive from private prices.

Local verification: build, lint, full unit suite, raw-HTTP SSR tests and browser hydration/navigation checks. Anonymous HTML and snapshots must omit wholesalePrice, originalPrice, setOptions and Offer data. SMILY METHOD's existing visible reference prices are intentionally retained and described as reference prices, not wholesale quotations.

Run a live local preview: `SSR_LIVE_CATALOG=1 PORT=4198 node --env-file=.env --env-file=.env.local server/preview.mjs`. Without this flag the preview uses deterministic test fixtures.

Deployment and measurement: after production release, record the production curl checks, submit the canonical sitemap to a verified Search Console/Bing/Naver property, and measure impressions/clicks/indexed pages 14 days after release. If released on 2026-10-02, the first comparison date is 2026-10-16. No property ownership, sitemap submission, ranking change, or scheduled monitor is claimed without evidence. Product naming review and separate language URLs remain the next priorities.

### Multilingual release — 2026-10-02

- Buying guide, registration call to action and five FAQs are authored directly in all 11 configured languages: EN, JA, ZH, KO, ES, FR, DE, VI, TH, ID and RU. No external translation API was used.
- Home, brand directory and brand collection metadata follow the selected language. Guide FAQ JSON-LD uses the same source as the visible text, with matching `inLanguage`.
- Saved language and account preferences apply after the route Suspense boundary commits, avoiding an English SSR / localized hydration mismatch.
- Build and lint pass; 387 unit tests, eight HTTP SSR tests, and a browser test covering all 11 guide languages pass.
- Existing language selection uses shared URLs. Initial server-rendered content is English; locale-specific canonical URLs and hreflang are a separate future change. This release does not claim separate language indexing or completion of the full product translation backlog.
- Vercel moves the built HTML template to `dist/server/template.html` after the build so the static root `index.html` cannot take precedence over the homepage SSR route. Runtime supports both this production layout and the ordinary local build. The production-layout HTTP/browser checks also pass (9 tests).
- Production release verified at `https://www.welmes.business` on 2026-10-02: homepage, brands, SMILY METHOD and buying guide each return HTTP 200 with a server-rendered H1 and the correct canonical URL. All 11 guide languages pass live Chromium checks for heading, document title, FAQ JSON-LD and absence of page errors. Robots points to the business-domain sitemap (152 public landing URLs); llms.txt is plain text, invalid brands return 404, and static hero media remains available.
- Deployment: `https://welmes-jf2527jdk-welmes0001-8815s-projects.vercel.app` (production alias `https://www.welmes.business`).
