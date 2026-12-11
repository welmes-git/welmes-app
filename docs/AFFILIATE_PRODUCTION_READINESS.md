# WELMES Partners Phase II production readiness

## 최종 국내 사업 검토 — 현재

공동대표otaro@welmes.business를두번째Production앱관리자로초대·등록했다. 본인인증및3개사업정책독립승인은아직대기다. 기존일반사업/조건부활성화권한을재요청하지않는다. 일본법인발급자범위는JP/business국가정책+계정심사/clearance로제한할수있으나법인실질자동확인·구매자국가allowlist는없다. 해외지급OFF.

Hosted 지속 조회 용량은 **NOT ACCEPTED**다. 격리Staging5RPS/50가상세션 첫구간699.5초에3,497요청/35오류(33상품404+2타임아웃),1.0009%로자동중단했다.3배peak/후속구간NOT RUN. 상품p95 213ms이지만p99 4.95초이며오류를percentile로숨기지않는다. DB44표본연결최대24/60·활성4·잠금/교착0, Vercel676invocation중675hot/1cold, peak563/2048MB. 404origin11건은모두hot이며CDN404기록34건중23HIT/11MISS다. DB/메모리포화나coldstart원인이라고단정하지않는다. 실제fixture/배포는유지됐고중단후단건200; upstream일시실패시번들snapshot에없는합성ID의nullfallback가능성은있으나개별upstream원인은미확정이다. 금융22행/¥5,780/hash와추천4건보존. 추가코드수정·재부하·기능/회귀검증없음.

정식공개NO GO: 지급기한/최소액/보류의전문가판정, 실제등기주소·APPI처리업체/삭제사실·수취인세무, 공동대표본인승인과미수락용량이남았다. 한개의[전문가검토자료](AFFILIATE_POLICY_APPROVALS.md)에원문·예시·최소안·본인승인절차를모았다. 첫실제지급은NO GO—DEFERRED. Watchdog/Pilot/713/SSR14/Production배포검증을반복하지않았다.


## Final operational result — 2026-12-11 14:44 UTC

**Alternate external Watchdog ACCEPTED.** cron-job.org automatically executed website and boolean Worker/Auth/finance health probes; actual Staging-only synthetic503 twice→one operator Gmail failure receipt14:41:09UTC→normal200→one recovery receipt14:42:13UTC. No job edit during that corrected incident; repeated-failure notification suppression and recovery passed. Production remained healthy, Staging drill=false and all3jobs restored5min. IndependentSupabaseobserver actual14:31/33 and14:41/43UTCcronruns succeeded and confirmed required2Productionjobs healthy. GitHubnative schedule remains0 and is not claimed repaired; alternate replaces its operating role. [Final acceptance](../output/lifetime-rc-20261210/activation-watchdog-acceptance-summary.json). Existing restrictedResend actual mail evidence remains valid; new provider key/password stored only in GitHubSecrets/Vault, raw values absent.

Production appSHA1d4dcb1, same-source secret redeploy dpl_3KddnQWXSkncHLkgzQr9yhkWUTV9 READY. Minimal Edgehealth source9c1db2b targeted4/4pass. Owner policies approved,3submissions pending real independent-admin review, only1admin currentlyexists. HostedStaging technicalPilot1newemailverified100bpsrelation/ledgerhashpreserved and closed; narrowCDNrevalidation accepted, broadcapacity/actualprice-stockedit/fieldCWV not certified. Commercial **NO GO / DISABLED** because Japan-specific professional/privacy/tax and actual company/processor facts remain unresolved; no generic approval request. First Payout **NO GO — DEFERRED — FIRST PAYOUT GATE**. No effective legal draft published and no funds.


## Autonomous activation latest checkpoint — 2026-12-11

Owner business policies and conditional launch/Pilot/config permissions are approved; do not re-request them. Production cookie-secret registration and same-source redeploy dpl_3KddnQWXSkncHLkgzQr9yhkWUTV9 READY, targeted smoke200 and flagsOFF. GitHub native schedules still0; alternate free independent scheduler has real Production website and boolean worker/Auth health200 scheduled runs. Safe Staging alarm/recovery acceptance is recorded separately. Small no-secret/no-PII health adapter targeted4/4 passed; no financial/schema redesign/full suite.

Short Hosted Staging technical Pilot1issuer/1new test member completed real consent/email-confirmed100bps permanent referral; original ledger22/net5780/hash unchanged, then flags/QA policies closed. Indexable StagingCDNHIT64ms p95 over6sequential reads and normal stale/revalidation demonstrated; capacity50user/3xpeak remains unaccepted. Commercial launch staysNO GO due concrete Japanese freelance-payment/contract/tax and APPIcross-border/retention findings, missing factual company/processor details and existing independent-admin gate. Existing legal sources updated as unpublished review drafts. First payoutNO GO—DEFERRED. Latest policy register/Runbook supersede historical business-approval-pending entries below.

## Final activation approval checkpoint — 2026-12-11 13:44 UTC

Production remains DEPLOYED at1d4dcb14368adeb97746eca711cbd03256341348; acquisition/invitations/payout and other affiliate flagsOFF. Native Watchdog schedule count still0 after elapsed slots; active main/cron/Actions/variables and GitHub Status normal, underlying cause unproven. Resend opened/resolved/dedup receipts reused, independent observer detects the still-open stale scheduler. No new application code, full regression, alarm drill or performance workload.

Production reads confirm dormant pilot-1 direct200bps/indirect100bps, active product rules0, boundaryNULL; fixed Lifetime100bps begins only with the prospective product100bps boundary approval. ¥1,000/JPY/JST month close, holdNULL, country/global approvals and partner clearances0, international/payoutOFF. Production AFFILIATE_COOKIE_SECRET is absent from env-name metadata and must be securely provisioned before acquisition. Google may remainOFF for an email-only Pilot.

Only unresolved Hosted CDN freshness/representative cold-warm rendering, actual consent/email/referral/partner acceptance and existing sustained capacity remain; representative public/mobile/admin read-only smoke is already complete. Human legal/privacy/tax/business approvals, global-flag Pilot exposure acceptance and separate activation authorization remain. Proposed 1JP Affiliate/3buyers/7days Pilot has manual caps and no buyer allowlist. [One final checklist](LIFETIME_AFFILIATE_RUNBOOK.md#operator-approval-checklist). Commercial NO GO/DISABLED; First Payout NO GO — DEFERRED — FIRST PAYOUT GATE. Earlier checkpoints below are historical.

## Latest Watchdog acceptance — 2026-12-11

Restricted Sending-access/welmes.business key and GitHub Secret are configured; existing keys untouched. Actual opened/resolved Gmail INBOX receipts, repeated-fault dedup and recovery/incident close passed. Production probes remain healthy and all new referral/invitation/payout flagsOFF. Native GitHub schedule event still0: final Watchdog scheduling acceptance is **NOT ACCEPTED**, with independent missing-schedule alert delivered. No app changes/full regression repeated. Commercial Launch remains **NO GO**; law/privacy/business/Pilot approval gates remain. [Summary](../output/lifetime-rc-20261210/watchdog-acceptance-summary.json).

## Actual deployment status — 2026-12-11

Deployment Readiness **GO**; Production **DEPLOYED**, actual SHA1d4dcb14368adeb97746eca711cbd03256341348, Vercel dpl_8gaCLeEhrWQ5RR7DCv6AGJv8YX3i READY. Approved RCc5c6ec3 application files remain identical; later commit is external-Watchdog configuration only. Seven migrations applied atomically, data/finance preserved, acquisition/invitation/payoutOFF. Core limited read-only Smoke **PASS**. Commercial Launch Readiness **NO GO**, launch **DISABLED**; First Payout **NO GO — DEFERRED — FIRST PAYOUT GATE**. External fault/dedup/recovery and Gmail receipts pass; native schedule event is still absent and not accepted. Legal/privacy/pilot/capacity gates remain. Latest Lifetime report/manifest supersede the older statuses below.

## 2026-12-11 Commercial readiness update

**Deployment execution checkpoint:** current Production source/schema and backup are unchanged;578-file Production dry input matches RC. Chrome DevTools existing-session admin/public product and390px checks passed before deployment. Production Google OAuth remains disabled and payout/acquisition flags stay off. Explicit Production DB/main/Push/deployment approval was requested under user section9 and is pending. Production Deployment=NOT DEPLOYED; post-RC Smoke=NOT RUN; Commercial Launch=DISABLED; First Payout=NO GO — DEFERRED. No full regression rerun or app change. See the latest Lifetime report/manifest for current evidence.

Final merged RC is c5c6ec354689867726f7b0e85151581e30af031d; deployed app source09a0441a496f8c096935e2fdb6d480bef1f157a1, READY Staging dpl_9VvDXV5oEDYbvcvxW3hjLhwiDFLq in hnd1. Full regression713/713, SSR14/14, admin browser13/13, Watchdog13/13, isolated 7-file upgrade rehearsal, build/lint/API types and125 migration preflight passed. No Production deployment, remote push or main merge was performed. The previous Production source was merged only into the isolated RC branch. See the Lifetime release manifest.

| Readiness gate | Current result | Evidence / remaining condition |
|---|---|---|
| **Deployment Readiness** | **CONDITIONAL GO** | Production sourcef40ac79 merged into isolated RC c5c6ec3 with no file-tree changes;713/14 regressions, fresh native current-DB restore+7file transaction and all160table/71,864row hashes preserved. Current encrypted DB/Storage delta and iCloud destination/provider upload verification passed. Obtain explicit Production code/schema approval, verify runtime credential/setting ownership, repeat timestamped pre/post rollout smoke with acquisition/invitations OFF. |
| **Commercial Launch Readiness** | **NO GO** | Legal/privacy/tax, launch-country, return-hold and finance approval evidence is pending; the 50-user/3x-peak sustained workload is incomplete; GitHub watchdog has not been pushed/enabled/schedule-tested; the existing Chrome access host was unavailable; indexable public product SSR and field LCP are not measured. The final Staging synthetic product p95 was 1.945s over 30 low-concurrency reads, with no errors, but does not certify public-product CDN or customer-field performance. |
| **First Payout Readiness** | **NO GO — DEFERRED — FIRST PAYOUT GATE** | User-directed same Hosted order normal month-close, virtual payout and provider refund-after-payout remain unverified until after 2027-01-01. Do not alter time, order dates, thresholds or settlement rules. Complete the normal-calendar test before the first real commission payment. |

Changes in the latest implementation checkpoint are limited to a 15-second per-instance public product projection cache, coalesced SSR reads, cache-projection validation, separate product load/render `Server-Timing`, and Vercel `hnd1` placement matching both Supabase projects in `ap-northeast-1`. No member wholesale price, customer identifier, affiliate cookie or attribution enters that cache. UI changes use the existing design system, promote “Refer Once. Earn for a Lifetime.” and remove the static ¥100,000 / ¥1,000 example. The 38 Lifetime dashboard labels now exist in all 13 locales. The public programme landing copy remains primarily English, and legal copy is still an unapproved Korean draft.

The final full regression result is 713/713, zero failures and zero skips, including independent isolated PostgreSQL sessions. Focused post-integration admin browser (13), Watchdog unit (13), policy/operations (16), SSR cache/privacy (23), partner mobile browser (1), and build/lint/API types/migration checks are recorded in the latest report. Final integrated source regression passed 713/713 with zero failures or skips; SSR14/14, build/lint/API types and migration preflight passed. Current native Production backup/restore+7-file transaction, encrypted Storage delta and iCloud upload/hash verification passed. Final operator rollout approval, runtime credential/environment review and external operating acceptance remain.

## Final Lifetime RC follow-up — 2026-12-11

[Latest report](LIFETIME_AFFILIATE_REPORT_2026-12-10.md) now records RC `dd3c02f`, **707/707 tests (0 skips)**, SSR14/14, completed remaining Hosted Google matrix and a minimal cancellation-retry fix. Staging migration20270120/Edge worker8 add missing-referral/accrual/refund/Webhook/payout monitoring; actual fault503→inbox→normal retry→200→resolved inbox→admin receipts were verified. Hosted API/burst reads pass bounded smoke; product SSR initial iad1 p95≈5.1s; final hnd1 synthetic fixture p95=1.945s and p99=2.187s over30 reads. Sustained capacity and representative public-product field performance remain unaccepted. The actual Sandbox order now has persisted synthetic delivery evidence, net¥1,500 and preserved ledger; normal hold/JST calendar block its confirmation/payout lifecycle. **NO GO remains:** same-order normal month-close/no-transfer payout/post-payout refund, full performance/external-watchdog operating acceptance, written legal/privacy approvals and separate Production approval. Acquisition stays closed, referral3/ledger22 and legacy history preserved. All operator actions are in the [single checklist](LIFETIME_AFFILIATE_RUNBOOK.md#operator-approval-checklist). Earlier claims below are historical.

## Lifetime 통합 최신 기록 — 2026-12-10

평생 1% 회원 추천은 별도 프로젝트 변경이다. [구현·검증 보고서](LIFETIME_AFFILIATE_REPORT_2026-12-10.md)와 [운영 전환 절차](LIFETIME_AFFILIATE_RUNBOOK.md)를 따른다. 기존 기록의 GO는 신규 Lifetime 공개 승인이 아니다. 로컬·독립 PostgreSQL·브라우저 및 hosted Staging 롤백 금융 검증을 기록했으며, 운영 공개 판정은 **NO GO**다. 운영 변경·배포·자금·알림·활성화는 수행하지 않았다.


## 출시 전 구현·검증 최신 기록 — 2026-12-09

이하 과거 checkpoint와 GO/NO GO 문구보다 [최신 출시 전 구현·검증 기록](AFFILIATE_RELEASE_IMPLEMENTATION_2026-12-09.md)이 우선합니다. 월 마감/국가별 정책/독립 승인/경보 운영을 구현했고, 새 Sandbox 결제·전액/부분 환불 및 실제 Gmail 장애·복구 알림을 확인했습니다. 실제 결제 검증에서 발견한 귀속 복구 이벤트 누락과 보고서 성능 병목도 수정했습니다.

Implementation Completeness는 `IMPLEMENTED_AND_INTEGRATED`, Technical Readiness는 기능·보안·migration·read-only staging smoke 기준 `CONDITIONAL_GO_FUNCTIONAL_ONLY`, Production Launch는 `POLICY_AND_ROLLOUT_APPROVAL_PENDING`입니다. 24시간 관측, 부하, hosted capacity 및 실제 외부 watchdog schedule/alert 수신은 통과로 세지 않습니다. [실행 상태 및 증거](../output/affiliate-release/release-status.json), [정책 승인 패킷](AFFILIATE_POLICY_APPROVALS.md), [production rollout review checklist](AFFILIATE_PRODUCTION_ROLLOUT_CHECKLIST.md)을 확인하세요.

## Current assessment — 2026-12-09

Earlier decisions below are historical. The [independent completion record](affiliate-staging-completion-2026-12-09.md) contains the current evidence and limitations.

- **Implementation Completeness:** core affiliate/review/settlement functions integrated and verified after structural fixes; latest staging smoke confirms 118 aligned migrations and local lint passes.
- **Technical Readiness:** **CONDITIONAL GO — FUNCTIONAL ONLY.** Existing local PostgreSQL, affiliate/browser/SSR, lint, TypeScript and build results pass, and the 2026-12-09 read-only staging smoke confirms 118 aligned migrations, public status RPC 200, active worker/monitor schedules and empty operational queues/reviews. The payout ledger remains empty; rollback-only and failed reconciliation evidence does not represent a real transfer. The admin screen smoke awaits Chrome host/auth recovery.
- **Explicitly excluded or unverified:** clean 24-hour observation and load testing are `skipped_by_user`; hosted capacity and external watchdog schedule/alert receipt remain unverified. These are not passes or capacity/reliability claims.
- **Production Launch Readiness:** NO GO / approval pending. Return-hold, payout-country/tax and disclosure/privacy policy remain unapproved. Production deployment and actual funds were explicitly excluded.

The 2026-12-09 read-only smoke shows no open/high-risk reviews, no undelivered alerts, all 20 outbox rows processed, no paid ledger entries and no transfer reference. One batch remains `failed` after a no-transfer rollback/reconciliation. Its presence is retained as evidence; it is not counted as a payout or as an active paid batch. The worker/monitor schedules remain active.

## Final staging acceptance, 2026-12-07

Hosted Sandbox capture and partial refund passed on the corrected staging deployment. DA041 allocation review is cleared. The separate fulfilment hold still blocks November reservations. Both readiness decisions are NO GO. See the latest [verification evidence](VERIFICATION.md).

## Sandbox partial refund and hosted administrator review, 2026-12-07

Chrome Sandbox wallet approval for attributed staging order ORD-20261207-8BFFD (JPY 10,000) succeeded. The capture endpoint returned 409 with ORDER_MISMATCH:MISSING_CUSTOM_ID. Authenticated administrator reconciliation read the provider order and returned HTTP 200. Sandbox returned 201 COMPLETED for the JPY 3,000 partial refund. Hosted paypal_refunds recorded COMPLETED. Admin A submitted the product principal allocation for affiliate line 7 in the browser and its self-approval was rejected. Admin B approved in a separate browser context. A repeated approval RPC returned duplicate=true. Hosted ledger contains one +200 accrual and one -60 adjustment, net JPY 140. The review has one submission and one approval audit entry. The local capture handler now reads the bound provider order when the capture response omits custom_id. Repeating this change in a deployed Sandbox checkout remains open. The November payout hold and launch NO GO remain open.

## November staging settlement checkpoint

The hosted November request is under review, with a zero-item draft and no reservation. A browser retry rejected the outstanding refund/fulfilment hold. Empty-batch recovery was tested locally and applied to staging. Temporary payout and return-hold settings were restored to false and NULL. See the latest staging settlement entry in [VERIFICATION.md](VERIFICATION.md) for identifiers, role checks and resumption conditions. Release remains NO GO.


## Staging administrator finance checkpoint — 2026-12-07

The buyer Golden Path was not rerun. In the authenticated isolated staging admin UI, `ORD-20261206-C58FA` was already paid and in transit, while the wire reconciliation queue was empty. The order was marked shipment complete using the normal admin status control and the refreshed UI showed completion. The database shipment row, confirmation outbox processing, ledger confirmation and audit record were not queried, so this does not close the delivery-to-finance verification gate.

The staging settings screen displayed a ¥1,000 minimum payout, payout requests enabled, and a zero-day return hold. The hold was not changed in this run. Earlier documents describe the return hold as NULL, so the discrepancy is a release blocker. The Affiliate Center currently has no payout batch. The handoff-reported ¥1,000 confirmed partner balance was not independently re-read, and this browser session had neither the partner nor a distinct second-admin role. No payout request, reservation, batch, payout evidence, or reconciliation was created.

The complete admin finance gate remains open. Required evidence is a partner-authenticated payout request for the closed Tokyo month, a batch reserved from that request, a different administrator approving and starting it, synthetic manual transfer evidence and reconciliation, and DB comparison of ledger, reservation, statuses and audit events. First reconcile the staging zero-day policy value and keep the operational hold NULL until written approval. The focused affiliate integration suite was re-run after this checkpoint and passed 9/9 across 99 migrations. The earlier exited-session outbox status failure did not reproduce.

Audit date: 2026-12-06. Source of truth: `welmes-partners-phase-ii-master-prompt.md`. Evidence covers the local working tree, synthetic PGlite and intercepted Playwright fixtures. It does not certify staging or production.

## Phase III release-hardening reassessment — 2026-12-06

**NO GO.** Prior sections are historical checkpoints. Current staging and local evidence is summarized in the 2026-12-07 reassessment below. Remaining release blockers include authenticated browser checkout/admin-finance completion, hosted installation and concurrency of migration `20261223`, hosted cron/outbox and storage verification, representative production-like service performance, full lint baseline and written operating/legal approvals.

The authenticated PayPal Developer Dashboard was checked on 2026-12-06. A `WELMES` Sandbox app and associated test account exist, but the app has no Sandbox webhook events configured. Its secret remained masked and was not copied. The verification preflight still fails closed before network because `WELMES_ENVIRONMENT` and the isolated staging allowlist/secret-store configuration are not present in the local runner. This is partial account-setup evidence, not provider verification.

## 2026-12-07 staging handoff reassessment

Staging access is now partially verified. The supplied Supabase staging ref differs from production, Vercel staging configuration matches the supplied staging URL/ref and Sandbox mode, Auth and public affiliate status respond, RLS and anonymous denial checks pass, and the isolated Edge Function rejects unsigned webhook delivery. Hosted evidence also records a Sandbox wallet capture/refund and signed webhook transition. The deployment remains protected by Vercel SSO, so the full DB-backed browser checkout and administrator finance UI could not be replayed in this session. A new local migration aligns payment-review/dispute row locking with payout start and passes independent-session PostgreSQL tests.

The protected staging HTTP route itself is verified for the consent boundary. A real synthetic `/r/:code` response was no-store, granted consent recorded a qualified click and secure opaque cookie, and denied consent skipped tracking while preserving the validated product path. The login, cart and checkout browser sequence still needs an authenticated staging session.

Hosted staging still lacks the new payment-review/dispute lock migration because no remote migration was run in this checkpoint. Local PostgreSQL evidence therefore cannot be promoted to hosted race evidence yet.

The final local suite passed 675/675 with 0 skipped after the disposable database was recreated. Affiliate concurrency integration passed 9/9 and buyer-support PostgreSQL concurrency passed 13/13. Build, TypeScript, SSR 13/13 and fixture browser 3/3 passed. Full lint remains a technical release gate with 42 React hooks errors. The launch verdict stays **NO GO**.

The user later supplied screenshots that visibly included Sandbox and Live credentials. No values were retained or used. Treat them as historical disclosure and rotate before future provider validation. Staging runtime variables are now available through Vercel's isolated `staging` environment, so the previous missing-`WELMES_ENVIRONMENT` preflight result is historical and must not be presented as the current environment status.

## Historical Phase II gate

**NO GO.** Local financial functions now connect payment, pending commission, delivery evidence, policy-gated confirmation, product refund adjustment, monthly JPY reservation, manual payout proof, ambiguity reconciliation and post-payout negative adjustment. The required technical Golden Path is not fully verified end to end. Supabase staging, PayPal sandbox, edge/concurrency scenarios and financial admin UI integration remain outstanding. The return-hold duration and legal/tax/privacy/payout policies are unapproved.

## Phase III isolated PostgreSQL retest — 2026-12-06

The disposable local PostgreSQL 17.12 run closes several concurrency gaps that were previously PGlite-only. Independent connections demonstrated partner-row lock waits for payout start and high-severity risk insertion in both commit orders. Concurrent payout requests and batch creation converged on the partner/month singleton. Concurrent approval produced a single audit transition and idempotent duplicate response. Two outbox workers did not claim the same event. The same full install passed against PGlite and PostgreSQL with migration 94.

Current local checks include 675 full-suite tests with no skip, affiliate integration 9/9, support PostgreSQL concurrency 13/13, partner/admin fixture browser 3/3, SSR 13/13, TypeScript and production build. The fixture browser traverses keyboard focus and clicks the actual CSV download button, then checks the downloaded output. Formula/control-prefix values are tested against the production CSV serializer. Full repository lint still reports 42 React hooks errors outside the changed files.

The release gate remains **NO GO**. The browser tests still intercept Supabase. The local Supabase CLI start attempt exited because neither Docker nor Podman is installed. There is no isolated Supabase Auth/PostgREST/Storage/Cron runtime, DB-backed browser flow or PayPal Sandbox configuration. Payment preflight exited before network because WELMES_ENVIRONMENT was absent. Payment review, webhook refund/dispute and refund allocation are separate from the risk-flag insert lock, so their races against payout start remain unverified. The post-start hold/manual-transfer procedure needs an explicit operating decision. Payout-in-flight refund, failed delivery, partial cancellation and open-return state are also not covered by the new PostgreSQL test. Performance service thresholds and measurements remain incomplete. Return duration, advertising, privacy, tax/withholding and payout-country approvals remain outstanding. Operational return hold is still NULL and program activation flags remain closed.

## Readiness assessment

| Area | Status | Evidence and release condition |
|---|---|---|
| Product completeness | Partial | Applications, marketplace, links, portal pages and admin center are connected. Core finance functions exist, with remaining UI workflow verification and lifecycle/state coverage. |
| UI and UX | Partial | Partner routes render at five target widths and browser fixture exercises report period, product search/link copy, payout request, keyboard focus traversal and the actual CSV download. Admin fixture exercises application approval. Financial admin actions, non-admin denial, full WCAG/modal/form-error audit and local Supabase-backed browser flow remain. |
| Attribution accuracy | Partial | Repeat click, consent revocation, revoked-order exclusion, order snapshot and replay are exercised in PGlite. Full browser HTTP redirect/cookie, A/B/direct, expiration, bots and login continuity remain. |
| Financial correctness | Partial, local only | PGlite verifies JPY line accrual, two-shipment delivery gate, policy gate, ¥200 to ¥140 partial-refund result, payout reservation/evidence, ambiguous reconciliation and post-payout -¥60 adjustment. Failed delivery, partial cancellation, open-return hold, refund/event ordering, disputes after settlement and parallel batch/approval races remain. |
| Payment regression safety | Partial | Full local test suite passes and PayPal capture/webhook fixture plus bank reconciliation use existing DB payment paths. No PayPal sandbox affiliate transaction or provider HTTP signature E2E. |
| Security and privacy | Partial | PGlite checks grants/RLS-like role boundaries and IDOR. No hosted Auth/RLS/Storage validation, comprehensive rate limiting/CSRF/retention review or financial admin role-denial browser test. |
| Scalability | Unverified | 5,192-SKU synthetic catalog simulation passes, but no production-like query plan, latency, click throughput, queue delay or settlement concurrency measurement exists. |
| Operational readiness | Partial | Authenticated outbox worker has bounded claims, retries, stale-claim recovery and confirmation reevaluation. Hosted Cron, alerting, queue replay operations and payout runbook rehearsal are unverified. |
| Tests and evidence | Historical baseline | At the previous checkpoint, `npm test` reported 670 passed and 1 skipped. Current Phase III counts and checks are recorded below. |

## Phase III evidence update

| Area | Status | Evidence and release condition |
|---|---|---|
| Payout processing hold recheck | Resolved in local PGlite | `20261220_affiliate_payout_start_revalidation.sql` locks request and active partner rows, then rechecks request state, partner status, high/critical risk flags, payment/dispute holds and negative balance. Regression proves an added hold blocks start, preserves approved status/reservation, and allows start after independent risk clearance. This does not prove independent PostgreSQL session concurrency. |
| Test environment isolation | Implemented, local checks pass | Safe runner strips inherited service credentials and blocks non-loopback network from tests. Payment verifier rejects missing or mismatched allowlist and PayPal Live before requests. No staging target was configured, so external preflight was not run. |
| Full test suite | Pass, scope incomplete | `npm test`: 673 passed, 1 skipped, 0 failed. The skipped test is actual PostgreSQL support-reply/concurrent-submission locking, skipped because `SUPPORT_TEST_DATABASE_URL` is absent. |
| Static checks and build | Pass | Lint, API and project TypeScript checks, production build, and `npm run test:ssr` (13 passed). Build retains existing dependency annotation/dynamic import and large bundle warnings. |
| PostgreSQL and hosted Supabase | Blocked externally | `docker`, `postgres`, `psql` and `pg_isready` are unavailable. No isolated Supabase project is configured. PGlite evidence is explicitly separate from PostgreSQL locking, hosted Auth/RLS/PostgREST/RPC/Cron/Storage evidence. |
| Local synthetic performance | Measured, not release evidence | `output/affiliate-phase-iii/local-performance.json` records 100,000 PGlite rows and bundle sizes. Report aggregation p50/p95 21.50/21.57 ms and partner-row lookup 0.42/0.46 ms across 5 measured iterations after 2 warmups. No PostgreSQL/API/outbox/settlement threshold or latency is established. |
| Risk-hold serialization | Implemented, PGlite migration verified | Risk insert and payout-start paths share an affiliate partner row lock. This is a serialization design point, not independently verified concurrent PostgreSQL evidence. |
| Accessibility, CSV, alerts and rollback | Partial | Local fixture verifies keyboard movement and CSV hardening/download. WCAG contrast/screen-reader/modal/form-error states, deployed alert routing and feature-flag rollback rehearsal lack evidence. Keep as release gaps. |

## Required before reconsidering the gate

The staging profile permission defect is resolved in `VERIFICATION.md`. The additive SELECT grant is applied only to the isolated staging project, while row visibility remains governed by the existing own-row/admin RLS policy. Partner/admin synthetic profile loads, partner product link creation, list rendering and DB-row matching are verified in the real staging browser. These results do not establish the complete checkout or financial administration Golden Path.

The 2026-12-07 DB-backed browser checkpoint completed referral consent through checkout and verified the order attribution/policy snapshot. It stopped before payment, refund approval and payout operations because the selected synthetic data has no eligible payable balance, the sole refund review is already approved, payout requests are disabled, and the return-hold policy is NULL. See `VERIFICATION.md` for exact staging records and the no-mutation boundary.

1. Run independent-session settlement, reservation, approval/refund, payout-start/hold, outbox, duplicate/reverse-event and rollback/retry races against isolated PostgreSQL.
2. Verify `/r/:code` successful HTTP and consent/cookie/login/cart/order snapshot through a local or isolated DB-backed browser path, then exercise the Vercel rewrite compatibility.
3. Verify Admin Affiliate Center financial actions and role boundaries through a browser against the same isolated database and inspect resulting audit/ledger rows.
4. Complete PayPal Sandbox and isolated bank fixture Golden Paths. Keep provider Sandbox results distinct from local fixture results.
5. Measure endpoint latency, query plans, worker throughput/delay, settlement duration and relevant JavaScript bundle sizes using representative synthetic volume.
6. Obtain return-window, advertising, privacy, tax and international payout approvals before activating the program.

## External and policy conditions

- Isolated Supabase staging credentials/environment are unavailable. Docker is not installed, so local Supabase cannot be started. Staging is `BLOCKED_EXTERNALLY` and production must not be substituted.
- PayPal sandbox credentials and an isolated sandbox endpoint are not configured. The current capture/webhook evidence is a local fixture.
- Written return/claim-period approval is required before configuring a live hold duration. Database default is null and blocks commission confirmation.
- Country-specific privacy, advertising disclosure, tax/withholding and payout eligibility review is required before international partner enrollment/payout.
- Actual transfer API, production migration and deployment are outside the authorized scope.

## Required before reconsidering the gate

1. Add incomplete/failed delivery, partial cancellation, open-return, refund ordering, chargeback and payout-in-flight refund cases.
2. Add concurrent payout request/batch/approval and worker-claim tests against PostgreSQL, then repeat in isolated Supabase staging.
3. Run a browser-to-order Golden Path against a local/isolated Supabase stack and PayPal sandbox, including `/r/:code`, consent, login, checkout, verified webhook and partner reporting.
4. Exercise Admin Affiliate Center financial operations and denied-role controls through the browser against the same test data.
5. Complete accessibility, CSV security, query-plan/load, cron, alert and rollback evidence.
6. Obtain written return-period, legal, tax, privacy, advertising and payout-country approvals.
7. Review staged migration/rollout and rollback evidence. Do not deploy production without separate authorization.

## Verification record

- `npm run test:affiliate:integration`: passed, 8 tests. Fresh PGlite installed the baseline and all 94 migrations, including the payout-start hold revalidation regression.
- `npm test`: 673 passed, 1 skipped, 0 failed. The skip requires `SUPPORT_TEST_DATABASE_URL` for actual PostgreSQL locking coverage.
- `npm run test:ssr`: passed, 13 tests.
- `npm run lint`, `npm run typecheck:api && npx tsc -b --pretty false`, and `npm run build`: passed. Build emitted existing dependency annotation, dynamic import and bundle-size warnings.
- `node --test tests/partners-portal.browser.mjs tests/affiliate-admin.browser.mjs`: 2 passed across the documented partner viewport set; API calls use fixtures.
- `npm test`: 670 passed, 1 skipped, 0 failed.
- `npm run lint`: passed.
- `npm run typecheck:api && npx tsc -b --pretty false`: passed.
- `npm run build`: passed with existing bundle-size and import-analysis warnings.
- No production DB change, deployment, actual payment, refund, transfer or customer notification was performed.
- No live Supabase or PayPal request was made in this Phase III run. `npm run verify:payments` was not run because no explicit isolated staging/Sandbox target was configured.

See `GAP_MATRIX.md`, `VERIFICATION.md`, `AFFILIATE_OPERATIONS_RUNBOOK.md` and `EXECUTION_PLAN.md` for requirement-level status and operator procedures.
