# WELMES Partners Phase II execution plan

## Lifetime 통합 최신 기록 — 2026-12-10

평생 1% 회원 추천은 별도 프로젝트 변경이다. [구현·검증 보고서](LIFETIME_AFFILIATE_REPORT_2026-12-10.md)와 [운영 전환 절차](LIFETIME_AFFILIATE_RUNBOOK.md)를 따른다. 기존 기록의 GO는 신규 Lifetime 공개 승인이 아니다. 로컬·독립 PostgreSQL·브라우저 및 hosted Staging 롤백 금융 검증을 기록했으며, 운영 공개 판정은 **NO GO**다. 운영 변경·배포·자금·알림·활성화는 수행하지 않았다.


## 출시 전 구현·검증 최신 기록 — 2026-12-09

이하 과거 checkpoint와 GO/NO GO 문구보다 [최신 출시 전 구현·검증 기록](AFFILIATE_RELEASE_IMPLEMENTATION_2026-12-09.md)이 우선합니다. 월 마감/국가별 정책/독립 승인/경보 운영을 구현했고, 새 Sandbox 결제·전액/부분 환불 및 실제 Gmail 장애·복구 알림을 확인했습니다. 실제 결제 검증에서 발견한 귀속 복구 이벤트 누락과 보고서 성능 병목도 수정했습니다.

Implementation Completeness는 구현·통합 완료, Technical Readiness는 장시간 시험·24시간 정상 관측·hosted 성능·독립 외부 감시의 최종 수락 대기, Production Launch Readiness는 실제 운영 정책 및 별도 운영 배포 승인 대기입니다. 미승인 정책과 기술 미완료를 구분하며 아직 무조건적인 Technical GO를 선언하지 않습니다. [실행 상태 및 증거](../output/affiliate-release/release-status.json), [정책 승인 패킷](AFFILIATE_POLICY_APPROVALS.md)을 확인하세요.

## Current execution checkpoint — 2026-12-09

The [independent staging completion](affiliate-staging-completion-2026-12-09.md) supersedes the historical milestones below. Code/design audit, guarded review closure, hold-scope verification, both simulated staging payout Golden Paths, React Hooks repair, authenticated outbox recovery and regression execution are complete for this change set.

Remaining acceptance work is explicitly bounded: fresh final-deployment PayPal Sandbox/provider ordering, observed scheduler/alert delivery and agreed performance criteria. Company policy approval and production rollout authorization are separate launch gates. Existing return hold remains NULL; no production API or actual transfer was used.

## Final staging acceptance, 2026-12-07

Hosted Sandbox capture and partial refund passed on the corrected staging deployment. DA041 allocation review is cleared. The separate fulfilment hold still blocks November reservations. Both readiness decisions are NO GO. See the latest [verification evidence](VERIFICATION.md).

## November staging settlement checkpoint

The hosted November request is under review, with a zero-item draft and no reservation. A browser retry rejected the outstanding refund/fulfilment hold. Empty-batch recovery was tested locally and applied to staging. Temporary payout and return-hold settings were restored to false and NULL. See the latest staging settlement entry in [VERIFICATION.md](VERIFICATION.md) for identifiers, role checks and resumption conditions. Release remains NO GO.


Requirements source: `welmes-partners-phase-ii-master-prompt.md`. Milestone acceptance is based on connected behavior and verification evidence, not artifact presence.

| Milestone | Scope | State and completion evidence |
|---|---|---|
| M0 — Handoff and requirement audit | Read source, prior reports, repo state, payment/catalog/schema boundaries, preserve existing work | Complete. Requirement IDs and remaining gaps are in `GAP_MATRIX.md`. |
| M1 — Enrollment, marketplace and links | Existing product eligibility, server search, link issuance/ownership, partner application | Implemented locally. Fresh PGlite and portal fixture browser checks pass. |
| M2 — Consent, redirect and order attribution | Link redirect, consent/revocation, signed cookie, buyer session and atomic order-line snapshot | Partially complete. Database consent/session/order behavior passes; built SSR HTTP rewrite/cookie flow and edge matrix remain. |
| M3 — Payment, accrual and refund | Verified PayPal/bank payment state, outbox, pending accrual, product refund review and ledger delta | Implemented locally with gaps. PayPal uses a provider fixture. Refund evidence/approval and ¥200→¥140 idempotency pass. Provider ordering, chargeback reconciliation and concurrency remain. |
| M4 — Fulfilment, confirmation and settlement | Shipment evidence, approved hold, monthly JPY, reserve/approve/manual payout/reconcile | Implemented locally with gaps. PGlite tests the connected workflow. Hold defaults null. Split shipment, failed delivery and races remain. No external transfer API is called. |
| M5 — Partner experience | Dashboard, products, links, analytics, earnings, payouts, resources, settings | Implemented and connected to reporting APIs. Fixture browser covers all routes/viewports and selected controls. Live Supabase browser flow, CSV, lifecycle states and accessibility remain. |
| M6 — Admin Affiliate Center | Applications, partner state, product rules, links/orders, ledger/refund/risk/settlement/payout/audit/flags | Implemented against server RPCs and DB reads. PGlite exercises finance RPCs. Browser test verifies application approval only; financial admin UI and role-denial tests remain. |
| M7 — Hardening and readiness | Regression, adversarial/concurrency, performance, staging, runbook and rollback | Partial. Disposable PostgreSQL 17.12 now validates payout/risk, payment-review/dispute lock ordering, duplicate payout request/batch/approval and outbox claim. Hosted staging read-only checks confirm the non-production ref, Auth, affiliate flags, RLS posture, anonymous denial, active Edge webhook and unsigned-request rejection. Existing hosted evidence covers Sandbox wallet capture/refund and signed webhook transition. Full repository lint still fails with 42 React hooks diagnostics. Vercel SSO blocks the remaining DB-backed browser checkout/admin UI replay, and provider redelivery/chargeback, hosted cron/outbox and policy approvals remain open. Final decision NO GO. |

## Current continuation order

1. Add the missing PGlite scenarios for split shipments, partial cancellation, failed delivery, open-return holds and settlement/worker concurrency.
2. Verify built SSR `/r/:code` consent and cookie behavior over HTTP, then complete the actual local browser-to-order path.
3. Add financial Admin Center browser interactions and denied-role checks using the same seeded test data.
4. Re-run the PayPal affiliate flow through the confirmed isolated Edge webhook and dedicated Sandbox app only after an approved Vercel staging browser session and secret-injected preflight are available. Do not use production ref or deployment.
5. Continue hosted staging verification with an authenticated browser session. Confirm cron/outbox scheduling, Storage policy and migration provenance. The staging project and read-only Auth/RLS/RPC/Edge checks are already identified.
6. Capture PostgreSQL query plans, worker metrics, Partners Center accessibility/CSV evidence, alert routing and rollback rehearsal, then update readiness. Keep the gate NO GO until technical and policy conditions pass.
7. Add PostgreSQL independent-session tests for payment-review/refund adjustment and refund during payout processing, then exercise delivery failure, partial cancellation and open-return hold outcomes.
8. Obtain isolated Supabase and PayPal Sandbox configuration, run DB-backed browser/provider Golden Paths only after the exact-target preflight passes, and separately record all written policy approvals.

The absence of staging blocks only hosted-platform verification. Local code and synthetic test improvements remain executable. Production database changes, external payment/refund/transfer and deployment remain prohibited absent separate explicit authorization.
