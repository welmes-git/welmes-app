# Precise product search

## Buyer experience
Search defaults to relevance, while ordinary browsing defaults to recent registration. Existing price, popularity, and date sorting remain available. Search and category/brand filters work together.

Original Japanese names, English and stored translations, original/English brand labels, product ID, JAN, categories, tags, aliases, and the first 200 characters of original descriptions participate. All query words must match. Exact product codes and names rank ahead of descriptive mentions. Eight or more consecutive numeric digits require an exact JAN/product ID match to avoid presenting a similar barcode as the requested product.

Case, fullwidth characters, Latin accents, and spacing between numeric quantities and Latin units are normalized. Thai marks, composed Japanese, and Hangul are preserved. Untranslated names cannot be found by an invented translation; English/original names remain available. Misspellings are not silently corrected.

Desktop and mobile search offer up to five actual products after a 300ms debounce with at least two characters. Buyers can open a product directly or view all results. A failed request shows a retry action. Interface copy covers all eleven registered languages. No prices are exposed through suggestions.

## Data and performance
Migration `20261015_precise_product_search.sql` extends the existing catalogue RPC without changing its arguments or price permission rules. Generated stored columns refresh automatically when source product data changes. Expensive name normalization runs on updates, rather than once for every candidate on every search. Brand English aliases are a snapshot of `brandNames.ts`; additions there require a future migration and stored-column refresh.

User input is bounded to 200 characters and ten tokens and passed as SQL parameters. Orders are whitelisted. Pagination retains deterministic date/id ties. Narrow-ID pagination and the existing recent/popularity indexes remain intact. No external AI translation or search service is used.

## Validation
- SQL/browser normalization and relevance parity, translated names, exact JAN/ID, injection-like text, filters, pagination, and regenerated stored names.
- Existing catalogue ordering and price permission regression tests.
- Browser verification of relevance requests, five-result suggestions and Escape dismissal.
- Production database EXPLAIN measurements; frontend remains local pending deployment request.

## Measured database results
The search columns and backwards-compatible RPC have been applied to the connected database for functional local preview. The frontend has not been deployed. `20261016_buyer_search_index.sql` adds a trigram index for the first normalized token and a JAN index. Subsequent EXPLAIN runs measured Biore 32.447ms, 비오레 21.884ms, and an exact JAN 20.265ms. These are database execution times, not end-user network timings. Queries with fewer than three searchable characters may still scan rather than benefit from trigrams; suggestion requests require at least two characters.

## Separate SMILY METHOD showcase
SMILY METHOD's 22 existing variants live in static drafts, not the regular catalogue database. Search now also matches a compact public projection of these drafts by supplier alias, product brand, all stored translated names, and exact JAN. Results use their existing showcase detail URLs and show the existing supply-price notice; this does not create inventory or enable ordering. Showcase results have a separate labelled section and participate in the visible result count. Category/brand filters are respected; price sorting remains limited to the normal catalogue because showcase wholesale prices are not finalized. Refresh the projection with `node scripts/build-showcase-search.mjs` after changing drafts; the regression test checks source/projection parity.

## Multilingual taxonomy coverage
An audit found 17 live categories and no populated subcategory fields. The search taxonomy now covers those 17 categories and 100 menu/category rules using the eleven existing locale dictionaries. Subtype aliases require an original/translated name or explicit subcategory containing a known product-type phrase; descriptions and brand names cannot alone establish a subtype. This supports brand + type + quantity conjunctions without inferring claims, stock, certification, or unavailable product attributes. Missing translations and unrecognized subtype terminology still limit recall.

`catalog_buyer_taxonomy` runs during generated-document updates, preserving indexed query performance. The migration refreshes documents without changing source aliases. The browser matcher uses the same taxonomy snapshot. `scripts/build-search-taxonomy.mjs` regenerates the JSON from native menu labels and curated terms; a corresponding DB migration is required after taxonomy changes. Sidebar categories now cover all 17 live categories and show localized labels. The hair/body menu links now target the real `Hair Care` / `Body Care` categories instead of the absent `Body/Hair` category.

Live verification after applying the taxonomy migration: 스킨케어 930 catalogue matches, 칫솔 730, 샴푸 413, 선크림 49, 비오레 선크림 2. Keyword counts include name matches as well as category matches, so they may differ from strict sidebar category counts. The combined brand/type query executed in 21.972ms in the measured database run. Fourteen focused tests, two browser checks, build, and lint passed. No frontend production deployment was performed.
