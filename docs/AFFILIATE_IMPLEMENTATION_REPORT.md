# WELMES Partners Implementation and Readiness

Baseline date: 2026-12-06, before the Phase II continuation migrations `20261214`–`20261216`. This is the preserved handoff snapshot and its “not implemented” statements describe that baseline. Current implementation status and verification are maintained in `PROGRESS.md`, `GAP_MATRIX.md`, `VERIFICATION.md` and `AFFILIATE_OPERATIONS_RUNBOOK.md`. The worktree was already substantially modified, with 4 commits ahead of `origin/main`, many tracked edits, and many untracked files. Those changes were preserved. No production database, deployment, payout, customer message or live payment action was performed.

## Delivery Status

| Area | Status | Evidence or remaining work |
|---|---|---|
| Repository and architecture review | Partial, locally inspected | Existing WELMES auth, commerce, RLS, catalog projections, payment and fulfilment paths reviewed. Production migration state was not queried. |
| Public program page | Implemented | `/partners` explains the proposed pilot, maximum rate, steps, illustrative calculation, eligibility exclusions, terms/privacy entry points and draft disclosure. |
| Application and review | Foundation implemented | `/partners/apply` submits via authenticated RPC only when server flags are opened. Applications, terms acceptance, review reason, approval, suspension and termination are modeled. |
| Partner portal routes | Present, fail-closed | Dashboard, products, links, earnings, analytics, payouts and resources routes exist. Approval status is checked through RLS. Financial and product views remain unavailable until the corresponding services exist. |
| Product marketplace and link lifecycle | Not complete | No server-side eligible product search, cryptographic link creation API, redirect endpoint, share/QR action or product-detail CTA. |
| Attribution | Schema foundation only | Click, session hash and immutable order-attribution snapshots are modeled. No `/r/:code`, consent lifecycle, valid-click classification, order RPC integration or cross-device flow is active. |
| Commission and settlement | Calculation primitive and schema foundation | Integer JPY/BPS calculation, partial-refund delta calculation, ledger/payout schema and tests exist. Existing payment, refund and fulfilment events are not connected to commission postings or payout reservations. |
| Admin | Application decisions only | Admin review RPC includes actor, reason and before/after audit values. Product rules, campaigns, risk queues, reconciliation and payout batch UI are not implemented. |
| Benchmark and operational documentation | Implemented | Official public references and limitations are recorded in `AFFILIATE_BENCHMARK.md`. This report covers the other requested design/operations documents in consolidated form. |
| Browser validation | Locally verified | Playwright rendered `/partners` and `/partners/apply` at 375, 390, 768, 1024 and 1440 px, checked horizontal overflow and page errors, and saved 10 screenshots under `output/affiliate-screenshots/`. This is a local browser check, not external benchmark UI inspection. |

## Repository and Integration Audit

- The app is React 19, TypeScript, Vite 7, React Router 7 and Supabase JS. Tailwind and local shadcn-style components are already installed. No dependency was added.
- The design direction is monochrome. The Partners view reuses `ink-*`, `line`, existing app layout and Lucide icons.
- Buyer approval and administrator privileges live in existing WELMES member data. The new `affiliate_accounts` identity is separate and references Supabase Auth directly, so affiliate application does not confer wholesale eligibility.
- The catalog's base `products` table is inaccessible to ordinary authenticated users after the access cutover. `products_public` and the server catalog endpoint are the intended public projections. Supply eligibility and unit/case rules are more nuanced than a product active flag.
- `place_order` is a database RPC repeatedly replaced by later migrations. Current checkout, wire reconciliation, PayPal capture/webhook and fulfilment flows each carry security and idempotency contracts. Affiliate attribution has not been patched into the latest order transaction.
- PayPal capture validation is server-side, webhooks are separately verified/processed, wire payment has an admin reconciliation route, and fulfilment has a ledger with evidence. A settlement event must consume these authoritative records rather than browser state.
- Vercel currently rewrites public paths through SSR and has a single scheduled search-console job. No affiliate redirect, event worker or affiliate cron exists.
- Product pricing is intentionally not exposed to non-approved users. This implementation does not show a commission-on-price amount in the marketplace.
- A local migration installer creates a fresh PGlite database, applies the baseline and all migration files, then exercises existing commerce and payment scenarios. This confirms local SQL install compatibility only, not production rollout state.

## Product and UI Specification

The intended portal hierarchy is Overview, Products, Links, Earnings, Analytics, Payouts and Resources. Desktop uses a compact left navigation. Mobile navigation wraps to a small grid. Amounts use tabular numerals. Loading, permission-required, empty/closed and unavailable states do not display invented activity. Account approval is independent from member/wholesale approval.

The current application collects partner type, country/region, language, contact name and email, optional business name, one HTTPS activity channel, terms acceptance and ad-disclosure acceptance. Payout, bank, tax and identity information are deliberately not collected in this phase. The schema retains application status and terms version. Reapplication is possible after a rejected/changes-requested application. Review calls require an existing admin and a reason.

## Data Model and Security Boundary

The additive migration introduces feature settings, applications, affiliate accounts, terms acceptances, effective product-rule records, links, click events, order attribution, order-line snapshots, append-only ledger entries, payout requests, risk flags, audit records and an outbox. It adds no column to existing commerce tables and makes no destructive change.

All new tables enable RLS. Browser roles have no write access to links, clicks, attributions, order lines, ledger, payout, risk, audit or outbox. Owners can read their own applications, account, links, ledger and payout requests. Staff policies call the existing `public.is_admin()`. Application submission is an authenticated `SECURITY DEFINER` RPC with a fixed `search_path`, server-side validation and terms version recording. Review is admin-only and records a reason plus state transition. The service-role key is not used in the browser.

The current migration's service-facing click/order/ledger worker permissions remain intentionally ungranted because no worker is connected. The `affiliate_outbox` table is a storage contract only and does not yet have a dispatcher, retry worker or dead-letter operator UI.

## Attribution and Commission Rules

Proposed attribution is last eligible click for 24 hours, direct only during the initial pilot. The click request, qualified click, session de-duplication, order attribution and paid-order commission are separate events. HEAD, bots, previews and prefetches must not create an attribution candidate. Consent denial must not start or preserve new tracking. A normal visit or an invalid affiliate code must not replace a valid candidate. The existing order idempotency key must freeze the first attribution and line policy snapshot. Link-product attribution is the only pilot path. Manual/RFQ/pre-supply conversion, non-JPY orders, unallocated product refunds and self-purchase are excluded or held.

Eligible basis is discounted net product amount before tax, per order line. JPY commission is `floor(eligible net minor units × basis points / 10,000)`. Refund processing computes the target from the current cumulative eligible product refund, then posts only `target - prior ledger net`. The tested example returns ¥200 for ¥10,000 at 2%, then a −¥60 adjustment after a ¥3,000 product refund, leaving ¥140. Replays return zero further adjustment. Shipping, tax, duties, insurance and non-product charges do not enter the basis. Line allocation, case-pack price basis and actual tax-exclusive snapshots remain unresolved at the checkout integration boundary.

Commission lifecycle and payout lifecycle are separate. Proposed commission states are pending, on hold, confirmed and reversed. Proposed payout states are requested, under review, approved, processing, paid, failed and cancelled. Confirmed earnings require verified payment, shipment evidence, the applicable return window and cleared payment review. JPY month close uses Asia/Tokyo, ¥1,000 minimum and carry-forward. A failed or ambiguous transfer must wait for reconciliation and must not be auto-sent again. These transitions are not yet executable end-to-end.

## Policy and Risk

The migration defaults program visibility, applications, link creation, attribution, direct commission, indirect commission, campaigns, payout requests, cross-device, international payouts and B2B quote attribution to false. Pilot policy defaults are 200 direct BPS, proposed 100 indirect BPS, 24 hours, JPY and ¥1,000. Product/legal exclusions must override campaign, product, partner, category and default rates. The latter precedence is a specification requirement, not yet encoded as a policy resolver.

Initial explainable risk flags should cover self-purchase, related accounts/entities, duplicate applications, bots/repeated clicks, forced redirects, unusual cancellations/refunds, unusually high commission, repeated payout detail changes, prohibited channel and wholesale price exposure. IP/device data alone cannot decide fraud. No automated risk scoring or sanction action is active.

## API and Operations Contract

Implemented RPCs are `submit_affiliate_application(...)` for authenticated applicants and `review_affiliate_application(application_id, decision, reason)` for administrators. Errors include `AUTH_REQUIRED`, `AFFILIATE_APPLICATIONS_CLOSED`, `INVALID_AFFILIATE_APPLICATION`, `INVALID_AFFILIATE_CHANNEL`, `APPLICATION_ALREADY_ACTIVE`, `ADMIN_REQUIRED`, `APPLICATION_NOT_FOUND` and `INVALID_STATE_TRANSITION`. The request does not accept partner IDs, commission rates, order values or payout account details.

Not implemented: product search API, link creation/deactivation API, redirect handler, click collector, consent revocation hook, partner metrics API, CSV endpoint, payout request API, payout approval/reconciliation endpoint, outbox worker and rate-limiting middleware. Until those exist, keep program and all feature flags off. Rollback means disabling enrollment/links/new attribution while preserving accounts, audit, ledger and payout history. Do not drop financial tables or erase ledger records during rollback.

## Test and Performance Evidence

- `node --test tests/affiliate-commission.test.mjs` passed the integer arithmetic, partial refund and input guard tests.
- `node --test tests/affiliate-commission.test.mjs tests/affiliate-foundation.test.mjs tests/full-schema-install.test.mjs` passed all 5 test cases. The fresh local PGlite install applied all 87 repository migrations and exercised existing payment, refund, fulfilment, catalog and RLS scenarios.
- `node --test tests/partners.browser.mjs` passed. The test covered both public routes at the five requested widths and generated 10 PNGs. Horizontal document overflow and page errors were absent.
- `node --test tests/full-schema-install.test.mjs` passed. It installed the baseline and all 87 repository migrations in a fresh local PGlite database and exercised existing wire, PayPal, refund, fulfilment, RLS and catalog scenarios. No production DB was contacted.
- `npm run build` passed TypeScript and client/server/catalog builds. Existing warnings include large chunks and dependency annotation/dynamic-import notices. The build script reported that the public catalogue environment was unavailable and preserved saved assets.
- `npm run lint`, `npx eslint src/App.tsx src/pages/Partners.tsx` and `npm run typecheck:api` passed.
- `npm run verify:payments` performed the repository's documented read-only checks against the configured live Supabase and PayPal setup. 22 checks passed and one service-role probe was skipped because `SUPABASE_SERVICE_ROLE_KEY` is unavailable locally. It confirmed the existing order RPC signature/grants, payment columns, live PayPal credentials and webhook registration. It created no order and changed no payment record.
- The full `npm test` suite reports 653 passed, 1 skipped and 1 failure in the `tests/local-support.test.mjs` worker. Running `node --test tests/local-support.test.mjs` alone passes all 14 tests. A serial full-suite run reproduces a Node 26 native assertion (`InternalCallbackScope::Close`, async execution id) while the test runner executes that file. No affiliate test failed.
- No external benchmark screen screenshot, affiliate end-to-end click/order path, production latency/EXPLAIN measurement, affiliate search load test, refund integration replay or payout concurrency test has been run.

## Approval Checklist and Readiness

Before opening applications or activity, operators still need to approve final terms and privacy notice, country/channel eligibility, Japanese and destination-country advertising disclosures, Japan Stealth Marketing regulation handling, tax/invoice/withholding treatment, payout country and provider, sensitive-data minimization/retention, shipping/return hold duration, partial refund allocation, JPY-only order eligibility, product margin and supply rules, indirect attribution, support/appeal process, staff role separation and incident response. Foreign payouts remain disabled until legal/tax and operational approval.

Production deployment and migration ordering were not verified. The local build and local migration test do not establish that production schema is at the same revision. The next engineering phase must connect attribution in the authoritative order creation transaction, payment and return events to a durable outbox consumer, shipment proof to confirmation, and locked ledger reservations to manual payout reconciliation. Then implement product search, links/redirect, analytics, admin operations and the browser regression suite before reconsidering rollout.

## Final Gate

**NO GO for launch.** The public introduction and application/review foundation, schema boundary and commission arithmetic are locally implemented and verified. Core attribution, payment/fulfilment integration, link issuance, complete partner/admin experiences, payout execution, operational workers, screenshots and production validation are not complete. All affiliate runtime flags are off by default. This result is not an operational deployment approval.
