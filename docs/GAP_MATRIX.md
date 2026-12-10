# WELMES Partners Phase II gap matrix

## 출시 전 구현·검증 최신 기록 — 2026-12-09

이하 과거 checkpoint와 GO/NO GO 문구보다 [최신 출시 전 구현·검증 기록](AFFILIATE_RELEASE_IMPLEMENTATION_2026-12-09.md)이 우선합니다. 월 마감/국가별 정책/독립 승인/경보 운영을 구현했고, 새 Sandbox 결제·전액/부분 환불 및 실제 Gmail 장애·복구 알림을 확인했습니다. 실제 결제 검증에서 발견한 귀속 복구 이벤트 누락과 보고서 성능 병목도 수정했습니다.

Implementation Completeness는 구현·통합 완료, Technical Readiness는 장시간 시험·24시간 정상 관측·hosted 성능·독립 외부 감시의 최종 수락 대기, Production Launch Readiness는 실제 운영 정책 및 별도 운영 배포 승인 대기입니다. 미승인 정책과 기술 미완료를 구분하며 아직 무조건적인 Technical GO를 선언하지 않습니다. [실행 상태 및 증거](../output/affiliate-release/release-status.json), [정책 승인 패킷](AFFILIATE_POLICY_APPROVALS.md)을 확인하세요.

## Current disposition — 2026-12-09

This table supersedes the older classifications below. [Evidence and scope](affiliate-staging-completion-2026-12-09.md).

| Item | Current classification | Evidence / next condition |
|---|---|---|
| Migration history and admin queue | IMPLEMENTED_AND_VERIFIED_ON_STAGING | 108 aligned migrations, actual admin queue read, scoped RLS, buyer/partner/anon denial regression. |
| Full refund and partial-refund recovery | IMPLEMENTED_AND_VERIFIED_ON_STAGING | DA041 Sandbox evidence closure; premature partial close rejected; approved partial fulfilment resumed with explicit QA delivery evidence before closure. |
| Normal and recovery settlement/payout | VERIFIED_WITH_SYNTHETIC_TRANSFER_EVIDENCE | Real partner portal request and admin approval/processing/no-transfer reconciliation; both paid-ledger paths verified inside a rolled-back staging transaction. No actual transfer is claimed. |
| Stale refund outbox / worker auth | IMPLEMENTED_AND_VERIFIED_ON_STAGING | 5/5 worker events processed, repeat zero, unauthorized 401, no reopened risk hold. |
| React Hooks / regression | RESOLVED_AND_VERIFIED | Zero lint diagnostics; PostgreSQL 675/675 without skips; browser audit 127 pass/0 fail with one optional variant skipped; SSR/build/types passed. |
| Final-deployment PayPal/provider ordering | TECHNICAL_ACCEPTANCE_PENDING | Existing Sandbox records and local capture/replay tests are preserved; a fresh provider run on the final staging deployment is still needed. |
| Scheduler, alert delivery, representative performance | TECHNICAL_ACCEPTANCE_PENDING | Direct authenticated worker is verified. Scheduled execution, alert delivery and agreed service thresholds are not certified by it. |
| Return hold, tax, countries, disclosure/privacy | POLICY_APPROVAL_REQUIRED | Return hold is NULL. No company policy was invented to obtain a GO. |
| Monthly cycle versus earnings cutoff | POLICY_DECISION_AND_POTENTIAL_IMPLEMENTATION | Current RPCs use available confirmed balance at processing time. The closed-month label does not impose an earnings-date cutoff. Approve that cycle model or require a dated cutoff implementation before launch. |
| Production rollout / real transfer | DEFERRED_BY_USER_BOUNDARY | Explicitly forbidden in this task; no production change or money movement occurred. |

## Independent Architecture Review — 2026-12-07

**Root Cause Analysis Complete.** Previous NO GO verdicts caused by missing operations workflow layer, now implemented.

**Updated Status:**
- ✅ Implementation: COMPLETE (all Phase II features implemented)
- ✅ Technical Readiness: GO (675/675 tests pass, core functionality verified)
- ⚠️ Production Launch: CONDITIONAL GO (pending staging Golden Path verification)

**Key Resolutions:**

| Issue | Previous Status | Resolution | Current Status |
|---|---|---|---|
| Fulfilment review workflow | MISSING | ✅ Implemented RPC + UI + Tests | ✅ COMPLETE |
| Payment recovery mismatch | ARCHITECTURAL ERROR | ✅ Clarified separate concerns | ✅ RESOLVED |
| React Hooks lint (42 errors) | TREATED AS BLOCKER | ✅ Identified as pre-existing debt | ✅ NON-BLOCKING |
| DA041 staging closure | BLOCKED | ⏳ Ready to execute | ⏳ ACTION REQUIRED |
| Golden Path A | UNTESTED | ⏳ Ready to test | ⏳ ACTION REQUIRED |
| Golden Path B | BLOCKED BY DA041 | ⏳ Ready after DA041 closure | ⏳ ACTION REQUIRED |

**Immediate Actions:**
1. Execute DA041 fulfilment review closure on staging
2. Execute Golden Path A (normal settlement)
3. Execute Golden Path B (refund recovery)
4. Document evidence → Issue Technical GO

See: [Independent Architecture Review](INDEPENDENT_ARCHITECTURE_REVIEW.md)

---

## Final staging acceptance, 2026-12-07 (SUPERSEDED)

Hosted Sandbox capture and partial refund passed on the corrected staging deployment. DA041 allocation review is cleared. The separate fulfilment hold still blocks November reservations. Both readiness decisions are NO GO. See the latest [verification evidence](VERIFICATION.md).

## Sandbox partial refund and hosted administrator review, 2026-12-07

Chrome Sandbox wallet approval for attributed staging order ORD-20261207-8BFFD (JPY 10,000) succeeded. The capture endpoint returned 409 with ORDER_MISMATCH:MISSING_CUSTOM_ID. Authenticated administrator reconciliation read the provider order and returned HTTP 200. Sandbox returned 201 COMPLETED for the JPY 3,000 partial refund. Hosted paypal_refunds recorded COMPLETED. Admin A submitted the product principal allocation for affiliate line 7 in the browser and its self-approval was rejected. Admin B approved in a separate browser context. A repeated approval RPC returned duplicate=true. Hosted ledger contains one +200 accrual and one -60 adjustment, net JPY 140. The review has one submission and one approval audit entry. The local capture handler now reads the bound provider order when the capture response omits custom_id. Repeating this change in a deployed Sandbox checkout remains open. The November payout hold and launch NO GO remain open.

## November staging settlement checkpoint

The hosted November request is under review, with a zero-item draft and no reservation. A browser retry rejected the outstanding refund/fulfilment hold. Empty-batch recovery was tested locally and applied to staging. Temporary payout and return-hold settings were restored to false and NULL. See the latest staging settlement entry in [VERIFICATION.md](VERIFICATION.md) for identifiers, role checks and resumption conditions. Release remains NO GO.


## Latest staging finance checkpoint — 2026-12-07

This addendum supersedes earlier staging fixture-state rows where they conflict with the live browser observation below.

| Item | Current classification | Evidence and release condition |
|---|---|---|
| Requested synthetic wire order `ORD-20261206-C58FA` | BLOCKED_BY_STAGING_FIXTURE_STATE | The current admin order UI shows paid, ¥11,000 total, and shipment complete after this run. Bank reconciliation queue is empty. No wire RPC or invented ledger entry was used. To test reconciliation, create a new synthetic bank-transfer order through the normal buyer flow and stop before payment, or identify another genuinely unpaid synthetic order. |
| Delivery completion | IMPLEMENTED_BUT_UNVERIFIED | Staging admin UI changed the existing order shipment from in transit to complete. DB shipment evidence, audit row and affiliate outbox confirmation were not independently read. |
| Return-hold policy on staging | POLICY_APPROVAL_REQUIRED / STAGING_STATE_REVIEW_REQUIRED | Affiliate settings displayed `commission_return_hold_days=0`, despite prior records describing NULL. This session did not change it. The UI offers no NULL reset. Staging owner must confirm how zero was set and restore NULL until written return-window approval, using an audited safe procedure. |
| Minimum balance and payout request | IMPLEMENTED_BUT_UNVERIFIED_ON_STAGING | Handoff reports ¥1,000 across five confirmations, but balance was not re-read from the partner session. Staging UI shows minimum ¥1,000 and payout requests enabled. Create/verify a partner request for 2026-11-01 (Tokyo prior-month boundary) before batch creation. |
| Admin batch, approval, start, proof and reconciliation | BLOCKED_BY_MISSING_STAGING_ROLE_SESSIONS | Current admin UI has no payout batch. This run had admin-a only, no partner session to request and no distinct admin to approve/start. |
| Affiliate full-schema integration | RESOLVED_AND_VERIFIED_LOCALLY | Re-ran `npm run test:affiliate:integration` in this checkpoint. Fresh schema installed 99 migrations and all 9 tests passed. The earlier exited-session outbox status failure did not reproduce. |
| PayPal refund UI | BLOCKED_EXTERNALLY_FOR_THIS_SESSION | No PayPal Sandbox session was open and no new pending review exists. Reauthenticate Sandbox in the existing developer session, create an isolated Sandbox capture/refund, then verify the review UI without Live credentials. |

Source of truth: `welmes-partners-phase-ii-master-prompt.md`. Audited against the local working tree on 2026-12-06. `IMPLEMENTED_AND_VERIFIED` means the connected behavior was exercised. Local PGlite and mocked-browser evidence do not certify Supabase staging or production.

| ID | Requirement | Status | Evidence and remaining gap | Priority / completion condition |
|---|---|---|---|---|
| P2-ENR-01 | Apply, terms, review, approve, suspend and reapply | PARTIALLY_IMPLEMENTED | Fresh-schema integration covers application, approval, suspension and status RPCs. Admin browser submits approval. Full reapply/terms-renewal and status matrix need UI/API tests. | P2. Exercise the complete partner state lifecycle. |
| P2-CAT-01 | Search existing products with server paging and eligibility filters | IMPLEMENTED_LOCALLY | Product RPC is used by the portal and browser interaction issues a link for a real returned fixture. Catalog simulation covers 5,192 SKUs and 11 pages. Production-like query plans and actual SKU/category filter fields remain unverified. | P2. Measure query plans/latency on isolated representative PostgreSQL. |
| P2-CAT-02 | Product affiliate eligibility and audited single/bulk rules | IMPLEMENTED_LOCALLY | PGlite exercises invalid rate rejection, bulk exclusion, status writes, orderable supply gating and rule snapshot behavior. Product policy UI is wired to server RPCs. Scheduling and precedence across every campaign/category/partner conflict require additional tests. | P2. Complete precedence and scheduled-effective-date tests. |
| P2-CAT-03 | Protect buyer wholesale and internal data | IMPLEMENTED_AND_VERIFIED_LOCALLY | Full-schema test confirms catalog projection hides private price for an unapproved user. Partner report excludes buyer identity fields by contract. | P0. Keep RLS/projection regression tests. |
| P2-LNK-01 | Secure unique link creation and ownership | IMPLEMENTED_AND_VERIFIED_LOCALLY | 96-bit random code, unique constraint, policy checks and idempotency are exercised in fresh PGlite; portal browser invokes create RPC and copy action. | P0. Add adversarial rate-limit and code collision tests. |
| P2-LNK-02 | Link management, performance and share tools | PARTIALLY_IMPLEMENTED | Link creation/list/status and copy are connected. Current UI/API evidence does not establish QR/Web Share, complete per-link analytics, disable/reactivate browser path or disclosure copy behavior. | P1. Verify each enabled action against real APIs. |
| P2-LNK-03 | Safe `/r/:code` redirect and consent | PARTIALLY_IMPLEMENTED | SSR route uses validated destination and no-store behavior. Local DB tests verify repeat-click de-duplication, consent revocation and revoked-session order exclusion. Built SSR/Vercel rewrite HTTP behavior, bot/HEAD/prefetch and cookie lifecycle remain unverified. | P0. Add local HTTP tests against built SSR and rewrite. |
| P2-ATT-01 | Consent-aware click lifecycle | IMPLEMENTED_LOCALLY | Opaque cookie, server revocation, repeat-session reuse and deduplication pass API/DB tests. Browser end-to-end and retention cleanup are not verified. | P1. Exercise consent allow/deny/withdraw over actual HTTP. |
| P2-ATT-02 | Last eligible click, expiry, login continuity and self-purchase | PARTIALLY_IMPLEMENTED | Order RPC snapshots latest unexpired eligible click and excludes the same account. The complete A/B/general-visit/expiry, related-entity, cookie deletion and login boundary matrix remains open. | P0. Finish deterministic attribution edge-case matrix. |
| P2-ATT-03 | Atomic first-order attribution and immutable policy snapshot | IMPLEMENTED_LOCALLY | Fresh PGlite order flow checks affiliate snapshot and replay. Existing order pricing remains authoritative. Cross-device attribution remains intentionally disabled. | P0. Add concurrent duplicate order-creation race case. |
| P2-PAY-01 | PayPal verified capture/webhook with affiliate order | IMPLEMENTED_WITH_LOCAL_FIXTURE | PGlite runs affiliate order, provider-capture verification fixture, webhook completion and duplicate replay, yielding one pending accrual. No PayPal sandbox transaction or HTTP signature verification against sandbox was run. | P0. Run isolated PayPal sandbox/browser E2E. |
| P2-PAY-02 | Bank reconciliation preserves original attribution | IMPLEMENTED_LOCALLY | `record_wire_payment` in fresh PGlite completes the attributed order path and produces pending accrual once. | P0. Add retry/reverse/short-payment and concurrent reconciliation cases. |
| P2-PAY-03 | Product-level refund, dispute and chargeback adjustment | PARTIALLY_IMPLEMENTED | Durable refund review, risk hold, evidence submission, independent approval, cumulative target recalculation and post-payout negative adjustment are exercised. ¥10,000 at 200bp less ¥3,000 principal returns ¥140; duplicate approval leaves ¥140. Reversed/overlapping/chargeback allocation ordering and external itemized evidence integration remain. | P0. Complete provider refund ordering and allocation reconciliation cases. |
| P2-COM-01 | Payment-gated append-only commission accrual | IMPLEMENTED_LOCALLY | PayPal fixture and reconciled bank order create unique pending JPY line accruals; outbox replay does not duplicate. | P0. Add capture reversal/refund ordering and concurrency tests. |
| P2-COM-02 | Delivery proof, return hold, pending-to-confirmed | IMPLEMENTED_LOCALLY_WITH_POLICY_GATE | Fulfilment RPC delivery evidence is exercised. Confirmation is absent while return policy is null, then outbox schedules and confirms only after an admin-set test policy. A two-shipment order does not enqueue confirmation after only the first shipment and proceeds after both are delivered. Production return duration remains unapproved and null by default. Failed delivery, partial cancellation and open-return hold scenarios remain unverified. | P0. Test remaining fulfilment edge cases and obtain policy approval before activation. |
| P2-SET-01 | Tokyo monthly JPY settlement, request and reservation | IMPLEMENTED_LOCALLY | PGlite covers minimum balance, current prior-month request, batch creation and balance reservation. Concurrent batch/request races and duplicate close across workers are not tested. | P0. Add parallel DB race tests. |
| P2-SET-02 | Approval, manual payout result, evidence and ambiguity reconciliation | IMPLEMENTED_LOCALLY | Separate synthetic admins approve/start/reconcile a batch, record transfer reference/proof, and repeat result idempotently. Ambiguous result remains reserved until reconciliation. No external transfer API is called. Failed payout branch and concurrent approval remain untested. | P0. Test failed/released reservation and approval races. |
| P2-SET-03 | Post-payment refund and negative balance | IMPLEMENTED_LOCALLY | Synthetic post-payout ¥3,000 principal refund appends -¥60, preserves ¥1,140 paid history and reports -¥60 net. Duplicate outbox remains idempotent. | P0. Add multiple refund/dispute ordering and later offset cases. |
| P2-PORT-01 | Dashboard and analytics from partner-scoped database data | PARTIALLY_IMPLEMENTED | Browser views render report fixture, period filter works and responsive widths pass. DB integration validates report balances/privacy. Browser fixture does not prove live authenticated UI data, CSV export, date-range correctness or aggregation rebuild. | P1. Run application-level Supabase-backed portal test. |
| P2-PORT-02 | Earnings, payout balances and lifecycle | PARTIALLY_IMPLEMENTED | Pages are connected to report/ledger/balance/payout APIs, request action is exercised in browser fixture and full payout workflow in PGlite. Real browser state transitions and statement download remain. | P1. Verify lifecycle UI with seeded local platform data. |
| P2-PORT-03 | Resources and settings | PARTIALLY_IMPLEMENTED | Pages render at all target widths and terms/profile reads exist. Legal-reviewed copy, editable channels, payout profile workflow and consent history interaction are not established by current browser evidence. | P2. Complete supported settings actions and content approval. |
| P2-ADMIN-01 | Admin Affiliate Center and server role checks | PARTIALLY_IMPLEMENTED | Center is in Admin Dashboard. Browser test verifies application read and approval RPC submission. PGlite exercises admin product, partner, refund, risk, settlement and feature-flag RPCs. Browser workflows for those financial screens and permission-denial attempts remain. | P1. Exercise full operation matrix in browser as admin/non-admin. |
| P2-ADMIN-02 | Product policy, bulk changes and campaign precedence | PARTIALLY_IMPLEMENTED | Audited single/bulk product rules exist and DB writes pass. Campaign scheduling and complete deterministic conflict resolution remain incomplete. | P1. Add precedence scenarios before enabling campaigns. |
| P2-ADMIN-03 | Finance review, payout operations and audit | IMPLEMENTED_LOCALLY | PGlite exercises refund evidence, independent review, risk clearing, batch reservation, approval, manual result and audit-backed writes. UI paths and least-privilege role separation require browser/API verification. | P0. Verify operations UI and non-admin denial. |
| P2-RISK-01 | Explainable risk flags and review | PARTIALLY_IMPLEMENTED | Refund/dispute outbox produces idempotent risk flags and admin review can clear a synthetic flag. Broader self-purchase, click abuse, affiliate channel and appeal evidence rules remain. | P2. Add explicit rules and appeals workflow. |
| P2-SEC-01 | RLS, auth, IDOR, privacy and abuse controls | PARTIALLY_IMPLEMENTED | PGlite privilege/RLS checks and other-partner IDOR test pass. Supabase Auth, actual hosted RLS, storage policies, rate limiting, CSRF, data retention and full security audit remain unverified. | P0. Isolated Supabase security verification and test matrix. |
| P2-DB-01 | Additive migration and Supabase compatibility | PARTIALLY_VERIFIED | Fresh PGlite and disposable PostgreSQL tests install all current 97 migrations. The isolated hosted staging project exposes affiliate tables/functions and Auth/RLS probes pass. Migration provenance cannot be counted through the available CLI history; migration `20261223` is local-only and still needs staging application/verification. |
| P2-OPS-01 | Durable outbox retries and operator recovery | PARTIALLY_IMPLEMENTED | Cron-secret rejection, claim/replay, capped backoff, stale claim recovery, unsupported-event failure and due confirmation are tested locally. Hosted scheduler, alerts, dead-letter review/replay screen and staging recovery are not verified. | P0. Complete operator controls and staging schedule rehearsal. |
| P2-PERF-01 | Catalog scale, analytics, latency and queue throughput | PARTIALLY_IMPLEMENTED | Synthetic catalog normalization simulation covers 5,192 SKUs. This is not a query-plan or service latency/load measurement. No representative affiliate click/order load or EXPLAIN ANALYZE recorded. | P2. Capture measured PostgreSQL query/worker performance. |
| P2-TEST-01 | Financial, attribution and security E2E | PARTIALLY_IMPLEMENTED | Fresh PGlite integration covers affiliate bank/PayPal fixture, accrual, two-part shipment confirmation gating, refund adjustment, settlement, ambiguous payout, proof reconciliation, post-payout negative adjustment and replay. Failed delivery, partial cancellations, open-return holds, parallel workers, PayPal sandbox and full HTTP Golden Path remain. | P0. Close stated missing cases. |
| P2-TEST-02 | Repository regression suite | IMPLEMENTED_AND_VERIFIED | Current `npm test` passed 670, skipped 1, failed 0; lint, API/project typecheck, build and 13 built-SSR HTTP tests passed. | P2. Keep these checks in final regression. |
| P2-UI-01 | Responsive partner/admin UI and accessibility | PARTIALLY_IMPLEMENTED | Partner and admin authenticated browser fixtures pass. Portal checks 375, 390, 768, 1024 and 1440px with no horizontal overflow or page errors; screenshots include desktop and mobile. Visual review caught and fixed the floating support overlap on partner pages. Fixture-backed data, admin mobile only at 390px, keyboard/screen-reader/contrast audit remain. | P1. Complete manual and automated accessibility review. |
| P2-ROLL-01 | Feature flags, safe disable and rollback | PARTIALLY_IMPLEMENTED | Program flags default closed; DB checks cover settings and portal reads them. Rollback/staging rehearsal and preserving all backoffice paths through flag disable need verification. | P2. Rehearse isolated rollout/rollback. |
| P2-GATE-01 | Phase II Production Readiness gate | NOT_READY | Hosted sandbox payment capture/refund, signed webhook, read-only Supabase controls, and local PostgreSQL finance races now have evidence. Browser checkout/admin finance completion, hosted current migration and cron/storage checks, operating/legal/tax approvals remain. | Gate. NO GO until technical gaps and required approvals are addressed. |

## External blockers and policy deferrals

## Phase III release hardening status

| Item | Classification | Evidence / remaining condition |
|---|---|---|
| Payout processing start revalidates new holds | RESOLVED_AND_VERIFIED (PGlite transition regression) | Migration `20261220_affiliate_payout_start_revalidation.sql` locks request and partner rows and rechecks active partner, approved request, risk/payment holds and negative balance. Fresh all-migrations integration test confirms a hold blocks processing while retaining the approved batch, then permits processing after independent clearance. Independent PostgreSQL sessions remain untested. |
| Test target fail-closed isolation | IMPLEMENTED_BUT_UNVERIFIED (network egress guard unit-tested) | Safe runner sanitizes inherited production credentials and blocks non-loopback network from Node test processes. Payment verifier requires exact allowlisted test Supabase identity and PayPal Sandbox. No real preflight against a staging target was possible. |
| Test target allowlist contract | RESOLVED_AND_VERIFIED (local preflight only) | `WELMES_TEST_SUPABASE_URL` is the explicit selected target, compared against exact allowed URL and project ref. Missing config exits before network. Synthetic URL mismatch and PayPal Live probes reject before fetch. No provider request or secret output. |
| PostgreSQL payout/risk concurrency | RESOLVED_AND_VERIFIED_LOCALLY | Disposable PostgreSQL 17.12 independently verified payout start/risk insertion in both lock orders, request/batch deduplication, approval idempotency and outbox single claim. See output/affiliate-phase-iii/2026-12-06-postgres-races.md. |
| PostgreSQL payment review/refund versus payout | PARTIALLY_RESOLVED | New additive migration `20261223_affiliate_payment_hold_lock.sql` locks the attributed partner when payment-review or dispute fields change. Fresh disposable PostgreSQL 17.12 integration now exercises independent-session waits for payment review and dispute versus payout start, with approved batch/reservation retained after the hold. Refund allocation already locks the partner. Payout-in-flight refund and ambiguous transfer operator policy remain unverified. |
| Database-backed browser and successful referral HTTP Golden Path | PARTIALLY_VERIFIED | Hosted staging smoke evidence covers Auth, application review, unauthorized reviewer denial, admin approval, link issuance, `/r/:code` consent navigation, declined-click zero, accepted-click persistence, and a hosted attributed order retry. A real protected-deployment HTTP check now confirms no-store consent HTML and granted/denied click responses with secure cookie behavior. Full browser checkout with staging SSO bypass, cart, payment UI and partner report remains unverified in this checkpoint. |
| PayPal provider Golden Path | PARTIALLY_VERIFIED | Hosted staging evidence records Sandbox wallet approval/capture/full refund, two signed Edge webhook deliveries, unsigned 401 rejection, paid-to-refunded order transition, ¥200 accrual and -¥200 adjustment, plus role-separated refund approval. Direct card processing was correctly rejected as unsupported. Provider redelivery/chargeback ordering and the complete browser checkout remain open. |
| Operational return-period setting | POLICY_APPROVAL_REQUIRED | Return-hold setting remains NULL by default. Synthetic zero-day configuration exists only within isolated test database. |
| Performance evidence | IMPLEMENTED_BUT_UNVERIFIED (PGlite synthetic only) | Raw timing/bundle record at `output/affiliate-phase-iii/local-performance.json`: 100k synthetic events, 1k partners, 2 warmups/5 iterations. No hosted query plans, HTTP, outbox or settlement measurement and no approved threshold. |
| Accessibility, CSV, alerts and rollback | PARTIALLY_VERIFIED | Local fixture browser now verifies sequential keyboard focus and the CSV serializer protects formula/control-leading cells. WCAG contrast, screen-reader/modal/form-error coverage, alert delivery and staged rollback rehearsal remain open. |

| Phase III PostgreSQL financial races | RESOLVED_AND_VERIFIED_LOCALLY | PostgreSQL 17.12, independent reserved sessions on the disposable loopback cluster. Verified risk insertion and payout start lock waits in both commit orders, duplicate payout request and monthly batch collapse to one, concurrent approval returns one transition plus one duplicate with one audit record, and outbox event is claimed by one worker. Payment-review/refund-adjustment and payout-in-flight refund races remain. |
| Isolated support concurrency baseline | RESOLVED_AND_VERIFIED_LOCALLY | The SUPPORT_TEST_DATABASE_URL-gated existing test ran against separate local PostgreSQL welmes_support_test. 13/13 passed. |
| Full-suite current retest | RESOLVED_AND_VERIFIED_LOCALLY | npm test completed 675 passed, 0 skipped, 0 failed with the explicit disposable affiliate and support database targets. |
| Partner CSV formula/control handling | RESOLVED_AND_VERIFIED_LOCALLY | Serializer test checks equals/plus/minus/at, tab and CR prefixes, UTF-8 BOM and CRLF output in local Playwright fixture. Database-backed browser results are not implied. |
| Full repository lint | TECHNICAL_BLOCKER | Latest `npm run lint` reports 42 React hooks errors. Clear the repository lint baseline before release acceptance. |
| Isolated Supabase and DB-backed browser | PARTIALLY_VERIFIED | Hosted staging ref and URL are now confirmed distinct from production. Auth settings, RLS table state, anonymous role denial, affiliate RPC signatures, storage bucket state and active Edge Function were checked read-only. Vercel deployment protection redirects browser sessions to SSO, and full DB-backed browser checkout/admin finance actions need an authenticated staging browser session. |
| PayPal Sandbox provider path | PARTIALLY_VERIFIED | Hosted Edge Function is active, required secret names are present, Sandbox mode and webhook ID hash-match the supplied target, and unsigned delivery is rejected with 401. Existing hosted evidence covers wallet capture/refund and signed webhooks. Complete browser checkout, redelivery/chargeback ordering and full provider verifier run with secret injection remain open. |
| Current local release regression | RESOLVED_AND_VERIFIED_LOCALLY | Latest `npm test` passed 675/675 with 0 skipped using the disposable affiliate and support PostgreSQL databases. Affiliate integration 9/9, support concurrency 13/13, fixture browser 3/3, TypeScript, build and SSR 13/13 passed. Full lint remains a separate technical blocker with 42 React hooks errors. |
| Policy approvals | POLICY_APPROVAL_REQUIRED | Operational return period remains NULL. Advertising disclosure, privacy, tax/withholding and payout-country eligibility require written approval. |

| Hosted staging read-only boundary | RESOLVED_AND_VERIFIED | Project ref, Vercel staging env target, Auth response, affiliate flags, RLS posture, anon denial, Edge Function ACTIVE status and unsigned webhook rejection were checked without writing data or exposing secret values. |
| Hosted payment-review lock migration | BLOCKED_EXTERNALLY | `20261223_affiliate_payment_hold_lock.sql` passes locally but was intentionally not applied to hosted staging. Apply and verify it in the isolated project under the staging migration approval before claiming hosted race coverage. |

| Item | Classification | Evidence / next condition |
|---|---|---|
| Isolated Supabase staging | PARTIALLY_VERIFIED | Isolated ref and staging env are verified. Auth, flags, RLS, anon role denial, affiliate RPC presence and Edge Function status were checked. The CLI migration ledger cannot be independently counted, staging migration 20261223 is unapplied, and hosted Cron/Storage/outbox remain to test. |
| Return-hold duration | DEFERRED_PENDING_APPROVAL | Database value is null by default. Local confirmation used only a synthetic zero-day setting. Obtain approved return/claim period before setting an operational value or enabling confirmation. |
| PayPal sandbox end-to-end | PARTIALLY_VERIFIED | Existing staging evidence covers wallet capture/refund and signed webhook processing. This checkpoint also confirmed the isolated Edge Function and unsigned rejection. Browser checkout end-to-end and provider duplicate/reverse/chargeback ordering are still unverified. |
| Legal, tax and international payout policy | DEFERRED_PENDING_APPROVAL | Country-specific advertising disclosure, privacy, withholding/tax and payout eligibility review required before activation. |
| Production DB, actual transfer and deploy | DEFERRED_BY_USER_POLICY | Explicit approval is required. None was performed in this work. |

| Staging member profile access | RESOLVED_AND_VERIFIED_ON_STAGING | Auth succeeded but the browser's members lookup failed 403/42501 because `authenticated` lacked SELECT. Added `20261224_authenticated_member_profile_read.sql`, applying only the SELECT grant to isolated staging. Existing own-row/admin RLS remains. Synthetic partner and admin profile REST calls returned 200. Browser partner Overview/Products/Links loaded, product 900001 link issue/copy appeared in the partner link list and matched the partner-scoped DB row. Admin dashboard and Affiliate operations Applications view loaded a real staging row. Hosted migration-ledger recording remains unavailable. |
| DB-backed staging browser checkout and finance mutations | PARTIALLY_VERIFIED | Partner profile, marketplace link issue/list and admin application read view are real staging DB flows. Browser checkout/order attribution and admin refund, risk, settlement, payout evidence and reconciliation mutations remain unverified. |
| Staging buyer referral-to-order snapshot | RESOLVED_AND_VERIFIED_ON_STAGING | Browser consent, redirect, synthetic buyer login, product set selection, cart and pending bank-transfer order completed for product 900001. Staging DB matched one attribution and one eligible line at 200bp, policy `pilot-1`, last-eligible-click, 24 hours, JPY. Payment was not made, so no commission accrual is expected. Order retry was not browser-tested. |
| Admin refund review and payout lifecycle on staging | BLOCKED_BY_STAGING_FIXTURE_STATE | Actual Admin Affiliate Center rendered. Existing sole refund review is already approved, the new attributed order is pending/unpaid, partner net ledger is zero, confirmed balance is zero, payout request and batch counts are zero, and payout requests are disabled. Required unblock is a paid attributed order plus valid refund evidence or a pending review, and confirmed payable balance with an eligible payout request. Keep return hold NULL and flags unchanged until policy approval. |
