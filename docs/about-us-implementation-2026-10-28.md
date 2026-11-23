# WELMES About Us — implementation and review

Implemented and deployed to production on 2026-10-28. No database changes were performed. See `about-us-release-2026-10-28.md` for the verified release record.

## Result

- Public `/about` plus all 12 existing non-English locale prefixes, including independent Traditional Chinese.
- Seven editorial sections: hero, company introduction, business capabilities, five-step trading process, company information, direction, buyer/supplier calls to action.
- Existing monochrome tokens, typography, Header/Footer, route error recovery and account state are reused. No new dependencies, CMS, API or migration.
- Server renders complete localized content and metadata without calling catalogue loaders. Missing facets are explicitly marked unavailable rather than representing a successful empty catalogue.
- About remains a lazy browser route; its scoped CSS is included in the initial client stylesheet to prevent an unstyled server-rendered first paint.
- Footer and home statement now link to About; mobile menu adds an About link. Desktop commerce navigation is preserved.
- Existing consent-controlled `page_view` collection accepts About. No new analytics events or conversion claims.

## Company facts and content maintenance

`src/content/company.ts` is the source for verified company identity, registered office, foundation date, registration number and existing public contact details. The original user-supplied certificate is not a public asset.

- Legal name: Welmes株式会社.
- Registered office: 東京都港区西新橋3-4-4 オープンレジデンシア虎ノ門502.
- Foundation date: 2026-10-02, formatted using an explicit UTC timezone.
- Company registration number (会社法人等番号): 0104-01-202702. This is the 12-digit registration number, not a 13-digit corporate tax identifier.
- Representatives retain the existing public spelling, without adding officer titles.
- Office/date/number derive from the supplied certificate page 1. Postal code, 13-digit corporate number, officer titles and certificate issue date remain unverified and are omitted.

Edit `about.*` in each of the 13 `src/locales/*/translation.json` files for visible copy. `aboutSeoCopy` in `src/content/publicSeoCopy.ts` supplies synchronous page metadata. A test verifies that breadcrumb labels agree. Existing translation keys were compared against the pre-task snapshot and preserved.

The Traditional Chinese generator preserves the authored `about` section instead of overwriting it with mechanical conversion. Other existing generator behavior is unchanged. When changing About copy, update Traditional Chinese explicitly.

Supplier copy invites an enquiry only. The existing SUN FLORE image is clearly captioned as a catalogue product example, not company or warehouse photography. No unverified partners, certifications, results or worldwide shipping promises are used.

## Validation

| Check | Result |
| --- | --- |
| Full ESLint and API TypeScript | Passed |
| TypeScript project build; client, SSR and catalogue builds | Passed |
| Full `npm test` run | 630 passed; subsequently added Taiwan-generator preservation test also passed |
| Final About + existing HTTP SSR + SSR packaging tests | 22 passed |
| About Playwright checks against final build | 22 tests: all 13 locales, six viewport widths, no-JS initial styling, lazy loading, language switch, reduced motion, keyboard focus and chunk recovery |
| Existing auth, registration, brands, cart, public-route, locale and consent browser regression | 47 passed, 1 conditional test skipped |
| Existing conditional analytics SSR test | Not run: requires `TEST_TRAFFIC_SSR_ENABLED=1` and an analytics-enabled build; existing consent, withdrawal and GPC tests passed |
| `git diff --check` | Passed |

Build verification used the constituent build commands without running `server/build-seo-assets.mjs`, so catalogue snapshots and generated SEO source data were not refreshed. No test inquiries, production orders, payments or buyer emails were created.

Playwright tests use local fixtures and block external requests. Native browser review also checked English/Korean with the existing real webfonts. Browser screenshots and logs are in `output/about-20261028/`; the primary preview is `http://127.0.0.1:4238/ko/about` while the local preview process is running.

WCAG-related semantic markup, focus, contrast token choices, reduced motion and reflow were checked. This is not a formal accessibility certification. Field Core Web Vitals and search indexing require post-deployment observation; no field performance or ranking claim is made.

## Release review and rollback

Review English/Korean preview, legal facts, all localized copy, CTA destinations and social image. The approved production deployment is complete; see the release record for verification and rollback deployment IDs. Existing Vercel rewrites were sufficient; no hosting configuration change was required.

Use a release snapshot containing only this change; the working directory already contained extensive unrelated changes. If release checks fail, restore that release's changed sources/assets or redeploy the previous known-good deployment. Do not reset the whole working tree or regenerate catalogue/SEO source data as part of rollback.

`tests/about.browser.mjs` is included in the existing `test:browser:audit` command for future CI regression coverage.
