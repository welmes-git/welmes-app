# WELMES Lifetime Affiliate — Final Release Candidate Readiness

## 최종 사업 승인 — 일본 국내 범위·공동대표 등록

Hosted 지속 조회 용량은 **NOT ACCEPTED**다. 격리Staging5RPS/50가상세션 첫구간699.5초에3,497요청/35오류(33상품404+2타임아웃),1.0009%로자동중단했다.3배peak/후속구간NOT RUN. 상품p95 213ms이지만p99 4.95초이며오류를percentile로숨기지않는다. DB44표본연결최대24/60·활성4·잠금/교착0, Vercel676invocation중675hot/1cold, peak563/2048MB. 404origin11건은모두hot이며CDN404기록34건중23HIT/11MISS다. DB/메모리포화나coldstart원인이라고단정하지않는다. 실제fixture/배포는유지됐고중단후단건200; upstream일시실패시번들snapshot에없는합성ID의nullfallback가능성은있으나개별upstream원인은미확정이다. 금융22행/¥5,780/hash와추천4건보존. 추가코드수정·재부하·기능/회귀검증없음.


정정된 `otaro@welmes.business` 계정을 초대하고 두 번째 Production 앱 관리자로 등록했다. 초대 요청은2026-12-11 15:21:45UTC에 수락됐고 권한 변경 감사 기록이 남았다. 본인 이메일 인증·독립 정책 심사는 아직 수행하지 않았으며,3개 정책은 모두 대기 상태다. 기존에 제시됐던 다른 주소에는 권한을 부여하지 않았다. 심사 전용 역할이 없어 기존 전체 관리자 역할을 사용한다.

[기존 정책 문서를 하나의 간결한 검토 자료](AFFILIATE_POLICY_APPROVALS.md)로 정리했다. 일본 법인 발급자 제한과 수동 법인 실질 심사의 차이, 구매자 국가 제한 부재,76/45/57일·¥600 이월 사례, 최소 지급 조항 수정과 현행 예외 처리 한계, 전문가 질문·실제 확인정보·공동대표 승인 절차를 포함한다. 법인이라는 이유만으로 프리랜서법/取適法 적용을 배제하지 않는다.

미완료 Hosted 지속 용량만 격리 환경에서 확인했고 오류 중단으로 미수락을 확정했다. 완료된 Watchdog·Pilot·회귀·배포 검증은 반복하지 않는다. Production 신규 추천·초대·지급 요청은OFF이며 금융 기록을 보존했다. 첫 지급은NO GO—DEFERRED. 측정의 범위와 미실행 구간을 구분하며, 법률·개인정보·수취인 등 미해결 필수조건은 그대로 유지한다.

## Final operational result — 2026-12-11 14:44 UTC

**Alternate external Watchdog ACCEPTED.** cron-job.org automatically executed website and boolean Worker/Auth/finance health probes; actual Staging-only synthetic503 twice→one operator Gmail failure receipt14:41:09UTC→normal200→one recovery receipt14:42:13UTC. No job edit during that corrected incident; repeated-failure notification suppression and recovery passed. Production remained healthy, Staging drill=false and all3jobs restored5min. IndependentSupabaseobserver actual14:31/33 and14:41/43UTCcronruns succeeded and confirmed required2Productionjobs healthy. GitHubnative schedule remains0 and is not claimed repaired; alternate replaces its operating role. [Final acceptance](../output/lifetime-rc-20261210/activation-watchdog-acceptance-summary.json). Independent observer404failure→oneopen/outbox→dedup→healthy→resolved/outbox also passed inrollback; actualProductionjobsneverstopped and no extraemail emitted. All3jobswereenabled/healthyat14:48UTC. Existing restrictedResend actual mail evidence remains valid; new provider key/password stored only in GitHubSecrets/Vault, raw values absent.

Production appSHA1d4dcb1, same-source secret redeploy dpl_3KddnQWXSkncHLkgzQr9yhkWUTV9 READY. Minimal Edgehealth source9c1db2b targeted4/4pass. Owner policies approved,3submissions pending real independent-admin review, only1admin currentlyexists. HostedStaging technicalPilot1newemailverified100bpsrelation/ledgerhashpreserved and closed; narrowCDNrevalidation accepted, broadcapacity/actualprice-stockedit/fieldCWV not certified. Commercial **NO GO / DISABLED** because Japan-specific professional/privacy/tax and actual company/processor facts remain unresolved; no generic approval request. First Payout **NO GO — DEFERRED — FIRST PAYOUT GATE**. No effective legal draft published and no funds.


## Autonomous activation execution — 2026-12-11 latest

Owner-approved business policies are no longer pending permission:1% Lifetime and future eligible product lines; ¥1,000 carry-forward; JPY/JST monthly cutoff; next-month15th planned remittance;30day delivery hold; WELMES pays JP domestic bank fees; foreign countries after clearance. Three Production policy submissions are recorded with the owner authorization but remain pending the existing **different-admin review**; only one Production admin exists and no separation-of-duties bypass was introduced.

Production-only AFFILIATE_COOKIE_SECRET was safely generated/stored as a sensitive Vercel secret. Same deployed application SHA1d4dcb1 rebuilt to dpl_3KddnQWXSkncHLkgzQr9yhkWUTV9 READY; homepage/product/partners/login200, flagsOFF. No new legal draft was deployed/published as an effective policy.

GitHub schedules remain absent, so delegated alternative setup uses free cron-job.org, without paid membership. No security-critical key or customer/finance details are sent to scheduled jobs. A boolean-only Edge health adapter reuses existing read-only worker/integrity/Auth checks, tested4/4 and deployed to both Supabase projects. Production website and worker/Auth jobs each have actual automatic successful execution at14:10UTC; safe Staging-only missing-path alert/recovery acceptance is recorded separately. Original Resend opened/resolved/dedup evidence is retained and not relabelled as new scheduler evidence.

Hosted Staging technical Pilot completed real consent→email signup→mail confirmation→100bps permanent invitation referral for1new test identity, using1existing synthetic issuer. Relation count3→4; ledger22/net¥5,780/hash unchanged. Payout remainedOFF throughout the Pilot; acquisition/invitations then closed and QA policies suspended. No Production signup/order/payment/refund/funds. Other-product/repeat/product-first/nonduplication evidence reused; no7day sustained or external commercial Pilot is claimed.

Indexable synthetic Staging product990992 yielded oneMISS TTFB1.976s and6concurrency1CDNHITs p50/p95/p99=58/64/64ms with0errors/private price fields absent. Content update stayed old within300s, STALE atage325, new titleHIT after revalidation14:16:49UTC. Original synthetic fields restored. No Production load/edit/project-wide purge. Sustained50user/3xpeak/global fieldCWV remains outside this narrow acceptance; no new optimisation/full regression phase.

Japan official sources (CAA/PPC/e-Gov) identify concrete unresolved professional issues: Freelance Act remuneration clock/60day deadline vs hold/monthly15th/minimum carry; Civil Code perpetual rights/termination/setoff; APPI actual processor/cross-border route and practicable retention/deletion of unnecessary immutable tracking records; recipient/activity-specific withholding/invoice/tax treatment. NTA endpoints returned503; statutory text was obtained via e-Gov without claiming unavailable NTA content. Existing terms/privacy drafts now include settled policies, disclosure and review-ready clauses, with source hashes and exact outstanding questions in the policy register. No counsel/privacy/tax opinion was received. Corporate registered address and actual processor/support-country facts are not invented.

**Commercial Launch NO GO / DISABLED remains justified by Japan-specific professional/privacy and independent-review conditions, not merely unreviewed overseas countries.** Delegated conditional launch approval remains valid once those prerequisites pass. First Payout remains NO GO — DEFERRED — FIRST PAYOUT GATE. Operator remaining work is obtaining the specific professional conclusions and actual company/processor facts, arranging a real independent administrator, and assigning operational backup coverage; generic business/Pilot/launch permission must not be requested again.


## 최종 운영 활성화 승인 검토 — 2026-12-11 13:44 UTC

Feature Freeze 유지. 추가 앱 개발·배포·전체 회귀·성능 최적화·경보 재발송 없이 기존713 PASS/SSR14 PASS와 실제 Resend opened/resolved 수신을 재사용했다. Production 배포 SHA `1d4dcb14368adeb97746eca711cbd03256341348` 유지; 획득·초대·지급 요청과 기타 제휴 활성화 flag 모두 OFF. 법률/개인정보/Pilot/공개 승인을 실행하지 않았다.

GitHub Workflow449633386 전체 `event=schedule`은13:44UTC에도0건. 예정 시각 이후 기본 main·active·cron·Actions 권한·변수와 GitHub Status를 확인했으나 설정 오류나 서비스 전체 장애는 발견하지 못했다. 실제 미발행 원인은 미확정이고 native 수락은 NOT ACCEPTED. 독립 Supabase observer는13:33UTC succeeded, scheduler-stale 경보는 open이다. 기존 실제 경보1/복구1 수신·중복 억제는 유효하며 반복하지 않았다. 다음 운영자 조치는 첫 native 성공/observer 자연복구 확보 또는 이 증빙으로 GitHub Support 문의다.

Production DB 실측: `pilot-1`의 비활성 기본 direct200bps/indirect100bps, 현재 적격 상품 규칙0, 실제 적립OFF, 첫 Lifetime boundary=NULL. Lifetime 고정100bps와 **최초 활성화가 향후 상품 제휴도100bps로 만드는 불가역 경계**를 구분했다. 역사적 주문/원장 소급 변경 없음. 최소¥1,000, JPY/JST 월 마감/미달 이월, 수동 증빙 지급; 실제 송금일/비용 승인 필요. 반품 hold=NULL(30일은 제안), 승인 정책/국가/partner clearance0, international payoutsOFF. 일본도 자동 지급 가능 국가가 아니다. 세무율·원천징수는 승인된 설정이 없다.

Vercel Production 환경 이름에서 `AFFILIATE_COOKIE_SECRET` 부재를 재확인했다. 획득 전 보안 등록·동일 frozen 앱 배포·승인 계정 최소 smoke가 필요하다. Google은 기존OFF이며 이메일 전용 Pilot이면 그대로 유지할 수 있다. 추가 신기능은 필요하지 않다.

완료된 대표 public 상품/모바일/가격 접근제어·관리자 read-only smoke는 미해결 목록에서 제거했다. 남은 Hosted 수락만 public CDN 재고/내용 갱신·대표 cold/warm/렌더링, 실제 consent/email/referral/partner 흐름과 기존 지속 용량이다. 정식 확대 전 필요하며 Production 부하는 수행하지 않았다.

운영자(요율 경계·지급/hold·범위·책임자), 법률 전문가(영구 권리/종료·계정·환불/상계·광고), 개인정보 전문가(동의·보존/삭제·국외 처리), 세무/재무(국가·유형·지급수단·세무 증빙) 승인 항목을 분리했다. 실제 Legal 원문은 `src/content/legal`이며 두 Lifetime 부록은 여전히 초안이다. 제한 Pilot은 JP Affiliate1명/독립 신규 구매자3명/7일/20방문일/동시3을 제안한다. 수동 한도이고 구매자 allowlist가 없어 전역 노출 위험을 별도 수락해야 한다; 수락 불가 시 ProductionOFF/Staging만 사용한다. Production 주문/결제/환불/지급은 별도 승인 없이는0건.

**하나의 최종 체크리스트와 Pilot 활성화/중단 방법:** [Runbook](LIFETIME_AFFILIATE_RUNBOOK.md#operator-approval-checklist). [실측](../output/lifetime-rc-20261210/activation-operational-settings.json), [환경 metadata](../output/lifetime-rc-20261210/activation-runtime-metadata.json), [승인 packet](../output/lifetime-rc-20261210/watchdog-acceptance-remaining-launch-actions.json).

판정은 Deployment GO / DEPLOYED, 기존 제한적 Production Smoke PASS, Commercial Launch NO GO / DISABLED. First Payout **NO GO — DEFERRED — FIRST PAYOUT GATE**: 정상 달력의 동일 Hosted 월 마감·가상 지급·지급 후 환불은2027-01-01 이후 첫 실제 지급 전에 별도 검증한다. 날짜·정산 정책 우회나 PASS 처리는 하지 않는다.


## Watchdog key and real alarm acceptance — 2026-12-11 latest

A new Resend key **WELMES external watchdog2026-12-11**, ID c5845d07-1b32-4dab-b8ea-392b58069a2c, was created after explicit user approval with **Sending access**, domain restricted to **welmes.business**. It is registered only as GitHub Secret **WELMES_WATCHDOG_RESEND_API_KEY**. Existing Resend keys and existing email systems were not modified. Raw key was never printed in chat/log/Git; transient transfer files were deleted.

The real GitHub Staging-only synthetic verdict drill proved: first failure48776942212 no email; second failure48777137810 opened one incident/mail; third failure48777352316 same incident with notification:null; first recovery48777559009 no resolved email; second recovery48777756907 resolved email; third healthy48778123011 cleared the incident. Production probes stayed healthy throughout and no service outage, signup, order, payment or finance event was created. Incident6bb55dc1-f745-4803-84c9-a44be4e2fee8 has exactly one opened and one resolved email. Resend Delivered and actual Gmail INBOX receipt were confirmed at11:52:55Z and11:57:06Z. Gmail receipt does not claim a human has read/acknowledged the messages.

**Alert/dedup/recovery path ACCEPTED; native scheduling NOT ACCEPTED.** GitHub native event=schedule count is still0 despite active default-main workflow, ENABLED=true, successful dispatch runs and one staggered4-59/5UTC cron re-registration. Manual dispatch is never labelled scheduled. The independent Supabase observer correctly detected missing native schedule and sent external_watchdog_schedule_stale to the operator Gmail at11:35:04Z; the open scheduler alert is preserved until actual native recovery. No further application development/full regression was performed.

The staggered-cron-only commit1d4dcb14368adeb97746eca711cbd03256341348 is live Production dpl_8gaCLeEhrWQ5RR7DCv6AGJv8YX3i READY; app/api/server/src/public/package/config files remain byte-identical to approved RCc5c6ec3. New acquisition/invitation/payout requests remain false, boundary=NULL, referral0/ledger0, orders13/members31 preserved. Staging drill variable is false.

Remaining requirements before legal/privacy-approved limited Pilot:

- First actual healthy native GitHub schedule and independent observer recovery; named primary/backup response/escalation.
- Named legal/privacy/tax review, effective terms/privacy version/date, countries, disclosure, retention/deletion/cross-border handling and existing rights on account/program termination.
- Business/finance approval for return hold, partner tax/receiving-account clearance and the forward eligible-product100bps boundary; historic rates/ledger untouched.
- Explicit Pilot account/country/exposure/stop conditions and reconciliation signoff. Acquisition flags are global; do not claim an internal-buyer allowlist exists.
- Existing public/CDN freshness and initial capacity acceptance remains before broad public use. No new broad performance phase is introduced.
- Actual payout stays **NO GO — DEFERRED — FIRST PAYOUT GATE**, requiring normally dated Hosted month-close/no-transfer payout/refund-after-payout after2027-01-01 before any funds.

[Acceptance evidence](../output/lifetime-rc-20261210/watchdog-acceptance-summary.json), [real runs](../output/lifetime-rc-20261210/watchdog-acceptance-drill-runs.json), [Gmail/provider receipts](../output/lifetime-rc-20261210/watchdog-acceptance-mail-receipts.json), [native scheduler status](../output/lifetime-rc-20261210/watchdog-acceptance-native-schedule-final.json).

## Actual Production deployment — latest execution result

**DEPLOYED.** Approved RC **c5c6ec354689867726f7b0e85151581e30af031d** was fast-forwarded to remote main and deployed as Vercel **dpl_3rp2QnoFG2JzKt4hDZkk1g2QLwb4**, READY. Subsequent authorized Watchdog-only configuration commit **6209b220c5db796ff3777634d15d5d2813dce353** is current remote main/current Production **dpl_E8RNYJbNUJpZp1445yC8khTT28XU**, READY, at www.welmes.business. The later commit changes only the GitHub workflow, external-monitor scripts and boundary tests; api/server/src/public/package/vercel configuration files match the approved RC. Original local main worktree/index and four staged migration renames are preserved.

Exactly **20270114–20270120 (7 migrations)** applied in one reviewed Production transaction, HTTP201, bundle SHA256 d916b8a75ba131738a96d8030e90d74e6cc5dd95e6523d42171f98cae07c8de9. Postapply public tables127; sampled function hashes match the Staging-verified implementation. Orders13, members31, products5991, Storage metadata8980, Affiliate accounts0 and ledger0/net¥0 are preserved. New Lifetime relations0, approved policies0, boundary_started=NULL and all activation flags—including acquisition/invitations/payout requests—remain false. Lifetime RLS and raw-order/worker role denials pass.

**Core Production read-only Smoke PASS.** Homepage, actual public product5997, catalogue/partner/login/register/callback/privacy/terms and JA/KO routes return expected200; protected worker401 and webhook/signup wrong-method405. Anonymous price/source/set fields are absent from product HTML; canonical/index/images and390px mobile layout are valid. Existing signed-in administrator, Lifetime aggregate, settingsOFF and My Account load without error. Registration/login forms render; Google remains intentionally disabled. No new signup/email/order/payment/refund/payout/customer notification was submitted. Vercel last-hour request5xx/runtime-error observations were0matches. This is not a full provider Golden Path or capacity certification.

Production Affiliate Edge Worker was deployed from existing RC code with a unique Production worker secret;5-minute Worker and monitor schedules have real succeeded cron runs and health200. Initial claimed/processed0. No financial event or customer-mail outbox was processed. GitHub external Watchdog workflow449633386 is active on main with Production/Staging target-bound credentials and5-minute cron; manual run48766829170 passed all3health probes for each environment. Native GitHub schedule run is not yet observed. Supabase independently checks GitHub latest run/schedule every10minutes and will alert via existing operations mail on45-minute execution or60-minute native schedule staleness, with1-hour startup grace.

**Superseded key checkpoint:** the user subsequently approved the restricted key; it is now created/stored securely and real opened/resolved Gmail receipt+duplicate suppression+incident close passed. See the latest Watchdog acceptance section above. Native GitHub schedule remains the only unaccepted execution gate; no customer-service fault was injected.

The automatic GitHub push CI ran npm run verify successfully. Its separate broad browser-audit stage failed on Vite fixture startup timeouts. Existing713/14evidence is reused and live Production browser Smoke passes; no full regression rerun or unrelated application fixes were introduced. Watchdog targeted tests14/14pass.

| Area | Current result |
|---|---|
| Deployment Readiness | GO — disabled code/schema deployed, core smoke passed |
| Production Deployment | DEPLOYED — actual SHA6209b22; app files identical to approved RCc5c6ec3 |
| Production Smoke Test | PASS — limited read-only live HTTP/browser/security/preservation scope |
| Commercial Launch Readiness | NO GO — legal/privacy/ops/Watchdog/pilot/public-capacity gates remain |
| Commercial Launch | DISABLED |
| First Payout Readiness | NO GO — DEFERRED — FIRST PAYOUT GATE |

Production Google activation, Affiliate Cookie Secret/new acquisition, policies/hold/clearance, internal/customer pilot and actual funds remain outside this deployment activation. Acquisitions use global flags and there is no buyer-only internal allowlist. Legal/privacy/tax/country/return-hold/product100bps-boundary decisions and final public-launch owner approval remain required. Normal-calendar Hosted month close/no-transfer payout/refund-after-payout stays deferred after2027-01-01 and blocks first real payout.

Evidence: [deployment execution](../output/lifetime-rc-20261210/production-release-execution.json), [migration result](../output/lifetime-rc-20261210/production-migrations-applied.json), [preserved data/flags/RLS](../output/lifetime-rc-20261210/production-postdeploy-preservation.json), [HTTP smoke](../output/lifetime-rc-20261210/production-http-smoke.json), [browser smoke](../output/lifetime-rc-20261210/production-browser-smoke.json), [Worker scheduled successes](../output/lifetime-rc-20261210/production-worker-scheduled-runs.json), [independent monitor sentinel](../output/lifetime-rc-20261210/production-external-watchdog-sentinel.json).

## Production deployment execution — 2026-12-11 approval checkpoint

RC c5c6ec354689867726f7b0e85151581e30af031d and713/14 validation are reused; application code unchanged. Current live Production is still dpl_HnqViYdcFvyg3mtDVarguWNcxCrZ / f40ac79. Supabase thookpcnwjbtjoiyzesh settings, seven key function hashes, tables123, orders13/members31/products5991/Storage8980 and ledger0 match the current native restore evidence. Backup local/iCloud archive hashes and provider uploaded status were rechecked. Exact Production dry upload578 regular files matches RC; no excluded env/SQL/test/private artifacts.

Existing owner CLI account welmes-git has repository admin/push permission; connected GitHub plugin account is read-only. Remote main remains1902ea7. Independent heartbeat workflow is absent from default main, existing draftPR1 is only historical unit evidence, the activation variable is absent, and only two old Staging secrets exist. Workflow publishing/main push/Repository Secret changes are awaiting explicit operator approval. No external fault/alert email has been sent.

Chrome DevTools is now connected after the user approved Chrome remote debugging. Existing authenticated Production admin and real public product5997 were read-only checked. Anonymous product HTML excludes wholesale/original/set-option price fields, canonical/index and images render, mobile390px has no horizontal overflow. Staging final admin/Lifetime aggregate renders without errors. The current member session is not an active partner and the partner portal correctly denies access. This is predeployment evidence, not a post-RC Production Smoke PASS.

Production email Auth is enabled with verification required and SMTP configured; Production Google OAuth and UI flag remain OFF. PAYPAL_ENV=live. Affiliate Cookie Secret is absent from Production metadata, and protected runtime service/cron/PayPal values are withheld; no keys are copied from Staging. These settings remain unchanged in disabled code release. Production uses daily Vercel affiliate outbox; no Supabase Affiliate Edge Worker/monitor is installed. External Staging watchdog operating acceptance and Production monitoring remain distinct.

Pilot uses global acquisition/invitation flags plus existing partner policies/clearance, not an internal-buyer allowlist. No pilot/customer activation is permitted before legal/privacy/business approval and separate owner authorization. Payout requests=false, approved policy0 and clearance0 keep first real payout blocked; do not test or bypass the deferred normal calendar gate.

| Execution area | Current result |
|---|---|
| Deployment Readiness | CONDITIONAL GO — preflight/backup valid; explicit Production/remote write approval pending |
| Production Deployment | NOT DEPLOYED |
| Production Smoke Test | NOT RUN — post-RC; existing live-service prechecks passed |
| Commercial Launch Readiness | NO GO — legal/privacy/Watchdog/public capacity acceptance pending |
| Commercial Launch | DISABLED |
| First Payout Readiness | NO GO — DEFERRED — FIRST PAYOUT GATE |

User section9 requires explicit approval for Production DB change/main merge/remote Push/deployment. A single concrete approval request covers RC, exact target, seven migrations, protected local main, backup/rollback, and optional Staging Watchdog secret/variable/test-mail setup. Schema first, then approved remote-main update to avoid automatic Vercel code deployment before the DB is compatible. Actual customers, legal publication, Google activation and money movement remain outside that approval.

Evidence: [current Production preflight](../output/lifetime-rc-20261210/production-deployment-current-preflight.json), [Production upload review](../output/lifetime-rc-20261210/production-deployment-input-review.json), [background/auth environment](../output/lifetime-rc-20261210/production-background-environment-preflight.json), [DevTools DOM/mobile prechecks](../output/lifetime-rc-20261210/production-deployment-browser-preflight.json).

## 2026-12-11 Production Optimization & Commercial Readiness

최종 통합 RC: **c5c6ec354689867726f7b0e85151581e30af031d**. 앱 코드·Staging source SHA:09a0441a496f8c096935e2fdb6d480bef1f157a1; 앱 파일이 동일한 source-preserving merge다. 최종 READY Staging: **dpl_9VvDXV5oEDYbvcvxW3hjLhwiDFLq**, custom environment staging, SSR hnd1, application-source SHA verified; Production source preserved in merged RC. [최종 release manifest](../output/lifetime-rc-20261210/commercial-release-manifest.json).
최신 구현은 공개 상품 SSR의 bounded per-instance cache와 조회 통합, product load/render Server-Timing, 도쿄 Vercel region, Lifetime dashboard 13개 언어, “Refer Once. Earn for a Lifetime.”, 실제 데이터 금액 예시 제거를 반영한다. 최신 소스는 운영의 f40ac79와 비교 후 운영에 포함된 미커밋 관리자 UI도 통합했다. 원격 Production 변경은 하지 않았다.

### 독립 출시 판정

| Gate | 판정 | 근거 |
|---|---|---|
| Deployment Readiness | CONDITIONAL GO | 운영 source f40ac79를 격리 RC c5c6ec3에 병합했고 파일 tree 변화 없이13충돌 해결.713/14 회귀, current DB native restore +7-file delta 및160테이블/71,864행 해시 보존 통과. 현재 DB/Storage delta 암호화·복호화·iCloud hash/provider upload도 확인. 조건: 최종 운영자 승인, Production credential/설정 소유권 검토, 배포 직전 보안/데이터 baseline 재확인과 배포 후 smoke. 획득·초대 flags OFF 유지. |
| Commercial Launch Readiness | NO GO | 법률·개인정보·세무·국가·return hold 및 100bps 상품 규칙 경계의 회사 승인, 외부 GitHub Watchdog 예약 실행/메일 수신, 지속 50 사용자/3배 peak, 실제 public 상품·필드 LCP, 운영 Chrome 구매/가입 흐름 수락이 남았다. |
| First Payout Readiness | NO GO — DEFERRED — FIRST PAYOUT GATE | 동일 Hosted 주문의 정상 월말 정산·가상 지급·지급 후 환불은 사용자 지시로 2027-01-01 이후까지 보류. PASS가 아니며 실제 첫 지급 전에 정상 시간·달력·정책으로 독립 검증한다. 시간/날짜/임계값/정산 규칙을 우회하지 않는다. |

### 상품 SSR Hosted 비교

측정 경로는 동일 Staging noindex/no-store fixture 상품 990992, Vercel 인증 read-only GET, 동시 2이다. Supabase Production과 Staging 모두 Tokyo ap-northeast-1이므로 SSR function을 기존 Vercel hnd1으로 배치했다.

| 후보/region | n | 전체 응답 p50 | p95 | p99 | 오류 |
|---|---:|---:|---:|---:|---:|
| dd3c02f, iad1 원래 배치 | 12 | 2,202 ms | 5,077 ms | 5,077 ms | 0 |
| cache + iad1 | 12 | 248 ms | 3,302 ms | 3,302 ms | 0 |
| cache + hnd1, app SHA09a0441 / merged RCc5c6ec3 | 30 | 93 ms | 1,968 ms | 2,191 ms | 0 |

위 baseline은 기존 기록의 전체응답 timing이며 TTFB 분리가 없었다. 동일 Staging 경로/동시2를 유지했지만12→30회로 표본수가 다르므로 엄밀한 같은시점 A/B나 public SLO 검증은 아니다. 최종 TTFB p50/p95/p99는88/1,945/2,187ms다. 최종30회 중 cache miss2개의 product-load는481ms와559ms, render94ms와68ms였다. 나머지 warm cache load는 약0.1ms다. 별도 최종배포 첫 probe는 product TTFB952ms/load668ms이며 /partners 첫 probe1.70초였다. 초기 도쿄 비교 배포에서 단일 cold product TTFB2.157초도 관측했다. Cold instance/module startup과 스케줄링은 product-load/render timing 밖이어서 end-to-end TTFB와 차이가 난다. 최종 p95=1.945초는2초 목표를 작은 여유로 통과했고 p99=2.187초다. 두 배포의30회 p95는1.419–1.945초로 변동해1초 목표나 광범위 SLO를 수락하지 않는다.

캐시는 anonymous products_public projection만 보유하고512 entries,15초 fresh, 실패 시 원본 조회 시점 기준 최대45초까지 stale을 허용한다. 갱신은 응답 전에 await하여 serverless background work에 의존하지 않는다. DB client/env별로 분리하며 pending 조회를 합친다. 회원 가격·고객 PII·쿠키·attribution은 없고 authenticated 가격 API는 이 cache를 지나지 않는다. **45초는 L1 cache 범위**이며 기존 공개 CDN의 s-maxage300초/stale-while-revalidate3600초까지 포함한 신선도 보장이 아니다. 실제 가격·재고는 서버 checkout/authenticated query가 검증하지만 public content/supply 표시의 CDN 갱신 SLA와 cache purge는 별도 출시 수락이 남았다. /r/:code와 비-indexable 상품은 계속 no-store다.

Staging에는 indexable 실제 상품이 없어 공개 CDN hit·대표 SEO 상품·현장 LCP/INP/CLS·모바일 글로벌망을 측정하지 못했다. 기존 Chrome discovery는 실제로 Browsers: Error: The browser access host is unavailable를 반환했다. Chrome 확장 host 연결을 복구한 뒤 Hosted 고객/파트너/관리자 흐름을 최종 확인해야 한다. 로컬 responsive fixture와 HTTP 성공을 Hosted 브라우저 인증으로 표시하지 않는다. 기타12회 hnd1 비교에서 /partners TTFB52/66/66ms, OAuth shell55/68/68ms, 상품링크 GET110/278/278ms, 초대링크 GET80/118/118ms(정상302), HTTP 오류0이었다. 최종 acquisition flags OFF이므로 현재 링크는 inactive notice/redirect이며 실제 동의·인증·추천 획득의 latency를 측정한 것으로 해석하지 않는다.

측정: [최초 Hosted baseline](../output/lifetime-rc-20261210/hosted-route-performance-final.json), [iad1 cache](../output/lifetime-rc-20261210/hosted-route-performance-commercial-after.json), [hnd1 12회 비교](../output/lifetime-rc-20261210/hosted-route-performance-commercial-hnd1.json), [초기 최적화 소스 30회](../output/lifetime-rc-20261210/hosted-product-ssr-final-30.json), [최종 통합 소스 30회 상품 SSR](../output/lifetime-rc-20261210/commercial-final-integrated-hosted-ssr.json), [최종 route sample](../output/lifetime-rc-20261210/hosted-route-performance-commercial-final.json).

### 운영/정책/소스 비교

운영 Vercel API metadata에서 active production SHA f40ac79627dd9fb268b18b8aedf3093ecedcfb3d를 확인했고 보존된 이전 release checkout에서 해당 object를 복구했다. Production upload에 SHA에는 없던 관리자 UI 변경도 포함돼 있었다. 최종 Staging Vercel dry-run은 regular files 578개를 evidence commit 5fe36dda089ff16b275beb835267bee4eafa8669와 byte/SHA1 비교해 차이0을 확인했다. 운영 SHA f40ac79를 격리 RC c5c6ec3에 실제 병합했으며13개 conflict를 해결한 뒤 parent/tree hash가 동일했다. 현재 source-preserving RC의 Production dry upload와 최종 배포 승인은 별도 남았다. [Staging upload manifest](../output/lifetime-rc-20261210/commercial-vercel-upload-manifest.json). 이 UI의 ko/ja/en 운영 개선을 Lifetime 탭·bounded lazy detail과 합쳤으며, 기존 상품 rule UI에서 생성되는 새 규칙은 현재 1%만 허용한다. 이것은 Historical rules/orders를 바꾸지 않는다. 기존 Product Affiliate 기본 제안 2%, 1–3%는 [구설계](affiliate-program-design.md) 및 [benchmark](AFFILIATE_BENCHMARK.md)에서 과거 제안으로 명확히 표시했다.

Production read-only snapshot: 123 public tables, Lifetime schema/function 없음, migration ledger 없음, approved policies 0, 모든 기존 affiliate flags off, hold NULL, ledger 0건/¥0. Staging snapshot: 127 tables, acquisition/invitation flags off, 3 referral relations 및 22 ledger rows/net ¥5,780 보존. 값/고객 식별자를 보존 보고에 쓰지 않는다. [DB read-only evidence](../output/lifetime-rc-20261210/commercial-current-schema-readonly.json).

현재 격리 RC의13개 conflict를 모두 해결해 f40ac79를 실제 merge했고 parent와 tree hash는 동일하다. 운영 source f40ac79는 이제 후보의 조상이다. main/원본 index는 바꾸지 않았다.

운영에 필요한 정확한 신규 migration은 20270114–20270120, 7개다. SHA-256 목록은 [단일 운영 Runbook](LIFETIME_AFFILIATE_RUNBOOK.md)과 release manifest를 참조한다. 기존 32개 migration을 재실행하거나 migration ledger를 만들어 추측 적용하지 않는다. 20270117은 Lifetime activation 시 이미 유효한 이후 상품 규칙도 100bps로 전환하는 forward boundary다. 이 상품 제휴 수수료 영향은 별도 finance/business 승인 없이 활성화하지 않는다.

격리 upgrade rehearsal은 현재 트리의 모든 migration을 `20270113`까지 fresh install한 뒤 활성화 OFF인 synthetic pre-Lifetime 승인 계정, 상품별 과거 200bps 규칙과 append-only +¥100 ledger를 만든다. 정확히 7개 delta만 적용 후 Applications/Accounts/product-rule/Ledger row counts 및 hashes가 같고, ledger ¥100과 과거 200bps 규칙이 그대로이며, 신규 Lifetime relation/policy가 0이고 획득/초대 flags OFF인 것을 확인했다. [재현 스크립트](../scripts/rehearse-lifetime-migration-upgrade.mjs), [증거와 7개 SHA](../output/lifetime-rc-20261210/commercial-migration-upgrade-rehearsal.json). **이는 독립 PGlite exercise**이고 현재 Production native snapshot restore나 실제 Production function/grant/RLS hash rehearsal은 아니다. 이 PGlite 결과와 별개로 후속 fresh current Production native backup/restore+7-file transaction도 통과했으며 바로 아래 Current Production snapshot restore 절에 기록했다.

내부 Staging financial monitor에서 fault 503 → 실제 메일 → 정상 재처리 → health 200 → resolved 메일/관리자 수신은 이전 Hosted 증거로 보존됐다. 독립 GitHub Watchdog는 website/auth/worker integrity health, 오래된 heartbeat 거부, 연속 실패 2회 incident, idempotent mail, 복구 2회 후 close를 구현하고 13 unit checks를 통과했다. Workflow는 Staging 전용이며 remote branch에 없고 disabled다. Schedule, secrets, bypass credential, 실제 opened/recovered delivery receipt와 운영자 on-call은 미수락이다. Auth 점검은 Auth settings endpoint를 읽으며 주기적 실제 가입은 하지 않는다. Auth insert가 성공하기 전의 가입 유실·이메일/Google 제공자 전달 실패는 공급자/콜백 로그로 별도 대사해야 한다. Supabase monitor는 provider가 발송했으나 전혀 저장되지 않은 webhook을 직접 식별할 수 없다.

정책 초안은 1% lifetime, 최초 유효 touch, product-line 우선, 중복 방지, 배송/세금/관세 제외, 환불·chargeback 조정, 기존 관계 권리 보호를 설명한다. 법률/개인정보/세무 승인은 pending이고 시행본이 아니다. 동일 사업자 중복 계정, 탈퇴·재가입, 기존 권리와 프로그램 종료, 보관·삭제·국외 처리를 관련 전문가와 회사가 승인해야 한다. Organization/member consolidation은 미지원이며 구현된 것으로 안내하지 않는다.

### Current Production snapshot restore — 2026-12-11

Fresh Production public/auth/storage DB native dump was captured without Production writes, restored into PostgreSQL17.6 ICU en-US on a private Unix socket with no Auth/Storage/cron/HTTP services started, then exactly seven Lifetime migrations applied as one transaction. All160 existing table row hashes and71,864 rows matched before/after; orders13, members31, ledger0 and Storage metadata8,980 stayed unchanged. The7 sampled function hashes before matched the current Production read-only snapshot and after matched Staging. New lifetime flags stayed false; relation/policy0. [Native rehearsal](../output/lifetime-rc-20261210/commercial-current-production-native-rehearsal.json).

The dump was sealed with the existing Keychain recovery key using AES-256-GCM; authenticated decryption verified, archive SHA256 3e5147dca3ccf288afc0990eb074dd3ac41e1fabcd32c46c5453d3e1668238b7. Plaintext dump, restore cluster and short-lived connection file were removed. [Backup evidence](../output/lifetime-rc-20261210/commercial-current-production-backup.json). The current Storage inventory8980 was compared to the authenticated Dec9 manifest:8979 have identical version/metadata, one new93063-byte object was downloaded with read-only GET and SHA256/size verified, and zero objects were removed. The new object plus manifests were AES256GCM sealed with authenticated decryption and plaintext cleanup. Both current DB and Storage delta archives were copied into the existing iCloud Backup hierarchy, destination hashes matched and File Provider returned isUploaded=true. Recovery uses the Dec9 base Storage archive plus these two Dec11 archives. Existing8979 object bytes were not re-downloaded. [Storage delta](../output/lifetime-rc-20261210/commercial-current-storage-delta-backup.json), [off-device hash/provider proof](../output/lifetime-rc-20261210/commercial-offdevice-backup-copy.json).

### 검증 상태 및 다음 조치

최종 merged RC **c5c6ec354689867726f7b0e85151581e30af031d**는 파일 tree 변화 없는 Production 병합이며 application-source09a0441의 전체 회귀는 **713 PASS / 0 FAIL / 0 SKIP**이다. SSR14/14, admin browser13, Watchdog13, policy/operations16, SSR/cache25, mobile Partner browser1, build/lint/API types, 125 migration preflight와 정확한 7-file delta upgrade rehearsal이 통과했다. 기존 707 PASS 및 SSR14 증거도 그대로 보존했다.

운영 보안 메타데이터 read-only preflight에서27Affiliate 테이블 모두 RLS enabled,24policies,58관련 함수,97indexes,190constraints를 기록했고 Worker claim/finish/monitor RPC의 anon/authenticated execute는 false였다. [Security snapshot](../output/lifetime-rc-20261210/commercial-production-security-metadata.json).

정확한 최종 SHA와 READY Staging deployment, final regression count, 모든 운영자 action 및 재해복구 순서는 [단일 Production Runbook](LIFETIME_AFFILIATE_RUNBOOK.md#operator-approval-checklist)에 적는다. Existing Production/main/index와 미커밋 작업은 별도 보존한다. Production migration/app 배포, feature activation, customer notice, terms publication, actual payment는 하지 않는다.

---

이 아래 2026-12-11 이전 관문 결과는 역사적 checkpoint다. 최신 결과/게이트는 위 최신 기록이 우선한다.

최종 판정: **NO GO** · 2026-12-11 후속 기록. 실제 증거의 UTC/JST 시각은 각 JSON/로그를 따른다.

운영 배포·운영 DB 변경·원격 Push·실제 결제/환불/송금은 수행하지 않았다. 로컬·실제 PostgreSQL·Hosted Staging·PayPal Sandbox를 구분해 검증했다. 기존 `main` 작업 트리와 staged 변경은 보존했고 검토 작업은 `/private/tmp/welmes-lifetime-rc-20261210`의 `codex/lifetime-affiliate-20261210`에서 진행했다.

## 2026-12-11 Final Release Gate 후속 검증

이 절은 아래 이전 checkpoint보다 우선한다. 최종 후보 **`dd3c02f64da9dcad55b0bf9452962e067af404f6`**, 판정 **NO GO**. Feature Freeze를 유지했고 출시 결함 두 건만 수정했다: Google 동의 취소 후 재시도 루프(`eba6522`), 정상 worker가 추천/수수료/환불 누락을 감지하지 못하는 관측 공백(`dd3c02f`). 원격 Push·main 병합·Production 배포/DB 변경·실제 자금 이동은 없다.

| Gate | 이번 실행 결과·증거 | 남은 조건 |
| --- | --- | --- |
| RC-AUTH-02 | **VERIFIED_HOSTED**: Google 일반 초대 신규 가입, 동의 취소 후 계정 미생성, 새 인증 재시도, A→B 복수 링크 후 A 유지, B 링크를 통한 기존 Google 재로그인, 이메일/Google 자동 연결(동일 Auth ID), 실제 사용된 Callback code 재실행 거절. [matrix](../output/lifetime-rc-20261210/hosted-google-remaining-matrix.json) | Production Google/법률 승인은 별도. 사업자 신청 전 draft인 신규 QA 계정은 구매 승인과 구분 |
| RC-FIN-01 | 실제 기존 Sandbox 주문에 정상 공급/배송/도착/독립 환불 검토 RPC를 연결해 **합성 배송 증빙을 영속 저장**했다. +¥2,000/−¥500/순¥1,500 유지. [배송](../output/lifetime-rc-20261210/sandbox-persisted-delivery-closure.json), [보존](../output/lifetime-rc-20261210/final-financial-preservation-closure.json) | **P0 미완료**: confirmation·월 마감·가상 지급·지급 후 제공자 환불. 동일 주문 지급 ID/정산 ID는 아직 없다. 실제 운송·배송을 주장하지 않음 |
| 정상 일정·보류 | 정상 정책 submit/review RPC의 최소 1일 보류·0일 우회 거절·해당 line34 조기 확정 차단을 Hosted SQL rollback으로 확인. earliest synthetic delivery+1day=`2026-12-12T03:04:52.100586Z`. 현재 12월 정산 요청 거절, 11월 해당 금액0. [보류](../output/lifetime-rc-20261210/hosted-normal-hold-boundary-closure.json), [월 경계](../output/lifetime-rc-20261210/hosted-calendar-gates-closure.json) | 실제 설정 hold=NULL·정책 suspended를 유지. 정상 12월 confirmation이 월말 전에 발생할 경우 지급은 **2027-01-01 00:00 JST 이후**. 타임스탬프/불변 트리거/최소 지급 기준을 조작하지 않음 |
| 귀속·flags·멱등성 | **VERIFIED_DATABASE**: 설치된 Hosted RPC에서 혼합 주문 B 상품/A Lifetime 각각1개, 동일 A 중복 없음, 획득 OFF의 기존 계약 유지, 정상 수수료¥3,000/적격¥300,000, duplicate line/accrual UNIQUE 거절, 실제 저장 제공자 이벤트 replay duplicate. [증거·재현 SQL](../output/lifetime-rc-20261210/hosted-conflict-flags-replay-closure.json) | 합성 주문·가상 wire 전체 rollback. 외부 Sandbox 결제/지급 PASS와 구분 |
| RC-OPS-01 관측 | 125번째 migration `20270120`로 기존 monitor/메일/관리자 수신 확인을 재사용. verified claim 지연·missing/duplicate accrual·refund net mismatch·미처리 webhook·실패/지연 지급·paid ledger mismatch 검사. **Hosted 장애→health503→실제 경보 메일→정상 RPC 재처리→health200→복구 메일→관리자 수신 확인**. [Hosted](../output/lifetime-rc-20261210/integrity-monitor-hosted-final.json), [누락 탐지·복구 DB](../output/lifetime-rc-20261210/integrity-monitor-hosted-sql-probes.json) | GitHub 외부 watchdog schedule/알림·장기 관측·운영 담당/응답시간 수락 없음. 모든 공격/제공자 장애의 실증을 주장하지 않음 |
| RC-OPS-01 성능 | Hosted API 180 reads/동시3: 오류0; admin p50/p95/p99=38/573/576ms, 정산30/88/88ms. 동시10·50 각각50 read burst 오류0, p95=459/459ms, 처리량67/102rps. referral Index Scan0.064ms, monitor11.331ms; 격리 PostgreSQL 모니터 1k/10k/100k 관계 p95=5/2/15ms(각5회·전부 rollback), [측정](../output/lifetime-rc-20261210/lifetime-scale-integrity-monitor.json); 관측 시 lock wait0/deadlock0. [API](../output/lifetime-rc-20261210/hosted-read-performance-final.json), [burst](../output/lifetime-rc-20261210/hosted-read-burst-final.json), [계획](../output/lifetime-rc-20261210/hosted-query-plans-closure.json) | 현재 referral3/원장22의 소규모 측정. 기존 목표 50 concurrent users/3x peak의 지속 workload·pool/memory·정산 생성·Auth/결제 쓰기 성능 수락은 미완료. 통계의 p99는 소표본 |
| 상품 SSR | Hosted12 reads 동시2: 오류0, p50=2,202ms/p95=5,077ms. invitation consent p95=1,673ms, product consent1,743ms, callback shell461ms. [측정](../output/lifetime-rc-20261210/hosted-route-performance-final.json) | **NOT_ACCEPTED**. 합성 상품은 nonindexable/private no-store이며 request region hnd1→function iad1/공개 상품 상세 다단 조회가 관측됨. 기존 실제 상품 단일 probe722ms는 p95 대체 근거가 아님. 기준 완화·무관한 catalogue 리팩터링 없이 소유자 수락/추가 측정 필요 |
| 회귀 | 최종 후보 **707 PASS / 0 FAIL / 0 SKIP**, PostgreSQL 독립 세션 포함. OAuth browser4/4, SSR14/14, lint/build/API types 통과. [최종 matrix](../output/lifetime-rc-20261210/release-gate-closure-summary.json) | SSR/UI upload source는 `eba6522`와 최종 후보 동일. 통과 후 앱 소스 변경 없음 |

신규 Google QA referral `9ab516c3-b5a0-465d-94d6-66912650fd7b`(member `5cac917c-8232-444d-9fd4-bc308dc93ed1`)는 A/100bps/invitation이다. 이메일 자동 연결은 기존 Auth `b8b5094e…`·referral `c652438c…`에 google identity만 추가했고 관계3개·원장22개를 유지했다. 승인 테스트 사용자 allowlist는 업무 Google Cloud 프로젝트에3명으로 증가했다. 수동 linking은 활성화하지 않았다.

Vercel 전용 **staging** 배포 `dpl_H5uVkNHCETmwLVamoCLPNFEHnRXL` (`welmes-6vx5x0ns7…vercel.app`) READY, upload577개가 최종 후보와 일치한다. Edge worker version8·migration20270120을 함께 사용한다. [소스 매핑](../output/lifetime-rc-20261210/final-release-source-closure.json). 일반 Preview는 Production 공개 URL을 상속하는 것을 로그인 전 발견해 사용 중단했고, 사용자 명시 승인 후 해당 배포1개만 삭제했다. 신규 Staging callback allowlist만 추가했다. 런타임 anon key claims/network가 Staging ref임을 확인했다. 공개 미디어 cache 내 Production URL 문자열을 실제 DB 연결로 오인하지 않는다.

실제 Scenario A는 이미 부분 환불됐으므로 Scenario B의 지급 전¥2,000 주문으로 재해석할 수 없다. B는 **새 Sandbox 주문을 정상 1일 이상 hold·월 마감·최소¥1,000·독립 승인으로 가상 지급한 후** 최초 부분 환불해야 한다. 현재 달력을 우회할 안전한 Hosted clock hook은 없으며 새 infrastructure/production code clock 기능을 도입하지 않았다. 단순 fixture 날짜 변경으로 이 P0를 닫지 않는다.

최종 Staging: acquisition/invitations=false, QA approved0, hold=NULL, referral3, 원장22/¥5,780, 기존 원장20/¥4,280, 실제 Sandbox 경제적 원장2/순¥1,500, 정상 accrual duplicate0, 열린/미전달 경보0. 비금융 장애 outbox1개만 명시적으로 정리했고 경보·수신·실제 제공자/금융 이력을 보존했다. [최종 상태](../output/lifetime-rc-20261210/gate-closure-final-state.json). 테스트 중 만료 토큰을 캡처한 성능 probe가401을 반환한 시도도 별도 증빙으로 남기고, 새 session을 사용한180/180 성공 측정과 구분했다.

법률·약관·개인정보 승인은 **PENDING_APPROVAL**다. 아래 기존 승인 초안을 유지하며 실제 운영 약관은 공개하지 않았다. 모든 남은 조치는 [단일 Operator Approval Checklist](LIFETIME_AFFILIATE_RUNBOOK.md#operator-approval-checklist)에 통합한다.

## 1. 이전 NO GO 원인과 이번 해결 범위

이전에는 Hosted 이메일/Google 인증, 배포된 후보의 Sandbox 수수료 연결, 두 PostgreSQL SKIP, 성능·관측, 법률·정책 승인 및 소스 출처가 남아 있었다. 이번에 실제 이메일 초대 가입, Google 상품 유입 가입·재로그인, Sandbox 캡처·서명 웹훅·중복 재전송·부분 환불·독립 원장 조정, 관리자 승인 권한 결함, 관리자 반복 집계 및 두 SKIP을 해결했다. 전체 제공자 구매부터 월 정산·가상 지급·지급 후 제공자 환불까지 **동일 신규 주문을 하나의 Hosted 브라우저 흐름으로 완주한 것은 아니다**. 이 핵심 한계를 조건부 GO로 바꾸지 않는다.

## 2. 최종 코드와 배포 출처

- 배포된 최종 코드: `2e20ff7063b5bc6c217859acc00451d76bbcd425`.
- 실제 Hosted Staging: `dpl_EpEJCLmVYF2AAPHL2LQFcHFgksxa`, `https://welmes-82vgmcydd-welmes0001-8815s-projects.vercel.app`, READY.
- 기존 stable alias: `https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app`.
- Staging Supabase: `zkzxrpfmoskwhitkaudu`, migration `20270119`까지 124개. Production ref를 대신 사용하지 않았다.
- [배포 source](../output/lifetime-rc-20261210/staging-release-final-source.json), [source manifest](../output/lifetime-rc-20261210/release-source-manifest.json)에 577개 실제 업로드 파일이 커밋 내용과 일치함을 기록했다. Vercel `gitDirty=1`은 업로드에서 제외된 QA/증거 파일 때문이며, 업로드 대상의 불일치는 0개다.

## 3. 기존 구현 감사와 직접 발견한 문제

계정은 `affiliate_accounts`, 주문 주체는 `members`/`orders.member_id`다. 조직/직원 소속 모델은 없으며 별도 Organization이 있는 것으로 가정하지 않았다. 기존 상품 추적은 `/r/:code`, 동의·서명 HttpOnly 쿠키, 기존 24시간 마지막 적격 클릭이다. 첫 유효 회원 추천 후보는 이 정책과 분리해 보존한다.

관리자 보고서는 전체 집계를 Affiliate마다 반복 호출하고 있었다. 전역 집계 1회, 50개 ID 페이지, 펼친 계정 상세만 로딩하도록 바꿨다. 기존 관리자 사업자 승인 버튼은 Hosted `members.status` UPDATE 권한 누락으로 403이었다. 해당 열만 additive grant하고 자기 승인/RLS/정지 전용 RPC 경계를 실제 SQL로 검증한 뒤 Hosted 버튼 승인을 확인했다.

이전 성능 스크립트는 합성 주문 시각이 추천 확정 이전이라 구매 코호트에서 빠졌다. 날짜를 수정하고 추천 회원 수·첫 구매·반복 구매·총액 assertion을 추가했다. 827ms 이전 측정값은 수정 후 결과와 직접적인 성능 개선 비율로 비교하지 않는다.

## 4. 최종 아키텍처와 재사용

상품 링크 / 일반 초대 → 기존 동의·서명 추적 → 첫 유효 추천 후보 → 신규 Auth claim과 인증 완료 → 영구 회원 추천 → 상품 귀속 우선/추천 보완 → 기존 상품 라인 수수료 엔진 → append-only 원장 → 기존 JPY 월 정산·독립 승인·증빙·대사.

계정·지갑·지급 계좌·정산 엔진을 추가하지 않았다. 기존 주문 가격·재고·멱등성·배송·환불·worker·위험 검토를 재사용한다. 수수료는 서버 스냅샷의 적격 상품 금액 × 100bps를 기존 JPY 내림 방식으로 계산한다. 배송비·세금·관세를 임의로 새 산정 대상에 넣지 않았다.

## 5. 영구 관계·기존 링크·중복 방지

기존 `/r/:code` URL과 코드를 유지하고 `affiliate_links`에 invitation 유형을 추가한다. `affiliate_member_referrals.member_id` UNIQUE와 UPDATE/DELETE 거절 트리거가 추천인을 보호한다. 시간 만료 열·휴면 만료 로직은 없다. 기존 회원/과거 클릭 backfill도 없다.

상품 우선 귀속을 라인 단위로 적용한다. `affiliate_order_lines(order_item_id)` UNIQUE, accrual/confirmation 라인당 partial UNIQUE, 기존 이벤트/idempotency key와 잠금이 유형 간 중복을 차단한다. 상품 링크 B의 유효한 해당 상품에는 B만 지급하며 추천인 A 관계는 계속 남는다. 가입 현금·간접 추천 수수료는 없다. 5년·10년 로컬 및 10년 Hosted SQL 구매는 통과했다.

## 6. Google OAuth 설정·검증

사용자가 Google만 추가하도록 확정하고, `mingyu@welmes.business` 계정으로 설정·필요 시 프로젝트 생성·Google API User Data Policy 수락을 명시적으로 승인했다. 개인 Gmail 계정의 `gen-lang-client-0026075006`는 조사만 했으며 설정하지 않았다. 업무 계정의 `welmes.business` 조직 아래 `welmes-staging-oauth`를 생성했다. 외부 Testing, 승인 테스트 사용자 1명, Staging Supabase Callback만 설정했다. 처음 생성된 비밀값은 교체 후 비활성화·삭제했다. 현 비밀값은 Supabase Staging과 저장소 밖 0600 임시 파일에만 있다.

Google PKCE 전용 tab sessionStorage와 짧은 HttpOnly 추천 증표를 사용한다. 최종 Callback은 시작 origin에 남고, 서버 getUser로 확인한 신원만 기존 completion RPC에 전달한다. 기존 이메일 인증 흐름은 유지한다. [설정·세부 증거](GOOGLE_OAUTH_STAGING_SETUP.md).

`VERIFIED_HOSTED`: 상품 링크 → Google 계정 선택·동의 → PKCE 200 → completion 200 → 사업자 신청. `mingyu@welmes.business`에는 상품 `990991` 정보와 A 추천·100bps 관계 1건이 생성됐다. 재로그인/다른 링크/잘못된 Callback 재실행 후 관계는 그대로다. 최종 `2e20ff7` 배포에서 새 브라우저 origin으로 기존 Google 로그인을 다시 확인했다. [최초 가입](../output/lifetime-rc-20261210/hosted-google-signup.json), [최종 커밋 재로그인](../output/lifetime-rc-20261210/hosted-google-final-commit-relogin.json).

미검증: 별도 신규 Google 계정의 초대-first 가입, 이메일/Google 자동 계정 병합, 실제 제공자 동의 취소·재시도와 no-referral 신규 Google 계정. 로컬 PKCE·취소·replay·기존 로그인 테스트는 별도 4/4이며 이를 Hosted PASS로 옮기지 않는다.

## 7. 실제 이메일·일반 초대 검증

`VERIFIED_HOSTED`: 일반 초대 링크 → 승인된 테스트 주소 `welmes0001@gmail.com` 회원가입 → 실제 Supabase 메일 수신 → 다른 탭에서 인증 링크 → 사업자 신청 화면 → invitation 유형 A 추천·100bps 관계 생성. 메일은 Gmail 연결 도구로 수신 확인했고 토큰은 보고서에 보관하지 않았다. Google product와 email invitation을 합쳐 2건이며 [DB 증거](../output/lifetime-rc-20261210/hosted-email-and-google-referrals.json)에 기록한다. 최초 Google 가입과 이메일 가입 시 커밋, 최종 follow-up 커밋의 차이를 evidence matrix에 구분했다.

## 8. 새 Hosted Payment Sandbox

`VERIFIED_SANDBOX`: 실제 Hosted Google 가입 회원이 정상 사업자 신청·합성 인증서 제출 후 관리자 UI 승인을 거쳐 다른 상품 `990992`를 checkout했다. 정상 가격은 ¥200,000, 주문 `ORD-20261210-EF05F`, PayPal 주문 `3BX31619LN519962M`, 캡처 `24135848AT251291H`다. Sandbox 구매자의 실제 승인을 받은 capture API 200과 DB paid/JPY 금액을 대조했다. [캡처 DB](../output/lifetime-rc-20261210/sandbox-capture-db.json), [제공자 GET](../output/lifetime-rc-20261210/sandbox-capture-provider.json).

서명 캡처 이벤트 `WH-1TX30410CG8608216-7XC68513P6583822L` outcome=paid를 확인했다. PayPal 재전송 API 202 후 캡처 이벤트 1건/적립 1건 ¥2,000을 유지했다. [재전송](../output/lifetime-rc-20261210/sandbox-webhook-redelivery.json), [DB 불변조건](../output/lifetime-rc-20261210/sandbox-webhook-redelivery-db.json).

실제 Sandbox ¥50,000 부분 환불 `37331606DG609644A`가 201 COMPLETED, 서명 이벤트 `WH-4HR4628203716130A-6U864066FH5943231` outcome=partially_refunded로 반영됐다. 관리자 A가 정상 UI로 배분을 제출하고 합성 관리자 B가 독립 승인해 −¥500 append-only Adjustment가 생성됐다. 재승인은 duplicate=true다. [최종 금융 증거](../output/lifetime-rc-20261210/sandbox-financial-evidence.json).

## 9. 금융 무결성과 검증의 한계

확인된 경제적 라인은 하나, 요율 1%, 원장은 +¥2,000/−¥500, 순수수료 ¥1,500다. 유형 간 중복 accrual 0건이며 두 관리자의 maker/checker ID가 다르다. 기존 원장 20건/¥4,280은 별도 비교에서 보존됐다. 추가 두 원장 행을 합친 현재 총액은 22건/¥5,780이다. Confirmation/payout을 수익에 한 번 더 더하지 않는다.

제공자 거래와 같은 주문에서 합성 공급·배송·수수료 확정까지 실제 Hosted RPC로 리허설하고 **전체 ROLLBACK**했다. NULL 운영 보류일은 확정을 차단했고, rollback-only 합성 0일 정책에서만 confirmation 1건이 생성됐다. 운영 hold는 NULL 그대로며 실제 배송은 없다. [리허설](../output/lifetime-rc-20261210/sandbox-shipment-confirmation-rehearsal.json).

최종 스키마에서 월 마감·예약·독립 승인·가상 지급 ¥2,000·지급 후 환불 −¥500/최종 음수 잔액을 다시 검증하고 전부 롤백했다. [월 정산 리허설](../output/lifetime-rc-20261210/staging-release-financial-rehearsal.json). 이는 제공자 결제 주문의 끝까지 연결된 payout 증거가 아니다. 현재 제공자 주문의 배송/반품 검토 hold와 미확정 수수료는 의도적으로 남아 있다.

## 10. Test Evidence Matrix

전체 명령·대상 SHA·환경·통계는 [기계 판독 증거](../output/lifetime-rc-20261210/final-verification-summary.json)에 있다. 별도 테스트 실행 수를 중복 합산해 부풀리지 않는다.

| 검사 | 결과 | 증거 |
| --- | --- | --- |
| 전체 회귀, PGlite 및 실제 PostgreSQL 포함 | 706 PASS / 0 FAIL / 0 SKIP | [로그](../output/lifetime-rc-20261210/regression-release-final.log) |
| SSR/production build | 14/14, build 성공 | [로그](../output/lifetime-rc-20261210/ssr-release-final.log) |
| lint, API/project types, migration preflight | 성공, 124 migrations | [lint](../output/lifetime-rc-20261210/lint-release-final.log), [types](../output/lifetime-rc-20261210/api-types-release-final.log), [migration](../output/lifetime-rc-20261210/migrations-release-final.log) |
| Affiliate 관리자/파트너 브라우저 | 3/3 | [로그](../output/lifetime-rc-20261210/affiliate-browser-final.log) |
| Google PKCE 브라우저 | 4/4 | [로그](../output/lifetime-rc-20261210/google-browser-final.log) |
| Lifetime local browser + real SQL | 1/1 | [로그](../output/lifetime-rc-20261210/lifetime-browser-final.log) |
| 이메일/비밀번호/회원 신청 회귀 브라우저 | 9/9 | [로그](../output/lifetime-rc-20261210/auth-regression-final.log) |
| broader browser audit, Google 초안 commit 기준 | 131 PASS / 0 FAIL / SSR 변형 1 SKIP | [로그](../output/lifetime-rc-20261210/browser-audit-google-final.log) |
| 그 SSR 변형을 별도 enabled build로 실행 | 4/4, 해당 변형 PASS | [로그](../output/lifetime-rc-20261210/analytics-ssr-variant.log) |

## 11. 이전 SKIP 2건

`PostgreSQL independent sessions: first touch, signup receipt replay, order retry and worker claims`: 명시적 `LIFETIME_TEST_DATABASE_URL`가 없어 skip됐다. `real PostgreSQL serializes trash against replies and concurrent initial submissions`: `SUPPORT_TEST_DATABASE_URL`가 없어 skip됐다. 전자는 추천/구매 race에 직접 관련된 출시 게이트, 후자는 지원함 동시성 회귀다. 둘 다 별도 localhost PostgreSQL 55438/명시된 전용 DB에서 실행했고 최종 706에 포함돼 PASS다. 외부 자격증명은 필요 없다. 기존 55437 DB는 임의 reset하지 않았다.

초기 실행의 Node native assertion은 support HTTP 테스트 종료 시 연결을 닫아 해결했다. 브라우저 병렬 Vite cache 경쟁은 순차 실행으로 해결했다. assertion 삭제나 실패 test skip 전환은 하지 않았다.

## 12. Security & Privacy

서버 Origin·서명·Auth 신원 검증, RLS/IDOR, 기존 회원 소급 등록 거절, self-referral·1단계 추천, duplicate receipts, append-only 원장·불변 관계·한 라인 한 수수료 제약을 실제 SQL/로컬 테스트에서 확인했다. 관리자 status grant는 해당 열만 허용하고 자기 승인 및 is_admin 변경은 거절된다. suspend 경로는 전용 audited RPC를 유지한다.

Affiliate 보고서는 연락처·배송지·결제정보·상세 상품 목록 대신 불투명 추천 ID와 집계만 제공한다. Google secret은 브라우저 환경 변수에 넣지 않았고 업로드 manifest에서 secret/QA 경로를 제외했다. Google 지원 계정/조직/프로젝트를 업무 계정으로 재확인했다. 임시 합성 관리자 B 해시는 백업 후 테스트용으로 바꿨다가 원복·확인했고 해당 브라우저는 로그아웃했다. [복원](../output/lifetime-rc-20261210/admin-b-password-restored.json).

## 13. Performance Benchmark

실제 로컬 PostgreSQL에 추천 1k/10k/100k 및 주문 375/3,750/37,500, 정확한 25% 구매/12.5% 반복 코호트를 만들고 전부 rollback했다. 100k에서 p95는 전역 관리자 404ms, Lifetime 상세 436ms, 기존 partner report 1,012ms다(각 5회). [재현 script](../scripts/measure-lifetime-affiliate.mjs), [측정](../output/lifetime-rc-20261210/lifetime-scale-admin-report.json). 관리자 초기 화면은 모든 계정의 상세 report를 호출하지 않으며 목록은 50개/최대 100개로 제한한다.

이는 Hosted capacity, 100개 Affiliate 동시 접속, DB pool/메모리/lock/deadlock 전 범위 인증이 아니다. 운영 부하 시험은 하지 않았다. Hosted 출시 임계치·동시성·대시보드/월 정산 SLO 수락은 아직 필요하다.

## 14. Observability 및 장애 대응

기존 worker/monitor cron, lease/재시도·exhaustion, queue age, batch mismatch, delivery receipt 경보를 재사용한다. Staging 최종 snapshot은 due/exhausted/mismatch/consecutive failures 0이며 예약 worker 성공이 이어진다. [현재 상태](../output/lifetime-rc-20261210/staging-release-final-state.json). 과거 상품 제휴 알림 수신 증거를 Lifetime 인증 이상 알림 검증으로 바꾸지 않는다. 추천/commission/정산은 기존 audit ID·order/line/event key로 대사한다. 인증 성공 뒤 추천 누락 탐지·외부 watchdog의 실제 schedule/receipt·장기간 관측은 최종 운영 수락 전 추가 검증 대상이다.

## 15. Feature Flag와 QA 종료 상태

Staging의 `lifetime_acquisition_enabled=false`, `invitation_links_enabled=false`, QA approved 정책 0건, hold=NULL로 종료했다. 최초 1% policy boundary는 되돌리지 않으며 기존 2% 주문 snapshot/원장은 그대로다. 관계 2건·실제 Sandbox 주문/원장 2건·독립 환불 검토를 삭제하지 않았다. 새 획득을 꺼도 기존 계약·금융 이벤트는 유지한다. [QA 종료](../output/lifetime-rc-20261210/staging-hosted-qa-close.json).

Google provider와 Google 버튼은 승인된 Staging Testing 설정으로 남아 있다. Lifetime 획득 닫힘과 Google 일반 로그인은 별개다. Production Google 기능은 기본 false이고 배포/자격증명 변경이 없었다.

## 16. UI·다국어·Commercial readiness

Google 버튼은 로그인/가입에만 추가하고 기존 사업자 신청·승인을 재사용한다. 13개 기존 locale에 Google 문구를 추가했다. 관리자 lazy detail·일반 초대 복사·개인정보 집계·모바일/desktop local regression은 통과했다. 모든 기존 Affiliate 문구를 13개 언어로 완역했다고 주장하지 않는다. Google-only 계정의 비밀번호 설정·수동 identity linking UX는 별도 보강 검토 대상이다.

## 17. 약관·법률 준비

평생 1%, 시간 만료 없음, 적격 구매, 상품 우선·중복 제한, 환불/차지백, 배송·JPY 정산·지급 자격과 기존 권리 보존을 안내 초안에 반영했다. 아직 시행본 법률 승인·필요 번역이 아니다. 일본 APPI/국외 처리·보관과 삭제/탈퇴·사업자 승계·프로그램/서비스 종료·기존 계약 변경·세무/원천징수·광고 표시·지급 국가·반품 보류에 경영진/전문가의 승인 증거가 필요하다. Google 정책 수락은 Affiliate 프로그램 법률 승인과 별개다.

## 18. Unit Economics

수수료 비용/적격 상품 매출은 분석 가능하며 원가·마진의 검증된 불변 주문 스냅샷이 없어 GP/contribution margin 실증은 미확정이다. 매출 1%는 총이익률 5%에서 총이익의 20%, 2%에서 50%, 1%에서 100%를 소비한다. 가격·요율·적격 상품 제외 정책을 임의 변경하지 않았다. 신규 대규모 BI를 만들지 않았고 실제 원가 데이터 연결을 미완료로 기록한다.

## 19. Migration·데이터 보존

`20270118`: 전역 관리자 집계와 제한된 ID paging RPC. `20270119`: 기존 승인 UI용 UPDATE(status) 열 grant. 원장/관계 재작성·delete·backfill이 없다. 124개 fresh schema 설치는 전체 회귀에 포함된다. Staging 기존 원장 20건/¥4,280은 보존됐고 이번 Sandbox 이력은 별도다. Production migration ledger가 없다는 기존 감사 결과 때문에 124개 전체 push/replay는 금지한다. 최신 운영 schema와 정확한 dependency bundle 비교·백업/restore rehearsal 및 rollout review를 승인 전 다시 수행해야 한다.

## 20. Deployment·Rollback rehearsal

구체 실행/Incident 절차와 모든 운영자 항목은 [통합 runbook](LIFETIME_AFFILIATE_RUNBOOK.md)을 따른다. Staging은 schema → code → flags closed → smoke → 합성 QA → 대사 → 신규 획득 종료를 실행했다. 정상 관계/원장 생성 뒤 schema drop이나 전체 DB 과거 복원은 일반 rollback으로 사용하지 않는다. 전 단계 UI로 되돌리더라도 Lifetime DB wrapper와 raw order function 권한 차단을 보존한다. 운영의 최신 backup·schema reconcile은 별도 승인 전 실행하지 않는다.

## 21. Blocker Registry — previous checkpoint

최신 상태는 문서 상단 Final Release Gate 표와 단일 Operator Approval Checklist를 따른다. 아래 표는 이전 작업 당시의 차단 원인을 보존한다.

| ID | 상태·출시 영향 | 실제 원인/시도·남은 작업 |
| --- | --- | --- |
| RC-FIN-01 | NOT_VERIFIED · P0 | 새 Hosted provider 주문의 배송→확정→월 마감→가상 지급→지급 후 제공자 환불 연속 경로는 미완료. 실제 capture/refund와 별도 SQL rollback 지급 리허설은 통과. 승인된 hold·닫힌 월/virtual-time test 계획으로 동일 주문의 연속 검증 필요 |
| RC-AUTH-02 | NOT_VERIFIED · P0 범위 확인 필요 | Google product 신규 가입/최종 재로그인과 email invitation 성공. 추가 승인 Google identity 없이 invitation-first Google/자동 email merge/실제 cancellation·무추천 신규 계정 matrix는 미완료. 승인 테스트 계정을 추가해 실제 제공자 검증 |
| RC-OPS-01 | NOT_VERIFIED · 출시 gate | 최종 hosted 부하·연결 풀·lock/메모리 SLO, Lifetime 추천 누락 경보와 외부 watchdog·장기 관측 수락이 없음. 로컬 100k benchmark와 정상 worker snapshot은 통과 |
| RC-LEGAL-01 | PENDING_APPROVAL · 출시 차단 | 시행 약관·평생 기존 권리·개인정보 보관/탈퇴·국가/세무/광고·hold 정책 전문가/회사 승인 없음. 승인 초안·문구 준비 완료 |
| RC-REL-01 | PENDING_APPROVAL · 운영 배포 차단 | reviewed branch는 원격 main 미병합/미Push. 최종 code SHA 확인·현재 Production schema 맞춤 bundle·backup/rollback·운영 배포 및 pilot 공개의 별도 승인 필요 |
| RC-UX-01 | NOT_VERIFIED · 범위 제한 | 전체 Affiliate 13개 언어 완역, Google-only password/security UX, 검증된 원가/마진 리포트는 미완료. 운영 정책과 범위를 분명히 표시해야 함 |

권한을 반복 요청하지 않고 직접 가능한 변경·실제 Staging 설정·테스트를 수행했다. 추가 테스트 사용자의 본인 인증/최종 법률·운영 권한 승인은 자동화로 대체하지 않는다.

## 22. Git 이력

원래 기능 커밋 `b5a30e5`, `31e560b`, `ad8a4d4`를 유지했다. 후속: `50e1fec` safe PostgreSQL runner, `e4b9cc3` 관리자 report, `1589a59` 배포 제외, `cad6919` Google PKCE, `0a663c7` same-origin Callback, `faa9175` 승인 열 grant, `5f924ad` 프로필 복원, `2e20ff7` browser/SSR test 격리. 문서/증거 커밋은 별도로 추가한다. 원격 push/main merge는 없다.

## 23. 주요 파일

`supabase/migrations/20270118_affiliate_admin_report_load.sql`, `20270119_member_review_status_grant.sql`; `src/lib/googleAuth.ts`, `src/pages/AuthCallback.tsx`, `src/components/GoogleSignIn.tsx`, `SignIn.tsx`, `Register.tsx`, `src/App.tsx`; `server/affiliate-signup.mjs`, `server/runtime.mjs`; `tests/google-oauth.browser.mjs`, `affiliate-signup.test.mjs`, `affiliate-lifetime.test.mjs`, `affiliate-admin.browser.mjs`; `scripts/safe-test-runner.mjs`, `scripts/lib/test-target-safety.mjs`, `scripts/measure-lifetime-affiliate.mjs`; 기존 locale 13개 및 `.env.example`.

## 24. 최종 상태·증거 관리

코드 구현은 IMPLEMENTED, 위 명시된 로컬·DB·Hosted·Sandbox·Staging 증거만 각각 해당 VERIFIED 상태다. Mock/provider simulation과 ROLLBACK을 실제 외부 지급 PASS로 표현하지 않는다. [final-verification-summary.json](../output/lifetime-rc-20261210/final-verification-summary.json)에 명령·통계·SHA를 모았고 [Source manifest](../output/lifetime-rc-20261210/release-source-manifest.json)에 업로드 일치 증거가 있다. 이전 증거는 역사적 의미로 보존하며 테스트가 다시 만든 옛 screenshot 파일은 원본을 복원하고 최신 산출물은 별도 evidence 경로에 보관했다.

## 25. 운영자의 실행 순서

단일 [Operator Approval Checklist](LIFETIME_AFFILIATE_RUNBOOK.md#operator-approval-checklist)에 남은 승인과 구체 후속 작업을 모았다. RC-FIN/AUTH/OPS 기술 게이트를 통과시키고 정책·법률·운영 승인 후 정확한 schema bundle, 백업/복구 지점, flags closed 코드 배포, 기존 상품 smoke, 제한 pilot·대사·관측 순으로 진행한다. 이번 Staging QA 승인·가상 정책은 운영 승인이 아니다.

## 26. Production Readiness

**NO GO.** 이번에 주요 인증·수수료·실제 Sandbox 경로와 기술 결함을 해결했지만 RC-FIN-01의 연속 provider 금융 Golden Path와 나머지 검증·승인이 열려 있다. GO/CONDITIONAL GO 기준을 완화하거나 실제 운영 공개·금융 작업의 승인을 추론하지 않는다.
