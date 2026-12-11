# WELMES Partners operations runbook

## Final operational result — 2026-12-11 14:44 UTC

**Alternate external Watchdog ACCEPTED.** cron-job.org automatically executed website and boolean Worker/Auth/finance health probes; actual Staging-only synthetic503 twice→one operator Gmail failure receipt14:41:09UTC→normal200→one recovery receipt14:42:13UTC. No job edit during that corrected incident; repeated-failure notification suppression and recovery passed. Production remained healthy, Staging drill=false and all3jobs restored5min. IndependentSupabaseobserver actual14:31/33 and14:41/43UTCcronruns succeeded and confirmed required2Productionjobs healthy. GitHubnative schedule remains0 and is not claimed repaired; alternate replaces its operating role. [Final acceptance](../output/lifetime-rc-20261210/activation-watchdog-acceptance-summary.json). Existing restrictedResend actual mail evidence remains valid; new provider key/password stored only in GitHubSecrets/Vault, raw values absent.

Production appSHA1d4dcb1, same-source secret redeploy dpl_3KddnQWXSkncHLkgzQr9yhkWUTV9 READY. Minimal Edgehealth source9c1db2b targeted4/4pass. Owner policies approved,3submissions pending real independent-admin review, only1admin currentlyexists. HostedStaging technicalPilot1newemailverified100bpsrelation/ledgerhashpreserved and closed; narrowCDNrevalidation accepted, broadcapacity/actualprice-stockedit/fieldCWV not certified. Commercial **NO GO / DISABLED** because Japan-specific professional/privacy/tax and actual company/processor facts remain unresolved; no generic approval request. First Payout **NO GO — DEFERRED — FIRST PAYOUT GATE**. No effective legal draft published and no funds.


## Lifetime delegated operation — 2026-12-11 latest

Business approval:1% Lifetime and future eligible product;¥1,000JPY minimum/carry;JSTmonth-end;planned next-month15th;30days from evidenced delivery;JPbankfees company-paid;overseas only after country clearance. Existing rights/rates/finance preserved. Monthly cutoff is not automatic transfer authorization. First actual payout staysblocked pending normal-calendar Hosted month-close/no-transfer payout/post-payout-refund test and separate payout approval. No money movement was performed.

Production3policy submissions OWNER-DECISION-20261211 are pending existing independent-admin review, not more business permission. No second administrator is fabricated. Affiliate and Privacy effective versions must not be published while the concrete Freelance Act/CivilCode/APPI/recipient-tax questions in AFFILIATE_POLICY_APPROVALS.md remain unresolved. The possible60day due-date conflict cannot be solved by redefining dates or keeping legally due balances below¥1,000 indefinitely.

Cookie signing secret nowexists as sensitiveProduction env; same-source dpl_3KddnQWXSkncHLkgzQr9yhkWUTV9 READY. FlagsOFF. Minimal public-health adapter is GET-onlyboolean/no-store and reads existingWorker/integrity/Auth; no keys/customer/order/ledgerdetails go to independentcron-job.org. Jobs receive no security-critical secrets. Third-party free service terms do not guarantee availability; independentSupabase observer and namedoperator/backup remain required. GitHubnative schedule hasnot recovered; keep its history truthful when retiring/replacing the old incident.

HostedStaging1issuer/1new synthetic member technicalPilot:real consent/signup/operator-inbox verification/permanent100bpsinvitation relation; ledger22/net5780/hash unchanged;flags andQApolicies closed. No7daycontinuous oractualcustomercommercialpilotclaim. NoProductioncustomer/payment/refund/payout generated.


## 출시 전 구현·검증 최신 기록 — 2026-12-09

이하 과거 checkpoint와 GO/NO GO 문구보다 [최신 출시 전 구현·검증 기록](AFFILIATE_RELEASE_IMPLEMENTATION_2026-12-09.md)이 우선합니다. 월 마감/국가별 정책/독립 승인/경보 운영을 구현했고, 새 Sandbox 결제·전액/부분 환불 및 실제 Gmail 장애·복구 알림을 확인했습니다. 실제 결제 검증에서 발견한 귀속 복구 이벤트 누락과 보고서 성능 병목도 수정했습니다.

Implementation Completeness는 구현·통합 완료, Technical Readiness는 장시간 시험·24시간 정상 관측·hosted 성능·독립 외부 감시의 최종 수락 대기, Production Launch Readiness는 실제 운영 정책 및 별도 운영 배포 승인 대기입니다. 미승인 정책과 기술 미완료를 구분하며 아직 무조건적인 Technical GO를 선언하지 않습니다. [실행 상태 및 증거](../output/affiliate-release/release-status.json), [정책 승인 패킷](AFFILIATE_POLICY_APPROVALS.md)을 확인하세요.

## Current handoff — 2026-12-09

Use the [current staging completion record](affiliate-staging-completion-2026-12-09.md), not the historical checkpoint below. Staging is at 108 aligned migrations, fulfilment/high-risk queues are clear and all 18 outbox events were processed by the authenticated worker. Do not replay the root-level recovery installers or the one-time synthetic fixture scripts against an already advanced fixture.

Physical and financial state are separate. Independently verified partial refunds can expose the dispatch form while the payment review remains held. Record the remaining goods' delivery before closing partial fulfilment review. The worker consumes approved refund allocations without reopening their risk review. Return-hold NULL still prevents new operational commission confirmations.

The payout lifecycle uses: one batch preparer, a different approver, a processing/result operator different from that approver, and for uncertain results a reconciler different from both the approver and result reporter. An ambiguous result therefore requires a third authorized administrator. Do not weaken those checks when only two accounts are available. Final statuses are `paid`, `failed`, or `reconciliation_required`; there is no separate `completed` batch status or submit-to-approval RPC in this implementation.

The latest QA batch is `failed` because no external transfer was initiated. Reservation net is zero and there are no persisted payout ledger entries. Keep its audit evidence. The verified paid-result paths were rolled back and must not be described as actual payments. Staging worker Secret is configured and direct invocation/authentication is verified; scheduled delivery and alert delivery remain separate acceptance checks.

## November staging settlement checkpoint

The hosted November request is under review, with a zero-item draft and no reservation. A browser retry rejected the outstanding refund/fulfilment hold. Empty-batch recovery was tested locally and applied to staging. Temporary payout and return-hold settings were restored to false and NULL. See the latest staging settlement entry in [VERIFICATION.md](VERIFICATION.md) for identifiers, role checks and resumption conditions. Release remains NO GO.


## Operating boundary

All program, enrollment, attribution, payout-request and international-payout flags default closed. Local implementation and synthetic tests are not a deployment authorization. Do not migrate production, deploy, charge/refund customers or initiate transfers without explicit approval.

The commission return-hold duration remains unset until the business/legal return policy is approved. An unset value blocks confirmation. The zero-day value used in the local integration test was synthetic only.

## Commission confirmation

`/api/affiliate-outbox` is the authenticated scheduled worker. It requires `CRON_SECRET` and `SUPABASE_SERVICE_ROLE_KEY`, claims at most 25 due events, recovers stale processing claims after five minutes and uses retry backoff. It also enqueues reevaluation for due commission confirmations.

Confirmation requires paid and non-cancelled order state, full shipment quantity allocation, delivered evidence for every shipment, no open return, no payment review/dispute, and an explicitly configured return-hold duration elapsed from delivery. Investigate `On Hold` records against shipment evidence, return cases and payment status. Never override the policy setting to clear one partner's payout.

Before enabling a deployed schedule, verify deployed environment variables, scheduler support, service-role grants, worker response, queue age and alert routing in isolated staging. The daily Vercel schedule is a repository configuration only and has not been observed in a hosted environment.

## Refund and dispute review

Provider refunds without product-principal allocation produce a durable outbox/risk-review item and do not guess a commission adjustment. The operator must attach verifiable line-level itemized evidence, eligible principal amount and evidence type. A second authorized administrator reviews and approves. Approval recalculates target commission from cumulative approved principal refunds and appends only the delta to the immutable ledger.

For a refund after payout, preserve the paid entry and append a negative adjustment. The negative net balance offsets future confirmed earnings. Do not request or attempt external recovery. Chargebacks and disputes remain held until provider status and evidence are reviewed. Repeated webhook or allocation approval should be idempotent. Reverse/overlapping provider events need provider reconciliation before a financial decision.

## Monthly settlement and manual payout

The settlement period is the previous calendar month in Asia/Tokyo. Only confirmed JPY ledger balance is eligible. Requests below ¥1,000 do not reserve funds and carry forward. Batch creation reserves requests transactionally. Do not treat reporting KPIs as a source of payable balance.

1. Review partner eligibility, ledger balance, holds, risk flags and payout profile authorization.
2. Create one period batch with a stable idempotency key and inspect its item count and total.
3. Have a separately authorized administrator approve the batch.
4. Mark processing only when the operator is ready to perform the separately approved manual transfer.
5. After independently verifying the provider/bank result, register the transfer reference and proof through the audited result operation.
6. If the outcome is ambiguous, record `reconciliation_required`. Keep funds reserved, contact the provider through approved channels and reconcile as paid or definitively failed. Never retry a transfer automatically while its outcome is unknown.
7. A definitive failure releases the reservation through an append-only release entry. Preserve all prior audit and ledger records.

No automated payout provider is connected. Tests use synthetic transfer references and paths only.

## Audit and recovery

Review affiliate audit records, refund/dispute risk queues, outbox failed rows, stale claims, batches awaiting approval/processing/reconciliation and ledger-to-request totals. Never edit or delete financial ledger rows directly. Use the authorized adjustment/reconciliation RPC with a documented reason and independent review where required.

Current UI has operations views for application review, product policy, attributed orders, ledger, refund/risk, payout batches, reconciliation, audit and feature flags. Browser evidence currently verifies application approval only; full financial operation UI and role-denial paths require further verification before operator onboarding.

## Verification commands

```sh
node --test tests/full-schema-install.test.mjs
node --test tests/partners-portal.browser.mjs tests/affiliate-admin.browser.mjs
```

These use local synthetic PGlite and intercepted-browser fixtures. They do not certify Supabase staging. `npm run verify:payments` must not be used against a configuration pointed at live Supabase or PayPal. The prior run contacted live read-only account/OAuth/webhook inspection endpoints and is not staging evidence.

## Staging prerequisites

- Provision an isolated Supabase project and dedicated PayPal sandbox application.
- Apply and verify migrations, grants, Auth, RLS, Storage, transactions, concurrent reservations, outbox and scheduled worker only in that isolated environment.
- Set and test the return-hold duration only after written policy approval.
- Configure secrets and alerts, then rehearse queue recovery, ambiguous payout reconciliation, rollback and feature-flag closure.
- Obtain legal, tax, privacy, advertising disclosure and payout-country approvals.
- Keep production changes, actual customer payments/refunds, transfers and deployment outside this runbook until separately authorized.
# Phase III test-target guardrails

Automated tests launched through `npm test`, `npm run test:ssr`, `npm run test:affiliate:integration` and `npm run test:affiliate:browser` receive a sanitized environment and a Node network guard that permits loopback only. Do not bypass `scripts/safe-test-runner.mjs` for verification commands that may reach a service.

`npm run verify:payments` requires `WELMES_ENVIRONMENT=sandbox|staging`, `WELMES_TEST_SUPABASE_URL`, exact matching `WELMES_ALLOWED_TEST_SUPABASE_URL` and `WELMES_ALLOWED_TEST_SUPABASE_PROJECT_REF`, a distinct `WELMES_PRODUCTION_SUPABASE_PROJECT_REF`, `WELMES_TEST_SUPABASE_ANON_KEY`, test-prefixed PayPal credentials and `PAYPAL_ENV=sandbox`. `SUPABASE_URL` is not used to choose the verification target. The preflight binds requests to the exact configured Supabase origin and PayPal Sandbox origin. Missing, Live or mismatched targets fail closed before requests. Local probes confirmed rejection of missing environment, a synthetic URL mismatch and `PAYPAL_ENV=live`. Never set a production project as the target or use read-only production probes as a substitute for staging.

`node scripts/measure-affiliate-local.mjs` creates a fresh PGlite database and writes synthetic timing plus current build asset sizes to `output/affiliate-phase-iii/local-performance.json`. Its results do not represent a PostgreSQL query plan, hosted API, worker or settlement measurement. The generated dataset is disposable and contains no connected service data.

The current lock order is payout batch, payout request, then affiliate partner. Risk flag insertion locks the affiliate partner before insert. Refund approval locks refund review, order line, then partner. Actual inter-transaction behavior must be confirmed against isolated PostgreSQL before relying on these paths for release.

Local PGlite integration is isolated and synthetic. It does not validate PostgreSQL independent-session concurrency, hosted Supabase policies or provider sandbox behavior. Keep those results labeled separately in verification reports.

## Phase III local PostgreSQL race verification

The Phase III continuation used PostgreSQL 17.12 on 127.0.0.1:55437 with a separate temporary data directory under the user cache. Dedicated databases were welmes_affiliate_test and welmes_support_test. The affiliate integration test is allowed to destroy and recreate only welmes_affiliate_test. Never repoint this test variable at any shared or hosted database.

Reproduce with a fresh affiliate database and the existing support fixture database.

```sh
psql -h 127.0.0.1 -p 55437 -U postgres -d postgres -c "drop database if exists welmes_affiliate_test" -c "create database welmes_affiliate_test"
AFFILIATE_TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55437/welmes_affiliate_test npm run test:affiliate:integration
SUPPORT_TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55437/welmes_support_test node scripts/safe-test-runner.mjs tests/buyer-support-operations.test.mjs
```

The PostgreSQL integration locks payout batch, then payout request, then partner during payout start. Risk-flag insertion locks the partner before inserting. Independent transactions verified both orderings, request and batch uniqueness, idempotent simultaneous approval and outbox SKIP LOCKED behavior. This does not prove serialization of payment-review updates or refund adjustment because those operations have distinct write paths and require explicit race tests.

The temp cluster is not a Supabase platform. Hosted Auth, PostgREST, RLS behavior under Supabase JWT roles, Storage, Cron, and DB-backed browser flows remain unverified. A direct supabase start attempt failed because Docker and Podman are both absent. Chrome dashboard inspection confirmed a `WELMES` PayPal Sandbox app and associated Sandbox account, but its Sandbox webhook list has no events configured. The secret remained masked. The user later supplied screenshots containing Sandbox and Live credentials. Treat them as disclosed and rotate before future provider tests. Do not use Live credentials. No isolated staging allowlist or test credentials were injected into the local runner. Payment preflight with target variables unset failed before network access. This dashboard observation is not provider verification. Continue to use the exact target allowlist and PAYPAL_ENV=sandbox contract before any provider validation.

Required staging/Sandbox settings are WELMES_ENVIRONMENT, WELMES_TEST_SUPABASE_URL, WELMES_ALLOWED_TEST_SUPABASE_URL, WELMES_ALLOWED_TEST_SUPABASE_PROJECT_REF, WELMES_PRODUCTION_SUPABASE_PROJECT_REF, WELMES_TEST_SUPABASE_ANON_KEY, WELMES_TEST_PAYPAL_CLIENT_ID, WELMES_TEST_PAYPAL_CLIENT_SECRET and PAYPAL_ENV=sandbox. Deeper checks additionally need WELMES_TEST_SERVICE_ROLE_KEY and WELMES_TEST_ADMIN_EMAIL/WELMES_TEST_ADMIN_PASSWORD. Provide these only through the approved secret store. Use synthetic buyer, partner and separate administrator accounts on the isolated project. A local Postgres process alone cannot supply Supabase Auth, PostgREST, Storage, scheduler or browser login.

The webhook receiver is `/api/paypal-webhook`. Register it only against the exact isolated staging HTTPS origin after staging exists. Set the resulting webhook ID as `PAYPAL_WEBHOOK_ID` in that isolated runtime. Subscribe to `PAYMENT.CAPTURE.REFUNDED`, `PAYMENT.CAPTURE.REVERSED`, `PAYMENT.CAPTURE.DENIED`, `CUSTOMER.DISPUTE.CREATED`, `CUSTOMER.DISPUTE.UPDATED`, and `CUSTOMER.DISPUTE.RESOLVED`, or all events. Do not register the production host for this test. The screenshots shared on 2026-12-06 expose Sandbox and Live credentials. Rotate the exposed keys before validation and inject only the new Sandbox app credentials into the approved secret store. Never use or inject Live credentials into a test runner.

For the current handoff, the isolated Sandbox app delivers directly to `https://zkzxrpfmoskwhitkaudu.supabase.co/functions/v1/paypal-sandbox-webhook`. Read-only checks on 2026-12-07 confirmed the `paypal-sandbox-webhook` function is ACTIVE, its required secret names exist, `PAYPAL_ENV` is Sandbox and the configured webhook ID hash-matches the supplied ID. An unsigned POST returned `401 INVALID_SIGNATURE`. The staging Vercel URL remains SSO-protected, so browser tests need an authenticated staging session or a separately approved Vercel protection bypass. Do not use the production Supabase ref or production deployment as a substitute.


## Current staging webhook route — 2026-12-06

The `WELMES` Sandbox app delivers to `https://zkzxrpfmoskwhitkaudu.supabase.co/functions/v1/paypal-sandbox-webhook`. This staging-only Edge deployment reuses the PayPal signature and event processing code. It requires the exact isolated Supabase project and `PAYPAL_ENV=sandbox`. Store `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` and `PAYPAL_WEBHOOK_ID` in that project's Edge Function Secrets. Retain Vercel deployment protection. Configure the same Sandbox app and webhook ID in Vercel staging. PayPal signs the delivery, so the Edge endpoint uses application-level signature verification and rejects unsigned requests before database writes. The staging Edge source can be retrieved from the isolated project's function deployment for maintenance.
