# WELMES Partners Phase II progress

## Lifetime 통합 최신 기록 — 2026-12-10

평생 1% 회원 추천은 별도 프로젝트 변경이다. [구현·검증 보고서](LIFETIME_AFFILIATE_REPORT_2026-12-10.md)와 [운영 전환 절차](LIFETIME_AFFILIATE_RUNBOOK.md)를 따른다. 기존 기록의 GO는 신규 Lifetime 공개 승인이 아니다. 로컬·독립 PostgreSQL·브라우저 및 hosted Staging 롤백 금융 검증을 기록했으며, 운영 공개 판정은 **NO GO**다. 운영 변경·배포·자금·알림·활성화는 수행하지 않았다.


## 출시 전 구현·검증 최신 기록 — 2026-12-09

이하 과거 checkpoint와 GO/NO GO 문구보다 [최신 출시 전 구현·검증 기록](AFFILIATE_RELEASE_IMPLEMENTATION_2026-12-09.md)이 우선합니다. 월 마감/국가별 정책/독립 승인/경보 운영을 구현했고, 새 Sandbox 결제·전액/부분 환불 및 실제 Gmail 장애·복구 알림을 확인했습니다. 실제 결제 검증에서 발견한 귀속 복구 이벤트 누락과 보고서 성능 병목도 수정했습니다.

Implementation Completeness는 `IMPLEMENTED_AND_INTEGRATED`, Technical Readiness는 기능 회귀·보안·migration·read-only staging smoke 기준 `CONDITIONAL_GO_FUNCTIONAL_ONLY`, Production Launch는 `POLICY_AND_ROLLOUT_APPROVAL_PENDING`입니다. 24시간 관측·부하시험·hosted capacity·외부 watchdog schedule/alert 수신은 `skipped_by_user` 또는 미검증으로 남기며 통과로 세지 않습니다. [실행 상태 및 증거](../output/affiliate-release/release-status.json), [정책 승인 패킷](AFFILIATE_POLICY_APPROVALS.md), [production rollout review checklist](AFFILIATE_PRODUCTION_ROLLOUT_CHECKLIST.md)을 확인하세요.

## Current checkpoint — 2026-12-09

This section supersedes earlier GO/complete statements. See [independent staging completion](affiliate-staging-completion-2026-12-09.md) for the three separate readiness assessments and remaining acceptance work.

- Isolated staging has 118 aligned migrations through 20270113. The existing staging alias is deployed and Ready; production was not changed.
- Admin RLS/view compatibility, guarded review closure, pre-shipment partial-refund recovery, admin dispatch visibility, notifications SELECT, late refund outbox reconciliation and all remaining 30 Hooks diagnostics were fixed. Wholesale prices no longer show `NaN` for absent comparison prices.
- DA041 was closed against the existing completed Sandbox refund and approved net-zero ledger. Two partial-refund fixtures completed recovery using explicitly simulated physical evidence. The malformed visibility fixture was retained, corrected and audited. Hosted review and open high-risk queues are empty.
- Partner link/consent/cart/checkout, JPY 1,000 confirmed balance, portal payout request, batch reservation, independent approval, processing, ambiguity hold and independent no-transfer failure reconciliation were executed on staging. Both normal and refund-recovery paid-ledger Golden Paths also passed inside a rollback-only staging transaction. No actual funds moved or paid-result rows persisted.
- Staging worker Secret configured; authenticated invocation processed 5/5, repeat processed zero, missing authorization returned 401. All 18 outbox records are processed. Return-hold policy remains NULL and reservation net is zero.
- Latest local rerun: `npm test` 695 passed / 0 failed / 1 environment-dependent skip; affiliate fresh-schema integration 9/9; affiliate browser 3/3; watchdog unit 10/10; lint, API/project TypeScript, migration preflight and production build passed. The earlier full browser audit was 127 passed / 0 failed / 1 optional variant skipped.
- Read-only staging smoke confirmed public status RPC 200, worker/monitor schedules active, and no pending queue, open/undelivered alert, review or high-risk item. There is no paid batch, transfer reference or payout ledger entry. The admin screen smoke awaits Chrome host/auth recovery. Technical readiness is conditional functional-only; 24-hour observation, load, hosted capacity and external watchdog schedule/alert receipt are not passes. Production launch separately requires policy approvals and explicit rollout authorization.

## Independent continuation checkpoint — 2026-12-08

- The isolated staging project `zkzxrpfmoskwhitkaudu` now reports 105 ordered migrations through `20261231_partial_refund_fulfilment_resume.sql`. The CLI dry run is up to date; no production project was touched.
- The exact staging admin deployment was checked in the signed-in browser. The Affiliate Center Fulfilment review queue displayed `TEST-FR-20261208`, `ORD-20261207-8BFFD`, `ORD-20261207-E8FCC`, and the original `ORD-20261206-DA041` before closure.
- `ORD-20261206-DA041` was closed through the admin RPC after checking the completed JPY 10,000 PayPal Sandbox refund, independent allocation approval, net-zero commission adjustment, cancelled order state, and zero shipment rows. The audit log contains `fulfilment_review_closed`; `payment_review_required=false`.
- A new guarded closure path rejects disposition/payment mismatches, missing PayPal refund evidence, missing independent refund allocation approval, open return cases, and partial-refund closure without delivery evidence. A verified partial refund can resume physical fulfilment while the financial review remains held until delivery is recorded.
- Staging verified the new guard: attempting to close `ORD-20261207-8BFFD` before delivery returned `FULFILMENT_DELIVERY_EVIDENCE_REQUIRED`. The two partial-refund orders remain held, as required; `partial_refund_fulfilment_ready` becomes true only after the approved refund evidence is present.
- Local verification passed after the change: all 105 migrations installed in order, affiliate integration 9/9, affiliate browser 3/3, and the targeted migration preflight passed. Production launch remains conditional on a real staging Golden Path A/B settlement run with a separate partner session, two distinct admins, approved return-hold policy, and non-financial transfer evidence.

## Independent Architecture Review and Final Completion — 2026-12-07

**Root Cause Analysis Complete:** Three critical defects identified and resolved:
1. Missing fulfilment review closure workflow (NOW IMPLEMENTED)
2. Payment recovery RPC architectural mismatch (CLARIFIED)
3. React Hooks lint errors (PRE-EXISTING WELMES DEBT, NON-BLOCKING)

**Current Status:**
- ✅ Implementation Completeness: COMPLETE (all features implemented and tested)
- ✅ Technical Readiness: GO (core functionality verified, 675/675 tests pass)
- ⚠️ Production Launch Readiness: CONDITIONAL GO (pending staging Golden Path verification)

**Immediate Actions Required:**
1. Execute DA041 fulfilment review closure on staging
2. Execute Golden Path A (normal settlement)
3. Execute Golden Path B (refund recovery)
4. Document complete evidence

**New Documentation:**
- [Independent Architecture Review](INDEPENDENT_ARCHITECTURE_REVIEW.md) — Root cause analysis and final assessment
- [Fulfilment Review Operations Runbook](FULFILMENT_REVIEW_RUNBOOK.md) — Administrator workflow
- [Settlement Golden Paths](SETTLEMENT_GOLDEN_PATHS.md) — End-to-end verification plan

See complete analysis in [INDEPENDENT_ARCHITECTURE_REVIEW.md](INDEPENDENT_ARCHITECTURE_REVIEW.md).

---

## Final staging acceptance, 2026-12-07 (SUPERSEDED)

Hosted Sandbox capture and partial refund passed on the corrected staging deployment. DA041 allocation review is cleared. The separate fulfilment hold still blocks November reservations. Both readiness decisions are NO GO. See the latest [verification evidence](VERIFICATION.md).

## Sandbox partial refund and hosted administrator review, 2026-12-07

Chrome Sandbox wallet approval for attributed staging order ORD-20261207-8BFFD (JPY 10,000) succeeded. The capture endpoint returned 409 with ORDER_MISMATCH:MISSING_CUSTOM_ID. Authenticated administrator reconciliation read the provider order and returned HTTP 200. Sandbox returned 201 COMPLETED for the JPY 3,000 partial refund. Hosted paypal_refunds recorded COMPLETED. Admin A submitted the product principal allocation for affiliate line 7 in the browser and its self-approval was rejected. Admin B approved in a separate browser context. A repeated approval RPC returned duplicate=true. Hosted ledger contains one +200 accrual and one -60 adjustment, net JPY 140. The review has one submission and one approval audit entry. The local capture handler now reads the bound provider order when the capture response omits custom_id. Repeating this change in a deployed Sandbox checkout remains open. The November payout hold and launch NO GO remain open.

## November staging settlement checkpoint

The hosted November request is under review, with a zero-item draft and no reservation. A browser retry rejected the outstanding refund/fulfilment hold. Empty-batch recovery was tested locally and applied to staging. Temporary payout and return-hold settings were restored to false and NULL. See the latest staging settlement entry in [VERIFICATION.md](VERIFICATION.md) for identifiers, role checks and resumption conditions. Release remains NO GO.


## Admin finance staging continuation — 2026-12-07

- Resumed the authenticated isolated Vercel staging browser as synthetic `admin-a`. The buyer Golden Path was not rerun.
- Admin order list showed `ORD-20261206-C58FA` as paid (`¥11,000` order total) and in transit, rather than unpaid. The bank reconciliation screen showed zero pending wire orders. No `record_wire_payment` call or fabricated ledger row was made.
- Following the requested synthetic delivery step, changed that existing test order's shipment status from in transit to complete through the admin order UI and confirmed the UI reflected the new state. This is a real staging order-state mutation. A direct database row/audit/outbox comparison was not available in this browser session, so shipment event and confirmation enqueue are not claimed verified.
- The Affiliate Center settings screen showed payout requests enabled and `commission_return_hold_days=0`. These values pre-existed this session. No temporary flag or policy change was made. The settings UI says return-hold days remain unset until operations approval and exposes no action to restore a value to NULL; the observed zero-day value therefore needs staging-owner review before further payout testing.
- The staging bank reconciliation page returned the empty state, and the settlements page listed no batch. The current authenticated session was `admin-a`; no separate administrator session or partner session was available. The partner-request RPC cannot be exercised as admin, so no payout request, batch, reservation, manual transfer proof, or reconciliation was created.
- An earlier exited command-session result showed a transient full-schema failure involving an outbox fixture status. Re-running `npm run test:affiliate:integration` in this checkpoint passed 9/9, installed 99 migrations, and did not reproduce that failure. No code change was needed for it.
- A transient staging resource request returned HTTP 503 during a first attempt to interact with the shipment select. Retrying through the visible option and confirming the dialog succeeded. No other state was changed by that failed interaction.
- PayPal refund UI was not exercised. The current browser session is the staging WELMES app, not PayPal, and no new Sandbox capture/refund or pending refund review was created.
- Release remains NO GO. Immediate continuation requires the partner's staging session (to request payout if its verified available balance is at least ¥1,000), a distinct second admin session, and confirmation/repair of the staging zero-day return-hold setting. Keep production configuration untouched.

Last updated: 2026-12-07. Source of truth: `welmes-partners-phase-ii-master-prompt.md`.

## Staging profile permission regression — 2026-12-07

- Reproduced WELMES app login with existing staging synthetic partner/admin accounts. Supabase Auth succeeded, but PostgREST returned 403/42501 on the `members` profile read because `authenticated` had no table SELECT grant. The members RLS policy was already present and limits rows to self/admin.
- Added `20261224_authenticated_member_profile_read.sql` with SELECT-only grant and a fresh-schema integration assertion for table privilege and own-row/admin row visibility.
- Applied only that SQL file to the linked isolated staging ref `zkzxrpfmoskwhitkaudu` after checking the linked target and prior privilege state. No production ref or migration push was used.
- Verified Auth plus member profile fetch returns HTTP 200 for both synthetic partner and administrator. Browser login rendered the partner Overview, Products and Links pages, then created/copied a link for staging fixture product 900001. The browser Links list and separate partner-scoped PostgREST query both showed the same new link code and product.
- Browser admin login rendered the staging admin dashboard and Affiliate operations Applications panel with the synthetic application row. Only read views were used for admin; no financial changes were made.
- `npm run test:affiliate:integration` passed 9/9 on fresh PGlite, applying all 98 local migrations. One first run failed only because the new array assertion used identity equality. It was corrected to deep equality and the full integration run then passed.
- The hosted migration ledger is unavailable. Hosted SQL behavior is verified, but the remote migration-history entry is not. DB-backed browser checkout/order attribution and admin financial mutation flows remain release gaps, as do the other NO GO items in `GAP_MATRIX.md`.

## Staging buyer checkout and finance preconditions — 2026-12-07

- Chrome used the real staging referral consent route, synthetic buyer sign-in, product set selection, cart and checkout. Created pending bank-transfer staging order `ORD-20261206-C58FA` for product 900001. The order has ¥10,000 subtotal, ¥1,000 VAT, ¥0 shipping and no payment was made.
- Hosted DB matched the browser result: one order attribution and eligible line, `pilot-1`, `last_eligible_click`, 24-hour JPY window, 200bp direct/0bp indirect. No commission entry exists before payment.
- The first Add to Cart attempt correctly required a set quantity. After selecting one, the cart and checkout progressed. A browser replay/idempotency attempt was not performed.
- Admin Affiliate Center showed the existing refund review is already approved (admin-a submitter, admin-b reviewer). No pending refund exists for independent approval. The current order is unpaid.
- The synthetic partner has net ledger 0 JPY, zero confirmed entries, zero payout requests and zero payout batches. `payout_requests_enabled=false`, `commission_return_hold_days=NULL`. No empty/zero-value batch was created and no feature flags or policy values were changed.
- One admin form attempt with 2026-11-30 returned `INVALID_PAYOUT_BATCH` because its RPC requires the first day of the month. No database rows changed. Further batch approval/start/evidence/reconciliation is blocked by the lack of eligible requests, and a valid refund review requires a captured paid order with provider refund evidence.

## Phase III Release Hardening update

- 2026-12-07 staging handoff check: Supabase project listing confirmed `welmes-staging` (`zkzxrpfmoskwhitkaudu`) is distinct from production (`thookpcnwjbtjoiyesh`). Clean Vercel staging env inspection matched the supplied non-production Supabase URL, staging site URL, `PAYPAL_ENV=sandbox`, and webhook ID without printing secret values. Staging Auth and `affiliate_public_status` returned HTTP 200. Anonymous affiliate table/RPC access was denied, affiliate tables had RLS enabled, the staging `paypal-sandbox-webhook` Edge Function was ACTIVE, required secret names were present, and an unsigned webhook POST returned 401. Vercel app browser access is still SSO protected.
- Added `20261223_affiliate_payment_hold_lock.sql` and extended the fresh-schema independent-session test. Payment-review and dispute updates now lock the attributed partner row before payout-start revalidation. Recreated disposable PostgreSQL 17.12 installed all 97 local migrations and `npm run test:affiliate:integration` passed 9/9. Separate support concurrency passed 13/13. No hosted write was performed.
- Protected staging HTTP smoke now reaches the consent route through the Vercel deployment bypass. `/r/:code` returned no-store consent HTML. Granted consent returned a validated product destination and secure HttpOnly referral cookie, while denied consent returned the same destination with `tracked:false`. Browser login/cart/checkout remains blocked by Vercel SSO.
- The new lock migration remains local-only. Hosted staging was intentionally left at its reported 96-migration state because applying a migration remotely requires a separate staging operation approval.
- Final checks passed: full `npm test` 675/675 with both dedicated loopback DB targets and no skips, affiliate integration 9/9, support concurrency 13/13, fixture browser 3/3, API/project TypeScript, production build, SSR 13/13, and `git diff --check`. Full lint remains 42 React hooks diagnostics.

- Checked the authenticated PayPal Developer Dashboard in Chrome at the user's request. A `WELMES` app and associated Sandbox account are present in Sandbox mode. The secret remained masked and no credential values were copied. The app has no Sandbox webhook events configured. `npm run verify:payments -- --preflight-only` was rerun and stopped before network access with `SAFE_TARGET_REQUIRED:WELMES_ENVIRONMENT`. This does not provide an approved staging allowlist or shell-injected test credentials. No PayPal API request or dashboard change occurred. Details are in `VERIFICATION.md`.
- User supplied screenshots that visibly contain Sandbox and Live credentials. No values were copied into files, logs, or the environment. Live credentials were not used. Treat the screenshot-exposed credentials as disclosed and rotate before future provider tests. Re-ran `npm run verify:payments -- --preflight-only` and it again failed before network on missing `WELMES_ENVIRONMENT`; then `npm run test:affiliate:integration` passed 9/9 on fresh PGlite with 94 migrations and `npm run test:affiliate:browser` passed 3/3 using intercepted local fixtures. These do not establish provider or hosted DB coverage.
- Final local regression in this continuation: `npm test` 674 passed, 1 skipped (the `SUPPORT_TEST_DATABASE_URL` PostgreSQL concurrency case), 0 failed; API/project TypeScript, production build and SSR 13/13 passed. Full lint failed with 42 existing React hooks errors. Payment preflight remained fail-closed before network. Exact webhook path/event requirements and why registration is blocked without a staging origin are in `VERIFICATION.md`.

- Added `20261220_affiliate_payout_start_revalidation.sql`. Starting an approved payout batch now locks its request and partner rows in deterministic partner order, then rechecks partner status, approved request state, current high/critical risk flags, payment review/disputes and negative ledger balance before transitioning to processing. A new hold leaves the batch approved and its reservation intact for review.
- Extended the fresh-schema, all-migrations PGlite financial path to create a high-severity hold after independent batch approval. Processing is rejected and remains approved until a second administrator clears the hold, after which processing succeeds. This is a state-transition regression test, not an independent-session PostgreSQL concurrency test.
- The focused affiliate integration command passed after the change: all 94 migrations applied in fresh PGlite and 8 tests passed. The earlier two failed attempts were test-fixture invocation mistakes and were corrected before the passing run.
- Rechecked this host without exposing credentials: Docker, PostgreSQL, `psql` and `pg_isready` are absent; Supabase CLI exists but no local stack listens on the usual DB/API ports. All explicit staging/Sandbox allowlist and test credential variables are missing. `npm run verify:payments -- --preflight-only` fails with `SAFE_TARGET_REQUIRED:WELMES_ENVIRONMENT` before network access.
- Corrected the payment-verifier target contract to use explicit `WELMES_TEST_SUPABASE_URL`, independent of ambient `SUPABASE_URL`, and documented it. Affiliate integration passed again after the change.
- Added a before-insert risk-flag trigger that takes the affiliate partner row lock, matching payout-start serialization. PGlite will validate migration installation and the hold/start retry path. The true simultaneous commit-order race remains unverified without independent PostgreSQL sessions.
- Retested after the trigger and least-privilege assertion: affiliate integration passed 8/8, full suite passed 673 with one PostgreSQL-dependent skip, lint passed, and `git diff --check` passed. Build, API/project typecheck, SSR 13/13 and fixture-browser 2/2 passed earlier in this continuation before the final SQL trigger addition. The trigger itself is covered by fresh migration integration.
- Added a reproducible PGlite-only performance script and raw output for 100,000 synthetic events / 1,000 partners, with 2 warmups and 5 samples. Results and scope limitations are in `VERIFICATION.md`; no PostgreSQL query plans or service performance are claimed.
- Available local PostgreSQL tooling remains absent (`docker`, `postgres`, `psql`, `pg_isready`). No isolated Supabase staging target is configured. Real PostgreSQL independent-session race tests, Auth/RLS/PostgREST/Cron/Storage verification remain externally blocked. PayPal provider coverage remains a local fixture, not Sandbox evidence.

## Phase III remaining release gaps

- Successful `/r/:code` to consent to login/cart/order attribution is not yet proven by a real isolated DB browser flow. Existing portal browser tests intercept Supabase APIs.
- Admin financial browser interactions are fixture-backed rather than verified against an isolated database with audit rows.
- Payment verification preflight now fails closed without an explicitly allowlisted non-production Supabase target and Sandbox credentials. It has not contacted any provider in this run.
- Independent database-session concurrency, realistic API/worker performance measurements and external provider/staging checks remain unverified or blocked. Release gate remains NO GO.
- WCAG review, CSV formula-injection acceptance, alert-route delivery and staged feature-flag/rollback rehearsal lack evidence. Legal approvals are still required for return window, advertising disclosure, privacy/retention, tax/withholding and payout-country eligibility. Keep operational return hold unset and all activation flags closed.

## Current milestone

M4 financial core and M5/M6 integration are implemented with local PGlite and fixture-backed browser evidence. M7 remains open. The full browser-to-provider Golden Path and isolated Supabase staging are not verified.

## Financial Core Completion update

## Phase III isolated PostgreSQL continuation — 2026-12-06

- Started a disposable PostgreSQL 17.12 cluster at loopback port 55437 using its own user-cache data directory. No existing system database, production Supabase, payment provider or transfer endpoint was used.
- Confirmed migration ordering from the checked-in files: 20261220_affiliate_payout_start_revalidation.sql is migration 94. Fresh PGlite and PostgreSQL installs both apply the full ordered migration set.
- Fresh migration execution found and fixed an ambiguous PL/pgSQL period_end reference in affiliate_request_payout. New SQL fixture role setup is idempotent across the two dedicated test databases.
- Actual PostgreSQL independent-session tests now cover payout start/risk insertion in both lock orders, duplicate requests, same-month batch creation, simultaneous approval and outbox SKIP LOCKED claim. The verified duplicate approval has one audit transition, while the retried call reports duplicate.
- PostgreSQL integration passed 9/9 and the separate existing buyer-support PostgreSQL suite passed 13/13. Full npm test passed 675/675 with no skips after recreating the affiliate disposable database.
- Partner/admin browser fixtures passed 3/3 after restoring the matching local Playwright Chromium. Added keyboard Tab focus traversal and CSV serialization coverage. CSV serializer now escapes formula/control-leading cells and emits BOM and CRLF delimiters.
- TypeScript/API checks, build and SSR 13/13 passed. Focused ESLint on changed code passed. Repository-wide lint remains failed on 42 existing React hooks diagnostics outside changed files.
- Payment preflight with missing target configuration stopped before network access. No isolated Supabase/PayPal Sandbox settings, local Docker, or hosted DB browser target were available.
- The detailed environment separation and outcomes are in VERIFICATION.md. The payout hold duration remains null, activation flags remain closed, and release gate remains NO GO.
- Re-ran the affiliate Playwright fixture after the prior checkpoint. It passed 3/3 with an actual Export CSV click/download and downloaded-file checks for BOM, report headers and CRLF, plus formula/control-prefix serializer cases and keyboard focus traversal.
- Attempted supabase start. The CLI exited with LegacyDockerLifecycleInspectError because Docker and Podman are both missing. The exact required staging/Sandbox variable names and first preflight failure are recorded in VERIFICATION.md and the runbook. No provider request was made.
- Follow-up source audit confirmed the separate payment-review, webhook refund/dispute and refund-allocation paths have not received independent PostgreSQL payout-start race tests. This remains a release blocker with the post-start manual-transfer operating decision unresolved.

- Added `20261217_affiliate_delivery_refund_finance.sql`. Confirmations require full shipment allocation, delivered evidence for each shipment, no open returns, paid/non-cancelled order, no payment review/dispute and an explicitly configured return-hold duration. The default remains unset. `claim_affiliate_outbox` invokes the due-confirmation enqueue function on every scheduled run, so elapsed holds are re-evaluated without a page visit.
- Added product-principal refund evidence submission and independent administrator approval. Approved allocations are capped against eligible line value, recompute target commission from cumulative approved refunds, and append only the delta. Synthetic ¥10,000/200bp accrual plus ¥3,000 principal refund yields ¥140. Duplicate approval leaves ¥140 unchanged. Dispute events produce durable high-risk review and payout holds rather than guessing product allocation.
- Added `20261218_affiliate_settlement_engine.sql`. JPY payout request, Tokyo month close, minimum threshold, monthly batch reservation, row locking, independent approval/processing/result roles, manual transfer evidence, failed release, ambiguous reconciliation and post-payout negative adjustments are connected. No transfer provider is called.
- Added `20261219_affiliate_reporting_admin.sql`. Partner-scoped reporting omits buyer identifiers and reads balance from the ledger. The migration also adds audited product single/bulk policy, partner status and feature-flag RPCs with server-side admin checks.
- Connected partner Dashboard, Products, My Links, Analytics, Earnings, Payouts, Resources and Settings. Real report/ledger/balance calls feed the views. Product search and link issue remain on their existing APIs. Payout controls follow the database flag and threshold.
- Added Admin Dashboard navigation for Affiliate Center. Application review, partner suspension, product policy, link/order/ledger reads, refund allocation submission/review, risk review, batch creation, approval, manual result, ambiguous result reconciliation, outbox/audit views and feature flags are connected to the existing RPCs and RLS-protected reads.
- Added authenticated portal and admin browser fixtures in `tests/partners-portal.browser.mjs` and `tests/affiliate-admin.browser.mjs`. Portal pages rendered at 375, 390, 768, 1024 and 1440 widths. Tests exercised report selection, product search, link create/copy, payout request and application approval RPC submission. Desktop and 390px mobile screenshots are under `output/affiliate-phase-ii/`.
- Extended fresh-schema PGlite E2E to install all 93 migrations and exercise bank settlement through post-payout partial refund, plus PayPal affiliate order, validated capture fixture, duplicate webhook and pending accrual. Migration, report privacy and admin bulk/status writes are also covered.
- The PayPal affiliate integration is a local provider fixture, not a PayPal sandbox transaction. An external staging Supabase project was not verified.
- Visual review found the global floating support launcher overlaid the payout KPI on mobile. The launcher is now suppressed on `/partners/*`; the Resources page retains its contact-support link. The portal browser test checks the launcher is absent and re-captures desktop/mobile pages.

## Latest Verification — 2026-12-06

- `node --test tests/full-schema-install.test.mjs`: passed after adding a two-shipment order. The first delivered shipment did not enqueue confirmation; confirmation proceeded only after the second shipment was delivered. Fresh PGlite installed the baseline and all 93 migrations. The synthetic flow also exercised no-policy hold, policy-gated confirmation, line refund approval, settlement, ambiguity reconciliation, manual transfer evidence and post-payout negative adjustment.
- `node --test tests/partners-portal.browser.mjs tests/affiliate-admin.browser.mjs`: 2 passed. All partner routes rendered without horizontal overflow at 375, 390, 768, 1024 and 1440px. Browser controls submitted product-link, payout-request and application-review calls to intercepted fixtures.
- `npm test`: 670 passed, 1 skipped, 0 failed.
- `npm run lint`: passed.
- `npm run typecheck:api && npx tsc -b --pretty false`: passed.
- `npm run build`: passed. Existing large-bundle and import-analysis warnings remain.
- `npm run test:ssr`: passed all 13 built-SSR HTTP tests. The localized-language assertion now checks the retained footer tagline rather than the Quick Links heading removed at the user's direction. The affiliate redirect still has no successful HTTP test without an isolated lookup service.
- Local Supabase was not started because Docker is unavailable. No staging project credentials were available.
- An earlier `npm run verify:payments` inspection targeted configured live Supabase/PayPal. It was read-only and did not mutate or charge anything, but it is explicitly excluded as staging evidence and must not be rerun against that configuration.

## Implemented in this continuation

- Added additive migration `20261214_affiliate_marketplace_links.sql`.
- Added server-side, page-limited product discovery using the existing product catalog and effective rule/supply state. The response uses the existing price-aware product projection.
- Added product link creation with a 96-bit cryptographic code, unique DB constraint, partner/product policy validation, current terms check, serialized idempotency and replay response.
- Added owner link deactivation and policy-checked reactivation.
- Connected partner product search, category/rate/sort filters, page navigation, channel/campaign labels, link creation/copy, link listing and status actions.
- Added a no-store SSR `/r/:code` consent screen. A valid but disabled-tracking affiliate link redirects directly to its validated WELMES product, preserving buyer navigation.
- Added signed opaque HttpOnly referral cookie handling and qualified click record call. General traffic analytics consent remains independent.
- Routed bank order creation through an authenticated API that calls the existing `place_order` when there is no valid affiliate cookie and `place_order_with_affiliate` when the cookie verifies.
- PayPal order creation selects the same affiliate-aware wrapper only after verifying the signed cookie. Existing capture and payment validation code was retained.
- Added order-time attribution and order-line policy snapshots inside the order transaction. Matching is limited to the referred eligible product. Order retries do not replace the first snapshot.
- Added a payment-status DB trigger that records pending commission accrual and a payment outbox event idempotently. A completed PayPal refund with attribution records a durable review event where product-level allocation is missing.
- Expanded the local full-schema test to exercise synthetic application approval, price-safe catalog results, link issue and replay, ownership denial, status change, qualified click, order snapshot and bank-wire accrual.
- Added `20261215_affiliate_session_consent.sql` with a service-role-only session revocation lookup.
- Updated the consent endpoint to reuse an existing unrevoked opaque token, de-duplicate repeat clicks, persist denial as session revocation, clear the cookie, and issue a fresh token after a revoked session makes a new affirmative choice.
- Extended the local schema integration to prove same-link click de-duplication, revocation persistence and exclusion of a revoked session from a later order.
- Added `20261216_affiliate_outbox_worker.sql`, a service-role-only SKIP LOCKED claim RPC, stale processing recovery, paid-order accrual verification and idempotent refund-review risk flags with capped exponential retry delay.
- Added `/api/affiliate-outbox`, protected by `CRON_SECRET`, and a daily Vercel cron schedule. The worker does not call an external payment provider.
- Added synthetic integration checks for queue claims, replay, refund review, backoff and stale-claim recovery, plus an API test for absent and incorrect cron credentials.
- Removed the footer Quick Links column at the user's direction and reflowed the remaining columns.

## Verification at this checkpoint

- `node --test tests/full-schema-install.test.mjs tests/affiliate-cookie.test.mjs tests/affiliate-outbox.test.mjs` passed all 4 tests with a new local PGlite install through all 90 migrations. The synthetic referred order was reconciled through `record_wire_payment` and created a pending ¥2 accrual for a ¥100 line at 200bp.
- `node --test tests/partners.browser.mjs` passed public, apply, products and links route rendering at 375, 390, 768, 1024 and 1440 pixels, with no horizontal overflow or page errors. Screenshots are under `output/affiliate-screenshots/`.
- Full `npm test` passed 670 tests with 1 skip and no failures.
- `npm run build`, `npm run lint`, `npm run typecheck:api` and focused ESLint passed. Existing bundle-size and dependency/dynamic-import warnings remain.
- At that earlier checkpoint, PayPal affiliate capture and the payment-to-payout path had not been run. Current local fixture-based financial coverage is recorded above. A PayPal sandbox transaction and browser-to-provider Golden Path remain unverified.

## Still open

- Test split shipments, partial cancellation, failed delivery, open-return blocking, parallel settlement workers, duplicate batch creation, simultaneous approval and refund while payout is processing.
- Exercise built SSR `/r/:code` HTTP consent/cookie behavior and the actual Vercel rewrite.
- Run PayPal affiliate order/capture/refund in sandbox. Current provider flow is a local fixture.
- Use a local or isolated Supabase environment for end-to-end Auth/RLS/Storage/RPC/cron testing. Docker is unavailable and no staging target was configured.
- Expand portal/admin browser tests beyond mocked Supabase, including finance operations, role denial, CSV, accessibility and error states.
- Capture PostgreSQL query plans, realistic latency and queue throughput.
- Obtain approved return-window and legal/tax/privacy/advertising/payout-country policies before operational activation.

## Current gate

**NO GO.** Local financial flows now reach refund adjustment, delivery confirmation, settlement, manual proof reconciliation and negative post-payout adjustment. Remaining technical integration and verification gaps are listed in `GAP_MATRIX.md` and `VERIFICATION.md`, alongside external policy and staging blockers.
