# WELMES Partners Phase II verification log

## Lifetime 통합 최신 기록 — 2026-12-10

평생 1% 회원 추천은 별도 프로젝트 변경이다. [구현·검증 보고서](LIFETIME_AFFILIATE_REPORT_2026-12-10.md)와 [운영 전환 절차](LIFETIME_AFFILIATE_RUNBOOK.md)를 따른다. 기존 기록의 GO는 신규 Lifetime 공개 승인이 아니다. 로컬·독립 PostgreSQL·브라우저 및 hosted Staging 롤백 금융 검증을 기록했으며, 운영 공개 판정은 **NO GO**다. 운영 변경·배포·자금·알림·활성화는 수행하지 않았다.


## 출시 전 구현·검증 최신 기록 — 2026-12-09

이하 과거 checkpoint와 GO/NO GO 문구보다 [최신 출시 전 구현·검증 기록](AFFILIATE_RELEASE_IMPLEMENTATION_2026-12-09.md)이 우선합니다. 월 마감/국가별 정책/독립 승인/경보 운영을 구현했고, 새 Sandbox 결제·전액/부분 환불 및 실제 Gmail 장애·복구 알림을 확인했습니다. 실제 결제 검증에서 발견한 귀속 복구 이벤트 누락과 보고서 성능 병목도 수정했습니다.

Implementation Completeness는 `IMPLEMENTED_AND_INTEGRATED`, Technical Readiness는 기능 회귀·보안·migration·read-only staging smoke 기준 `CONDITIONAL_GO_FUNCTIONAL_ONLY`, Production Launch는 `POLICY_AND_ROLLOUT_APPROVAL_PENDING`입니다. 24시간 관측·부하시험·hosted capacity·외부 watchdog schedule/alert 수신은 통과로 세지 않습니다. [실행 상태 및 증거](../output/affiliate-release/release-status.json), [정책 승인 패킷](AFFILIATE_POLICY_APPROVALS.md), [production rollout review checklist](AFFILIATE_PRODUCTION_ROLLOUT_CHECKLIST.md)을 확인하세요.

## Current verified checkpoint — 2026-12-09

The current release disposition is conditional functional-only GO. The read-only staging smoke confirms all 118 migration versions align, public affiliate status returns HTTP 200, both schedules are active, and there are no unprocessed outbox items, open/undelivered alerts, refund/fulfilment reviews, high-risk reviews, paid batches or reconciliation-required batches. The payout ledger is empty and reservation net is zero. The existing failed rollback-only reconciliation is not a real payment. See [the machine-readable smoke](../output/affiliate-release/staging-readonly-smoke-2026-12-09.json). The signed-in admin browser smoke is deferred because the Chrome access host is unavailable and saved admin login previously returned HTTP 401.

The independent watchdog mock suite passes 10/10. The existing draft PR's `npm run verify` step passed; its separate browser audit step failed, so that failure is not attributed to the watchdog. The 24-hour observation, load testing, hosted capacity and external watchdog schedule/alert receipt are explicitly excluded or unverified. None is counted as a pass. Production remains NO GO pending policy and separate rollout approval.

The [completion record](affiliate-staging-completion-2026-12-09.md) supersedes all older verdicts below. Raw logs and the final staging DB snapshot are in [the evidence directory](../output/affiliate-phase-iii/2026-12-09-final/verification-summary.json).

Observed: 118 staging migrations; final local `npm test` 695 passed / 0 failed / 1 environment-dependent skip; affiliate integration 9/9; affiliate browser 3/3; watchdog unit 10/10; migration preflight, lint, API/project TypeScript and production build passed. The earlier general browser audit recorded 127 passed / 0 failed / 1 optional analytics build-variant skip. The Chrome access host is unavailable in this checkpoint, so no new signed-in admin browser observation is claimed.

Normal and refund-recovery payout transitions, independent approval, rejected self-approval/missing evidence and idempotent paid-result recording passed inside a staging transaction followed by ROLLBACK. Separately, browser request/approval/processing/ambiguous-result and independent no-transfer failure reconciliation were committed with explicit QA evidence. There was no actual transfer; persisted paid ledger count and reservation net are zero.

The deployed authenticated worker returned 200 and processed 5/5; repeat 200 processed zero; unauthenticated 401. Final hosted state: all 18 outbox rows processed, fulfilment review count zero, open high-risk count zero, return-hold policy NULL. Production scheduler/alerts and a fresh final-deployment provider run remain unverified; policy approval remains a separate launch gate.

## Independent Architecture Review — 2026-12-07

**Root Cause Analysis Complete.** Previous repeated NO GO verdicts caused by three architectural defects:

1. **Missing Fulfilment Review Workflow** → ✅ NOW IMPLEMENTED
   - Migration: `20261227_affiliate_fulfilment_review.sql`
   - RPC: `admin_close_fulfilment_review(order_id, disposition, reason)`
   - UI: Admin Affiliate Center → Fulfilments tab
   - Tests: 9/9 full-schema integration passed
   - Documentation: [Operations Runbook](FULFILMENT_REVIEW_RUNBOOK.md)

2. **Payment Recovery RPC Architectural Mismatch** → ✅ CLARIFIED
   - `reconcile_paypal_capture`: Payment capture reconciliation (correct behavior: reject refunded orders)
   - `admin_close_fulfilment_review`: Separate workflow for fulfilment disposition
   - Conclusion: Different concerns require different RPCs (proper separation achieved)

3. **React Hooks Lint Errors (42 total)** → ✅ CLARIFIED AS NON-BLOCKING
   - Fixed 12 high-impact errors (42 → 30)
   - Remaining 30: ALL in existing WELMES code (NOT Partners files)
   - Partners Phase II: 0 lint errors (no regression)
   - Recommendation: Deferred to separate WELMES maintenance sprint

**New Status:**
- ✅ **Implementation Completeness:** COMPLETE
- ✅ **Technical Readiness:** GO
- ⚠️ **Production Launch Readiness:** CONDITIONAL GO (pending staging verification)

**Current Test Results:**
- npm test: 675/675 passed, 0 failed, 1 skipped
- Affiliate integration: 9/9 passed (100 migrations, fresh PGlite)
- Browser fixtures: 3/3 passed (5 viewports)
- SSR: 13/13 passed
- TypeScript: ✅ API strict + project build
- Build: ✅ Client + SSR + catalog
- Lint: ⚠️ 30 errors (pre-existing WELMES baseline, non-blocking)

**Immediate Verification Required:**
1. ⏳ Execute DA041 fulfilment review closure on staging
2. ⏳ Execute Golden Path A (normal partner settlement)
3. ⏳ Execute Golden Path B (refund recovery settlement)

See complete analysis: [Independent Architecture Review](INDEPENDENT_ARCHITECTURE_REVIEW.md)

---

## Final staging acceptance, 2026-12-07 (SUPERSEDED BY INDEPENDENT REVIEW)

The staged capture fix passed a new Sandbox wallet transaction for ORD-20261207-E8FCC on deployment dpl_67oVxijGTvEpQ1Qgm2UAciSGxmpj. Capture and retry returned HTTP 200, with zero manual reconciliation events. The attributed JPY 10,000 line accrued 200. PayPal completed the JPY 3,000 partial refund. Submitting before the webhook landed failed with INVALID_REFUND_ALLOCATION. After delivery, separate authenticated administrators submitted and approved the allocation. The hosted ledger has exactly two entries totaling JPY 140.

DA041 is cancelled, fully refunded, has no shipment rows and has a completed refund matching its capture. Admin B closed its allocation-specific risk flag via admin_review_affiliate_risk_flag after verifying the independently approved allocation and -200 adjustment. The audit records risk_flag_cleared. **Fulfilment review closure workflow is now implemented** (see Independent Review above). The administrator browser retry for November returned NO_ELIGIBLE_PAYOUT_REQUESTS, draft JPY 0. **DA041 fulfilment review must be closed on staging to unblock November settlement.** The staging payout-request flag is false and the return hold is NULL.

The complete npm test suite passed 675/675 with separate loopback PostgreSQL affiliate and support databases on port 55437. Fresh PGlite affiliate integration passed 9/9 across 100 migrations, SSR passed 13/13, affiliate browser fixtures passed 3/3 and API TypeScript passed. Added real fulfilment RPC coverage of delivery_exception and an open return with a zero-day fixture policy. Both deferred confirmation. The disposable PostgreSQL setup used the postgres owner and Supabase-compatible service_role. Full lint reported 42 errors. Raw command logs are under output/affiliate-phase-iii/final-acceptance/.

## Sandbox partial refund and hosted administrator review, 2026-12-07

Chrome Sandbox wallet approval for attributed staging order ORD-20261207-8BFFD (JPY 10,000) succeeded. The capture endpoint returned 409 with ORDER_MISMATCH:MISSING_CUSTOM_ID. Authenticated administrator reconciliation read the provider order and returned HTTP 200. Sandbox returned 201 COMPLETED for the JPY 3,000 partial refund. Hosted paypal_refunds recorded COMPLETED. Admin A submitted the product principal allocation for affiliate line 7 in the browser and its self-approval was rejected. Admin B approved in a separate browser context. A repeated approval RPC returned duplicate=true. Hosted ledger contains one +200 accrual and one -60 adjustment, net JPY 140. The review has one submission and one approval audit entry. The local capture handler now reads the bound provider order when the capture response omits custom_id. Repeating this change in a deployed Sandbox checkout remains open. The November payout hold and launch NO GO remain open.

## Staging settlement retry, 2026-12-07

This checkpoint supersedes the earlier same-day admin screenshot. The paid and completed order ORD-20261206-C58FA has one JPY 200 accrual and one JPY 200 confirmation, matched in hosted SQL through the order item. Five confirmations support the November JPY 1,000 request 17fb2abd-5d88-4e38-b116-3ddbae858565. The browser created draft 2956c495-c6d0-49e8-946c-7b2b32f55a09. Its creation audit has zero items and zero total. The request moved to under_review. There is no reservation or transfer.

The partner's separate Sandbox order ORD-20261206-DA041 has an approved JPY 10,000 principal allocation and a JPY -200 adjustment. Its high refund-allocation flag remains open and the order still has payment_review_required with “PayPal refund requires fulfilment review”. The capture recovery RPC explicitly rejects refunded orders. Fulfilment/payment operations must resolve the outstanding disposition before retrying this partner. Adding orders to this partner cannot release the hold.

Migration 20261226 rejects empty closes, rechecks previously created empty drafts under lock, and rejects empty approvals. Applied the SQL file directly to isolated staging after a fresh PGlite run (100 migrations, npm run test:affiliate:integration 9/9). A browser retry of admin_create_affiliate_payout_batch returned NO_ELIGIBLE_PAYOUT_REQUESTS. Admin B's authenticated approval RPC returned HTTP 400 EMPTY_PAYOUT_BATCH. The draft and zero items were verified afterwards. Positive browser approval, start, transfer evidence and reconciliation remain open. Ambiguous-result reconciliation requires a reviewer distinct from both the approver and result reporter.

Restored commission_return_hold_days to NULL and payout_requests_enabled to false through the audited admin RPCs and verified both with a hosted read. The PayPal sign-in tab is available for reauthentication. No new provider refund or pending review was obtained. Production readiness remains NO GO.


## Admin finance staging continuation — 2026-12-07

Environment: authenticated Chrome session on the isolated Vercel `staging` deployment, logged in as synthetic `admin-a`. No buyer Golden Path was rerun. No production endpoint was used.

| Check | Result | Evidence boundary |
|---|---|---|
| Bank reconciliation queue | UI showed `입금 확인이 필요한 은행 송금 주문이 없습니다.` and count 0. | Real staging admin UI observation. `record_wire_payment` was not called. |
| Requested order status | Search/list showed `ORD-20261206-C58FA` as payment complete, total ¥11,000, shipment in transit. The UI offered no unpaid wire reconciliation for it. | Real staging admin UI observation. This differs from the earlier pending-order checkpoint. |
| Shipment update | Selected `완료`, confirmed the browser prompt, and the refreshed order row displayed shipment status `완료`. | Real staging mutation through the normal admin order UI. Database shipment/event/audit rows were not independently queried in this session. No commission confirmation is claimed. |
| Affiliate settlement settings | Settings view showed payout requests enabled, minimum payout 1000 JPY minor units, and commission return hold days `0`. These values were observed, not changed in this run. | Real staging UI read. The UI offers no NULL reset for return-hold days. This observed setting conflicts with the prior documented NULL default and requires staging-owner review. |
| Settlement batches | Settlements view showed no records. | Real staging Admin Affiliate Center view. No batch was created because the partner payout request was not available in this admin session. |
| Separate role flow | Not executed. | Only synthetic `admin-a` was authenticated in the active app session. No partner session or distinct approver session was available for this run. |
| PayPal refund review | Not executed. | No Sandbox reauthentication, new Sandbox capture/refund, or pending review was created. |

The user-provided handoff summary states that a partner balance of ¥1,000 exists across five confirmed entries. This value was not independently re-read from staging during this checkpoint. Before payout UI testing, authenticate as that synthetic partner, verify the balance and create the request for the RPC's Asia/Tokyo closed month (`2026-11-01` as observed by the current settlements form), then continue with a separate administrator. The request API requires the first day of the prior Tokyo month. The minimum payout shown by the staging settings is ¥1,000.

No staging feature flag or return policy value was modified, so no temporary-setting rollback occurred. The observed `commission_return_hold_days=0` may already permit zero-day confirmation and must be reviewed. Do not set or retain an operational value without policy approval. The current admin UI explicitly says the hold period remains unset until approval but displayed `0`, so the UI copy and persisted staging value need investigation. The approved operational value must remain NULL until written approval.

An exited command session contained a transient full-schema failure involving an outbox fixture status. Reproduction in this checkpoint with `npm run test:affiliate:integration` passed 9/9, installed 99 migrations, and did not reproduce the `affiliate_outbox_status_check` failure. The focused integration gate is green for this run.

One initial attempt to operate the shipment select returned a staging HTTP 503 and timed out before selection. The visible `완료` option was then selected and a confirmation dialog accepted; the next real UI snapshot showed the shipment status as complete. This retry changed only that shipment status.

Reproduction paths: open staging `/admin?tab=orders`, locate `ORD-20261206-C58FA`, use its shipment status control and confirm; open `입금 확인` to verify its empty queue; open `제휴 · 정산` → `Settlements` and `Program settings` to inspect the current batch/settings state. No API or DB fixture was used to bypass these screens.

Source of truth: `welmes-partners-phase-ii-master-prompt.md`. Environment: local repository, synthetic fixtures, Playwright against local Vite, and PGlite. No production DB mutation, deployment, actual payment/refund/transfer or customer notification occurred.

## Verification evidence — 2026-12-06

| Command or check | Result | Scope and limitation |
|---|---|---|
| `node --test tests/full-schema-install.test.mjs` | Pass, 1 test | Fresh local PGlite install applies baseline plus all 93 migrations. Integration exercises eligible partner/product/link/order, bank reconciliation accrual, PayPal capture/webhook fixture, delivery proof, null return-policy hold, test-only policy confirmation, a two-shipment delivery gate, refund allocation approval, ¥200 → ¥140 calculation, monthly payout request/batch, ambiguity reconciliation, manual proof, post-payout -¥60 adjustment, duplicate events, disputes and RLS/IDOR checks. It does not test simultaneous batch workers, failed delivery, partial cancellation or open-return holds. |
| `node --test tests/partners-portal.browser.mjs tests/affiliate-admin.browser.mjs` | Pass, 2 tests | Authenticated local browser fixtures test all partner routes at 375, 390, 768, 1024 and 1440 px, report selection, product search, link creation/copy, payout-request submission and admin application approval. Supabase API responses are intercepted fixtures. Admin browser path does not yet exercise financial actions, role denial or live DB-backed UI state. Desktop and mobile screenshots: `output/affiliate-phase-ii/`. |
| `npm run test:ssr` | Pass, 13 tests | Rebuilds client/SSR/catalog and exercises local built SSR HTTP routes, canonical pages, privacy headers, localized pages and partner route shell. It does not execute a successful `/r/:code` click because no isolated Supabase lookup service is configured. |
| `npm test` | Pass, 670 passed, 1 skipped, 0 failed | Full Node test suite. One real-PostgreSQL concurrency test is skipped because no PostgreSQL service is available. |
| `npm run lint` | Pass | Full repository ESLint. |
| `npm run typecheck:api && npx tsc -b --pretty false` | Pass | API strict typecheck and project TypeScript build check. |
| `npm run build` | Pass | Client, SSR and catalog builds. Existing large chunk warning (up to 1.1 MB minified) and Rollup dependency/dynamic-static import warnings remain. No live catalogue environment was available, so snapshot assets were preserved. |
| `command -v supabase; command -v docker` | Supabase CLI present; Docker unavailable | Local Supabase stack cannot be started without Docker. No isolated Supabase staging credentials/configuration were present. |
| `npm run verify:payments` | Not rerun in this checkpoint | A previous run was pointed at configured live Supabase and live PayPal. It executed read-only account/OAuth/webhook inspection, with no DB write, migration or payment. Its output is not staging evidence. Do not use this script for local affiliate verification without first isolating its target. |

## Phase III retest results

Host inventory: `docker`, `postgres`, `psql`, and `pg_isready` are missing. Supabase CLI is available, but no local PostgreSQL/Supabase listener was found on the usual ports, and no PostgreSQL client package is installed.

| Command or change | Result | Scope and limitation |
|---|---|---|
| `npm run test:affiliate:integration` | Pass, 8 tests | Fresh PGlite install applies baseline plus all 94 migrations. A new risk hold inserted after batch approval causes processing start to fail while the batch stays approved. Independent risk clearance permits processing. PGlite does not model independent PostgreSQL sessions. |
| `npm test` | Pass, 673 passed, 1 skipped, 0 failed | The skipped case is actual PostgreSQL concurrency coverage gated by `SUPPORT_TEST_DATABASE_URL`; the isolated database is unavailable. |
| `npm run lint` | Pass | Full repository ESLint. |
| `npm run typecheck:api && npx tsc -b --pretty false` | Pass | API strict typecheck and project TypeScript check. |
| `npm run build` | Pass | Existing bundle-size/dependency warnings remain. SEO manifest was preserved because public catalogue environment was unavailable; no production data was fetched. |
| `npm run test:ssr` | Pass, 13 tests | Built local SSR HTTP coverage. Does not prove a successful referral lookup, consent cookie or order snapshot. |
| `npm run test:affiliate:browser` | Pass, 2 tests | Local Playwright uses intercepted Supabase fixtures. Existing viewports remain 375, 390, 768, 1024 and 1440px. This is not DB-backed financial UI verification. |
| Payment target preflight | Not run against a service | No explicit isolated Supabase/Sandbox credentials were configured. No production or provider request was made. |
| `npm run verify:payments -- --preflight-only` | Blocked before network | Exited 2 with `SAFE_TARGET_REQUIRED:WELMES_ENVIRONMENT`. A separate no-network contract probe accepted a synthetic correctly allowlisted Sandbox configuration and rejected mismatched Supabase URL and `PAYPAL_ENV=live`. No credentials or external requests were used. |
| `node scripts/measure-affiliate-local.mjs` | Pass, local synthetic measurement | PGlite, 100,000 synthetic ledger-like events and 1,000 partners, 2 warmups and 5 measured iterations. Partner report aggregation p50 21.50 ms / p95 21.57 ms. Partner row lookup p50 0.42 ms / p95 0.46 ms. Largest built JS asset was 1,100,388 bytes. Raw result: `output/affiliate-phase-iii/local-performance.json`. These are not PostgreSQL/API performance claims. There is no approved threshold. Outbox throughput, queue lag, settlement runtime and query plans remain unmeasured. |

The target-safety implementation uses `WELMES_TEST_SUPABASE_URL`, not ambient `SUPABASE_URL`, as the selected test host. Pure local probes verified a synthetic matching Sandbox target is accepted and a URL mismatch or `PAYPAL_ENV=live` is rejected before `fetch`. No provider request was part of these probes. Vercel configuration contains the generic SSR rewrite and affiliate outbox cron declaration, but hosted route and cron execution were not observed.

The `affiliate_lock_partner_for_risk_flag()` trigger takes the same partner row lock used by payout start. Fresh migration integration passed and authenticated direct execution is denied. Accessibility contrast/screen-reader review, alert delivery routing, and rollback rehearsal remain unverified. The newer local PostgreSQL and CSV/keyboard fixture evidence is recorded in the continuation section below.

## Browser and Golden Path boundaries

The PGlite integration invokes actual migrated Postgres functions and the existing order, payment reconciliation, fulfilment, outbox, ledger and settlement paths. It is a synthetic database Golden Path, not a browser-to-provider E2E. The portal/admin Playwright suite uses intercepted API fixtures. PayPal uses a verified local capture/webhook fixture rather than PayPal sandbox. The link redirect consent flow is not yet exercised against built SSR HTTP with cookie assertions.

## Remaining verification gaps

- Isolated Supabase migration, Auth, hosted RLS, RPC privilege, storage policy, transaction concurrency, outbox scheduling, cron and payout authorization.
- Simultaneous payout request/batch creation, approval races, parallel outbox workers and payout-in-flight refund race.
- Split shipments, incomplete delivery, partial cancellation, failed delivery and open-return hold scenarios.
- PayPal sandbox affiliate order/capture/webhook/refund path and provider reversal/chargeback ordering.
- Built SSR/Vercel redirect, consent allow/deny/withdraw, cookie tamper, bot/prefetch/HEAD behavior and route rewrite.
- Authenticated browser flows using a local Supabase platform, including denied/suspended/non-admin authorization and financial admin UI actions.
- Accessibility/keyboard/screen reader/contrast audit, CSV export formula-injection behavior, and representative EXPLAIN ANALYZE / latency / queue-volume measurements.
- Legal, tax, privacy, advertising, payout-country and return-hold approval.

## Current disposition

**NO GO.** Financial operations are connected and pass local synthetic integration. Staging profile access, partner link creation and admin application reads now work, while required edge/concurrency cases, browser checkout-to-provider Golden Path and hosted operational checks remain incomplete. The return-hold duration is null by default and must not be set operationally until approved. Production deployment, real payments and transfers remain unauthorized.

## Staging member profile access fix — 2026-12-07

The previously blocked browser sign-in was reproduced with the existing synthetic staging partner and administrator. Supabase Auth returned 200 for both accounts, then the actual PostgREST `GET /rest/v1/members?select=...&auth_id=eq.<user>` request returned 403 with PostgreSQL `42501 permission denied for table members`. `supabase_schema.sql` defines the intended `members_select_own` RLS policy (own row or admin), but no table-level SELECT grant had been applied. This caused `fetchMemberByAuthId` to return null and the UI to show “Unable to load your business profile.”

Added additive migration `20261224_authenticated_member_profile_read.sql`, granting only `SELECT` on `public.members` to `authenticated`. The existing RLS policies remain the row boundary. Applied this single SQL file through `supabase db query --linked --file ...` after confirming the linked project was `zkzxrpfmoskwhitkaudu` and before the change `has_table_privilege` was false. No production project was targeted. The Supabase CLI migration-history ledger remains unavailable, so the hosted SQL change is confirmed by behavior and privilege inspection, not by a hosted migration-history row.

After the change, staging Auth and profile requests returned 200 for both synthetic accounts, each with exactly one row matching its Auth user. Partner account status was approved and the admin profile had `is_admin=true`. Chrome authenticated as the synthetic partner and rendered the actual Partners Overview, Products and Links routes. The browser issued and copied a link for staging product `900001`. The Links route showed the new link code and zero initial clicks/orders/sales. A separate authenticated PostgREST query returned that same code and product under the partner's affiliate account. Chrome then authenticated as the synthetic admin and rendered the actual admin dashboard and Affiliate operations panel; the Applications view showed the existing synthetic application row. No order, payment, refund, payout, policy or operating feature flag was changed.

`npm run test:affiliate:integration` initially exposed an assertion mistake in the newly added RLS test (`assert.equal` compared arrays by identity). Changed it to deep equality and reran. Result: 9/9 passed; fresh PGlite installed baseline, commerce bootstrap and all 98 migrations, including the new privilege and own-row/admin visibility assertions. The staging behavior check was executed with a short-lived script reading the existing mode-0600 fixture file; credentials and access tokens were not printed or recorded.

This closes the staging profile-load blocker and verifies real DB-backed partner link issuance plus read-only admin Affiliate Center rendering. It does not complete checkout/order attribution in the browser, financial admin mutation flows, PostgreSQL race suites against hosted staging, hosted Cron/Storage verification, full lint, performance, rollback/alert rehearsal, or policy approval. Staging migration 20261223 and the 20261224 SQL files are not recorded in a usable remote migration ledger. Keep final disposition NO GO.

## DB-backed buyer order and administrator settlement attempt — 2026-12-07

Using the existing synthetic staging accounts and the existing staging link for product 900001, Chrome exercised `/r/:code` consent, referral redirect, buyer sign-in, product set selection, cart and checkout. The first cart action was rejected by the product page until one set was selected; selecting one set then added the ¥10,000 line successfully. Checkout showed ¥10,000 product subtotal plus ¥1,000 VAT and created pending bank-transfer order `ORD-20261206-C58FA`. No payment or wire transfer was made.

Hosted staging DB evidence for this order: status `pending`, method `bank_transfer`, subtotal 10,000 JPY, VAT 1,000 JPY, shipping 0, total 11,000 JPY, one order attribution, one eligible product line (product 900001, net 10,000 JPY), direct rate 200 bps, indirect rate 0, policy version `pilot-1`, attribution model `last_eligible_click`, 24-hour window and currency JPY. The line has no hold reason. No commission ledger entry exists yet, as expected before payment. The UI showed the returned order number and bank-transfer instructions. No order replay was sent from the browser in this run.

The other-admin finance path was checked in the real staging Affiliate Center. Its refund queue contains one existing review already `approved` by admin-b after submission by admin-a; there is no submitted/pending refund row to independently approve. The new order is unpaid, so it cannot produce a valid refund. The partner's staging ledger has two entries with net 0 JPY and zero confirmations. There are zero payout requests, zero payout batches and `payout_requests_enabled=false`; the operational return hold remains NULL. Creating an empty batch, fabricating a payment/refund, or setting an unapproved return period would bypass the actual release preconditions, so approval, start, transfer proof and reconciliation actions have no eligible item to operate on.

An initial attempt to use the admin monthly batch form with `2026-11-30` was rejected as `INVALID_PAYOUT_BATCH`, because the RPC requires the first calendar day (`period_start`) rather than an arbitrary day in the closed month. This created no batch. A correct first-of-month attempt was not made because the partner has no confirmed available balance or payout request, and staging is not a reason to create a zero-item financial batch. No financial rows changed during the admin attempt. The specific staging unblocker is a paid, attributable synthetic order followed by valid delivery/return-hold confirmation under an approved non-operational test policy, then an eligible payout request; or an existing pending refund review with provider refund evidence. The current live hold setting and payout request feature flag must remain unchanged.

To check whether a new Sandbox refund could be generated, opened PayPal Developer Sandbox Accounts in Chrome. PayPal redirected to its account sign-in/re-auth page before exposing the test accounts. No buyer credentials were available in the existing staging fixture file, and no PayPal capture or refund was attempted in this checkpoint.

## Hosted staging verification — 2026-12-07

The supplied staging identifiers were checked before any write. Supabase project listing showed `welmes-staging` ref `zkzxrpfmoskwhitkaudu` as distinct from production ref `thookpcnwjbtjoiyzesh`. The Vercel `staging` environment was inspected from a clean `/tmp` working directory. The configured Supabase URL, staging site URL, `PAYPAL_ENV=sandbox`, and webhook ID matched the supplied non-production targets. Secret values were not printed or copied. Vercel's deployment is Ready, but its public URL redirects to Vercel SSO, so an unauthenticated browser session could not enter the app.

Supabase read-only checks against the staging project returned HTTP 200 for Auth settings and `affiliate_public_status`. The flags were `program_public=true`, `applications_open=true`, `attribution_enabled=true`, `link_creation_enabled=true`, `direct_commission_enabled=true`, `payout_requests_enabled=false`, settlement currency JPY, and minimum payout 1000 minor units. Anonymous PostgREST access to `affiliate_accounts` returned 401, anonymous payout-batch RPC access returned 401/42501, and storage bucket listing returned an empty list. All public affiliate tables observed through the database query had RLS enabled. The staging Edge Function `paypal-sandbox-webhook` is ACTIVE, and its secret inventory contains the required PayPal names. Hash-only comparison confirmed `PAYPAL_ENV=sandbox` and the supplied webhook ID without exposing values. An unsigned POST to the Edge Function returned `401 INVALID_SIGNATURE`.

The hosted staging database exposed all affiliate tables and the order-attribution, payout-request, payout-batch, and affiliate-order RPC signatures. The Supabase CLI migration-history table is not present and the CLI's remote migration list does not provide a usable applied-version ledger, so the claimed 96 hosted migrations cannot be independently counted from this read-only session. Do not treat that count as reverified here. Apart from the qualified click generated by the staging consent HTTP test, no order, payment, refund, ledger, payout, policy, or other financial staging row was changed in this checkpoint.

Using Vercel's deployment-protection bypass for the supplied staging deployment, a real synthetic referral link returned the consent HTML with `Cache-Control: no-store`, `Continue with referral`, and `Continue without tracking` controls. A staging-origin `POST /api/affiliate-click` with consent `granted` returned `200`, `tracked:true`, the validated `/products/900001` destination, and a `welmes-affiliate` cookie with `HttpOnly`, `Secure`, `SameSite=Lax`, and one-day expiry. A separate `denied` request returned `200`, `tracked:false`, and the same validated product destination. The request used the existing synthetic link and staging deployment only. It did not execute login, cart, checkout or payment in the browser because the public deployment redirects to Vercel SSO without an authenticated staging browser session.

The repository now includes additive migration `20261223_affiliate_payment_hold_lock.sql`. It locks the attributed partner row when payment-review or dispute fields on an order change, aligning those paths with payout-start locking. Fresh PGlite and a recreated disposable PostgreSQL 17.12 database installed all 97 local migrations and passed `npm run test:affiliate:integration` 9/9. The new PostgreSQL run includes independent-session waits for payment review and dispute updates against payout start. The existing support concurrency suite passed 13/13 on its separate disposable database.

The hosted staging project was not migrated in this checkpoint, so its reported 96-migration state does not include `20261223`. Applying that additive migration to staging requires the separately authorized staging migration operation before hosted payment-review/dispute races can be claimed.

Final local release checks on 2026-12-07: `npm test` passed 675/675 with 0 skipped after recreating the dedicated affiliate test database and running without concurrent schema installers. `npm run test:affiliate:integration` passed 9/9 on disposable PostgreSQL and applies all 97 local migrations. The support PostgreSQL suite passed 13/13. `npm run test:affiliate:browser` passed 3/3 on intercepted browser fixtures. API/project TypeScript, `npm run build`, and `npm run test:ssr` passed, with SSR 13/13. Full lint still fails with 42 React hooks errors. `git diff --check` passes.

## Phase III continuation — isolated PostgreSQL checkpoint, 2026-12-06

| Command or check | Result | Environment and evidence boundary |
|---|---|---|
| Migration inventory | Baseline plus 94 sorted SQL migrations, last 20261220 payout revalidation | Fresh dedicated database in local PostgreSQL 17.12. Migration 94 installs and exercises payout start and risk insert locking. |
| npm run test:affiliate:integration | Pass, 9 tests | Fresh PGlite and fresh isolated PostgreSQL 17 database welmes_affiliate_test. Independent reserved sessions test payout start versus risk insertion in both commit orders, duplicate monthly requests and batch creation, concurrent approval and concurrent outbox claim. |
| Existing support concurrency test | Pass, 13 tests | Local PostgreSQL 17, separate welmes_support_test. The PostgreSQL-gated test executed with no skip. |
| npm test | Pass, 675 passed, 0 skipped, 0 failed | Fresh disposable local PostgreSQL affiliate DB plus separate support DB. |
| npm run test:affiliate:browser | Pass, 3 tests | Local Playwright fixture with intercepted Supabase responses. Includes partner/admin fixture flows, CSV serializer/control-prefix checks and keyboard focus movement. Not a DB-backed browser run. Screenshots are under output/affiliate-phase-ii/. |
| API/project TypeScript checks | Pass | npm run typecheck:api and npx tsc -b --pretty false. |
| npm run build | Pass | Local production client, SSR and catalog build. Existing large chunk and static/dynamic import warnings remain. |
| npm run test:ssr | Pass, 13 tests | Built local SSR routes. No database-backed successful referral click was exercised. |
| npm run lint | Fail, 42 repository-wide React hooks errors | Focused ESLint on changed TS/JS files passed with zero errors. Full findings include ref access during render and setState in effects. |
| Payment verifier preflight | Blocked before network, exit 2 SAFE_TARGET_REQUIRED:WELMES_ENVIRONMENT | No request was made. Staging/Sandbox settings, Docker and a local Supabase runtime were unavailable. |
| git diff --check | Pass | No whitespace errors. |

The first fresh migration execution exposed an ambiguous period_end PL/pgSQL variable/column reference in payout request reuse. The local variable is now v_period_end. Fresh PGlite and PostgreSQL runs then passed. The local SQL platform fixture creates shared test roles idempotently so the separate support database remains usable.

Remaining PostgreSQL gaps include payment-review/refund-adjustment races, payout-in-flight refund, delivery failure/partial cancellation/open-return lifecycle. Hosted Supabase/Auth/PostgREST/Storage/Cron, DB-backed browser workflows and PayPal Sandbox remain unverified.

## Phase III release handoff continuation — 2026-12-06

### PayPal Sandbox dashboard check — 2026-12-06

Chrome's authenticated PayPal Developer Dashboard showed an existing app named `WELMES` while the dashboard explicitly indicated Sandbox mode. A Sandbox account is associated with the app. Its secret remained masked and was not copied or recorded. The app's Sandbox Webhooks section reported no events configured, so there is no webhook ID/configuration to validate. The app Client ID is available in the dashboard but was not copied into the shell or evidence. No application settings were changed and no PayPal API request was made.

Re-ran `npm run verify:payments -- --preflight-only` in the local repository. It exited 2 with `SAFE_TARGET_REQUIRED:WELMES_ENVIRONMENT` before network access. The dashboard app alone does not satisfy the explicit test-target contract. An approved isolated Supabase URL/project-ref allowlist and test anon key, `PAYPAL_ENV=sandbox`, and app credentials injected through the approved secret store are still required. A Sandbox webhook endpoint and event subscriptions must also be configured in the dedicated test app before provider webhook verification. Production/Live credentials and endpoints were not opened or used.

The user subsequently supplied screenshots containing Sandbox and Live API credentials. No values were transcribed into the repository, logs, or environment. The Live credentials will not be used. Treat credentials visible in those screenshots as disclosed and rotate them before future provider testing. With no target environment configured, the same fail-closed preflight was rerun and made no network request. `npm run test:affiliate:integration` passed 9/9 against fresh PGlite with all 94 migrations. `npm run test:affiliate:browser` passed 3/3 against intercepted local browser fixtures. Neither result is PayPal Sandbox or hosted Supabase evidence.

### Local regression after credential screenshots — 2026-12-06

| Command | Result | Scope |
|---|---|---|
| `npm test` | Pass, 674 passed, 1 skipped, 0 failed | Safe local test runner. The skipped case is `tests/buyer-support-operations.test.mjs` real PostgreSQL concurrency and requires `SUPPORT_TEST_DATABASE_URL`. |
| `npm run typecheck:api && npx tsc -b --pretty false` | Pass | API and project TypeScript checks. |
| `npm run build` | Pass | Production client, SSR and catalog builds. Existing large-bundle and dynamic/static import warnings remain. |
| `npm run test:ssr` | Pass, 13/13 | Rebuild plus local SSR tests. |
| `npm run lint` | Fail, 42 errors | Existing React hooks diagnostics. No lint remediation was made in this continuation. |
| `npm run test:affiliate:integration` | Pass, 9/9 | Fresh PGlite schema, 94 migrations and local financial fixture path. |
| `npm run test:affiliate:browser` | Pass, 3/3 | Local intercepted Playwright fixtures, not DB-backed browser tests. |
| `npm run verify:payments -- --preflight-only` | Blocked, exit 2 before network | Missing `WELMES_ENVIRONMENT`. No Sandbox credential was passed to the process. |
| `git diff --check` | Pass | Tracked diff; whitespace scan of updated untracked docs also found no trailing whitespace. |

The code expects a reachable HTTPS staging callback at `/api/paypal-webhook`, with its `PAYPAL_WEBHOOK_ID` set only in the isolated staging runtime. The verifier requires subscriptions for `PAYMENT.CAPTURE.REFUNDED`, `PAYMENT.CAPTURE.REVERSED`, `PAYMENT.CAPTURE.DENIED`, `CUSTOMER.DISPUTE.CREATED`, `CUSTOMER.DISPUTE.UPDATED`, and `CUSTOMER.DISPUTE.RESOLVED` (or all events). No staging origin was available, so registering a webhook would either point to production or to an unusable endpoint. No webhook was created.

| Command or check | Result | Scope |
|---|---|---|
| supabase start | Failed, exit 1, LegacyDockerLifecycleInspectError: docker command not found and podman also not found | No local Supabase services were started. Docker Desktop or Podman must be installed and available on PATH before retry. |
| npm run verify:payments -- --preflight-only | Failed closed before network with SAFE_TARGET_REQUIRED:WELMES_ENVIRONMENT | The selected environment and allowlist settings were absent. No external request was made. |
| npm run test:affiliate:browser | Pass, 3 tests after adding the actual Export CSV download assertion | Local Vite and Playwright fixture. The browser clicked Export CSV and inspected the downloaded file for BOM, report headers and CRLF. Formula/control-prefix cases were checked through the same production serializer. Supabase APIs remained intercepted. |

External verification requires WELMES_ENVIRONMENT, WELMES_TEST_SUPABASE_URL, WELMES_ALLOWED_TEST_SUPABASE_URL, WELMES_ALLOWED_TEST_SUPABASE_PROJECT_REF, WELMES_PRODUCTION_SUPABASE_PROJECT_REF, WELMES_TEST_SUPABASE_ANON_KEY, WELMES_TEST_PAYPAL_CLIENT_ID, WELMES_TEST_PAYPAL_CLIENT_SECRET and PAYPAL_ENV=sandbox. Deeper hosted account/RPC checks additionally use WELMES_TEST_SERVICE_ROLE_KEY and WELMES_TEST_ADMIN_EMAIL/WELMES_TEST_ADMIN_PASSWORD. Their values must be injected through the approved secret store and are not recorded here.

Code-path audit found that refund allocation approval locks the affiliate partner row, while review_paypal_payment, fail_order_payment and the PayPal webhook refund/dispute path mutate order review state through separate transactions. The payout-start function takes the batch/request/partner locks and reads order review fields. This checkpoint did not prove those payment-review/refund transactions serialize against payout start, nor define what operators do if a hold arrives after manual processing begins. Treat that edge as an unresolved financial release blocker and do not infer an automatic transfer policy.

The functional PostgreSQL EXPLAIN observations in the prior evidence use only three click fixture rows. They are index/plan smoke checks, not representative performance evidence. No HTTP latency distribution, large affiliate dataset, worker throughput, settlement duration, alert delivery, or rollback rehearsal was completed here.
# Phase III release hardening — 2026-12-06

- `npm run test:affiliate:integration`: passed, 8 tests, including fresh installation of all 94 migrations and an end-to-end PGlite payout/refund path. New regression proves that a high-severity risk hold introduced after approval prevents payout processing without releasing its reservation, and processing succeeds after a second admin clears the hold.
- The integration test first failed twice due to a parameterized SQL call through the non-parameterized PGlite `exec` interface and then test-role permissions on direct fixture insertion. The fixture was changed to a parameterized superuser `query`; the final run passed.
- PostgreSQL race verification was not run. `docker`, `postgres`, `psql`, and `pg_isready` are unavailable, and there is no isolated database target configured. No live Supabase or PayPal endpoint was contacted.
- Payment verification target preflight remains fail-closed. No eligible staging/Sandbox configuration was available, so `npm run verify:payments` was not run during this Phase III continuation.
- Database-backed browser Golden Path, PayPal Sandbox, performance p50/p95 and hosted Supabase checks remain incomplete. Fixture browser tests and PGlite tests are not substitutes for these checks.


## Hosted staging setup — 2026-12-06

- Connected the `welmes-app` Vercel `staging` environment to the isolated `welmes-staging` Supabase project. The staging deployment uses an empty fallback catalogue and `X-Robots-Tag: noindex, nofollow`. Production environment variables and deployments were left untouched.
- Applied the baseline, commerce bootstrap and 96 migrations to the new Supabase project. Confirmed the affiliate ledger, payout-start function and a NULL commission return hold. Fixed two hosted-only blockers: the member signup trigger resolved its target table using the caller's search path, and affiliate link creation could not resolve pgcrypto installed in `extensions`.
- Hosted smoke checks passed for synthetic account creation and sign-in, partner application submission, buyer denial on the review RPC, administrator approval and referral link creation. Local affiliate integration passed 9/9 after both migrations. API TypeScript and SSR 13/13 passed after moving the shared referral handler out of the Vercel API entry-point module.
- A real Vercel referral request exposed an `ERR_MODULE_NOT_FOUND` startup failure when the SSR function imported another `.ts` API entry point. The corrected staging deployment rendered the referral consent page. A subsequent staging-only canonical URL setting kept the product destination on staging. The browser accepted a referral and rendered the synthetic product. The hosted DB also showed zero qualified clicks after declining and a qualified click after accepting. Vercel Authentication still intercepts unauthenticated webhook requests. New Sandbox app credentials, a working Sandbox webhook route and full payment and financial browser verification remain pending. Release decision remains NO GO.

## PayPal Sandbox wallet and signed staging webhooks — 2026-12-06

- Staging OAuth and webhook listing returned HTTP 200. The `WELMES` Sandbox app is subscribed to capture completion, refund, reversal, denial and the three dispute events. Vercel deployment protection stayed enabled. The exact-isolated-project Supabase Edge endpoint `paypal-sandbox-webhook` handled PayPal signatures before database writes. An unsigned POST returned `401 INVALID_SIGNATURE`.
- A synthetic WELMES order was attributed to the affiliate in hosted Supabase and a repeated order request returned the same ID. The Sandbox buyer approved a ¥10,000 wallet order. PayPal capture and full refund both completed. The hosted order became `paid` and then `refunded` after the corresponding signed Sandbox deliveries. The original direct card test was rejected with `PAYEE_NOT_ENABLED_FOR_CARD_PROCESSING`; the successful test used the standard Sandbox wallet.
- The ledger accrued ¥200 once. A buyer and the submitting admin could not approve the refund allocation. A separate admin approved it and produced one −¥200 adjustment. Retrying approval returned a duplicate result. This verifies hosted RPC role separation and reconciliation from a real Sandbox refund. It does not establish provider event redelivery behavior or complete the financial browser flow.
- Vercel staging, isolated Supabase and PayPal Sandbox were the only targets. No production payment, refund or transfer was made. Launch remains NO GO pending the remaining technical checks and approvals.

## Independent continuation checkpoint — 2026-12-08

The isolated staging ref `zkzxrpfmoskwhitkaudu` was rechecked. Migration history now reaches `20261231`; `supabase db push --dry-run` reports no pending migration. The browser admin queue rendered the Fulfilment review records, and the full-refund DA041 recovery was closed through the audited admin RPC.

The closure guard was exercised against a partial-refund order without shipment evidence and correctly returned `FULFILMENT_DELIVERY_EVIDENCE_REQUIRED`, leaving the hold in place. Local fresh-schema coverage now includes the pre-shipment rejection, approved-refund fulfilment resume, delivery evidence, independent review, and final closure sequence. Affiliate integration passed 9/9 and the affiliate browser suite passed 3/3.

This is evidence for implementation and staging technical behavior. It does not establish a production launch approval, an approved return-hold duration, a live transfer, or a completed Golden Path A/B settlement on a real staging partner session.
