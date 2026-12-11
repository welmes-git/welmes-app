# Lifetime Affiliate 전환·복구 Runbook

2026-12-11 Commercial Readiness final merged RC c5c6ec354689867726f7b0e85151581e30af031d; application-source SHA 09a0441a496f8c096935e2fdb6d480bef1f157a1. Final Staging deployment dpl_9VvDXV5oEDYbvcvxW3hjLhwiDFLq is READY at https://welmes-6winhdnam-welmes0001-8815s-projects.vercel.app, custom environment staging, SSR hnd1.

Full regression713/0/0, SSR14/0/0, admin browser13, Watchdog13, migration upgrade rehearsal, build/lint/API types and125 migration preflight passed. Acquisition/invitations remain closed and existing referral/ledger history is preserved. Normal month-close/virtual payout/after-payout provider refund remains DEFERRED — FIRST PAYOUT GATE.

## Current release

<a id="operator-approval-checklist"></a>

## Operator approval checklist

**Latest Watchdog acceptance:** sending-only/domain-limited Resend key created after user approval and stored in GitHub Secret; raw value/temporary files absent. Real Staging fault→one Gmail opened receipt→third fault no duplicate→two healthy observations→one resolved Gmail receipt→incident clear passed, Production healthy. Native GitHub event=schedule is still absent; that specific scheduler gate remains NOT ACCEPTED and its independent stale-schedule alarm is intentionally open. Cron staggered4-59/5UTC, ENABLED=true, STAGING_DRILL=false. No application development/full regression repeated; acquisition/invitation/payoutOFF. See watchdog-acceptance-summary.json. Older key-approval-pending notes below are historical.

**Actual execution:** Production is DEPLOYED, current native-schedule-only SHA1d4dcb14368adeb97746eca711cbd03256341348, Vercel dpl_8gaCLeEhrWQ5RR7DCv6AGJv8YX3i READY; app files match approved RCc5c6ec3. Seven migrations, preservation, core limited Smoke and Production Worker/monitor schedules passed. New scoped Resend key, real opened/resolved inbox receipts and incident dedup/close pass. GitHub native schedule has not fired; that acceptance gate and legal/privacy/Pilot approval remain open. All acquisition/invitation/payout flagsOFF.

**Historical approval checkpoint:** The prior predeployment wait and sending-key confirmation were superseded by explicit user approvals and the actual deployment/key creation above. They are not current blockers.

Independent verdicts: **Deployment GO — DEPLOYED / Commercial Launch NO GO / First Payout NO GO — DEFERRED — FIRST PAYOUT GATE**. The 2027-01-01 time-dependent payout exercise is deferred by the user, does not stop other release work, and must pass before the first real commission payout.

Final source-preserving merge RC is c5c6ec354689867726f7b0e85151581e30af031d, with Production f40ac79 as ancestor and identical file tree to its first parent. Deployed application source is09a0441a496f8c096935e2fdb6d480bef1f157a1. Evidence commits do not change app files. [Release manifest](../output/lifetime-rc-20261210/commercial-release-manifest.json).

- Latest verified Production Vercel deployment: dpl_HnqViYdcFvyg3mtDVarguWNcxCrZ; source SHA f40ac79627dd9fb268b18b8aedf3093ecedcfb3d; source branch work/affiliate-admin-staging-20261210. The Production upload included Administrator UI changes that were uncommitted in the preserved release checkout. The Lifetime candidate began at common parent 1902ea7 and has 18 later commits. The candidate integrates that Administrator UI; final Staging dry-upload verified578 regular files against evidence commit 5fe36dda089ff16b275beb835267bee4eafa8669 with zero file-content differences. See the Staging upload manifest. Production-source upload comparison remains a release action.
- The active Production source SHA was recovered from Vercel deployment metadata and the local preserved release checkout; the remote Git host does not advertise the old SHA. The old checkout also contains a separate worktree with uncommitted admin changes.
- Last read-only Production database baseline: Supabase thookpcnwjbtjoiyzesh, 123 public tables, no migration ledger, Lifetime schema/functions absent, approved policies0, all affiliate flags closed, hold NULL and ledger0/¥0. Staging is zkzxrpfmoskwhitkaudu in Tokyo ap-northeast-1, with preserved referrals3 and ledger22/net ¥5,780; Lifetime acquisition and invitations remain false, approved policies0 and hold NULL.
- Exact additive Production migration set is 20270114–20270120 (7 files); the existing 32-file bundle through 20270113 is already applied per the prior deployment record. Current native snapshot restore and exact7-file rehearsal passed with all160table/71,864row hashes preserved. Recheck current metadata and refresh the backup if business state changes before rollout; the new DB/Storage delta archives now have matching iCloud destination hashes and isUploaded=true. Reconfirm the recovery evidence at actual rollout. The2026-12-09 full Storage byte archive is historical. Do not re-run all SQL or invent a migration ledger.
- Staging final SSR function hnd1 matches Supabase Tokyo. The 30-read synthetic product fixture p50/p95/p99 TTFB is 88/1,945/2,187ms, zero errors, at concurrency2. There is no indexable catalogue item in Staging; public CDN behavior, real public product SEO page, sustained 50-user/3x peak, global field LCP and mobile purchase remain open.
- The final integrated source regression is 713 PASS / 0 FAIL / 0 SKIP; SSR14/14, admin browser13, Watchdog13, policy/ops16, SSR/cache25, mobile Partner1, migration delta rehearsal, build/lint/API types and125 migration preflight passed. Earlier707/14 evidence is preserved.

| Operator action | Required completion evidence |
|---|---|
| RC-REL-01 source integration — completed locally; approval pending | Compare active f40ac79 production code and deployed-but-uncommitted admin UI with the final integrated candidate. The isolated RC merge resolved13 overlaps using the validated Lifetime/admin/Watchdog sources; merged tree equals its first parent. Production source is now an ancestor. Main/its dirty index remain untouched. The current Staging dry upload matches the local evidence commit; final Production input must be rebuilt from the reviewed merge and checked against its exact upload manifest. Do not deploy old main or a partial Lifetime branch. |
| RC-REL-02 recovery point — complete as of current snapshot | Fresh current DB native backup, private PostgreSQL17.6 restore+7-file transaction and160table/71,864row hashes passed. AES256GCM authenticated decryption and plaintext cleanup passed. Storage8979 unchanged version/metadata reuse +1new93063-byte object hash verified; DB/delta archives copied to existing iCloud Backup folder with matching hash and provider isUploaded=true. Recheck at actual rollout; refresh only if business state changed. |
| RC-REL-03 exact DB change | The exact seven-file delta passed an isolated PGlite exercise with legacy 200bps product rule and +¥100 ledger hashes preserved; see the [rehearsal](../output/lifetime-rc-20261210/commercial-migration-upgrade-rehearsal.json). A fresh current native Production snapshot has also passed the seven-file single transaction on a private PostgreSQL17.6 restore with all160table/71,864row hashes preserved and sampled functions matching Production before/Staging after. Current read-only security metadata records27Affiliate RLS tables,24policies,58functions,97indexes and190constraints. Repeat time-sensitive checks at rollout. |
| RC-OPS-01 capacity | Authorized isolated Staging sustained 50-user / 3x peak, Auth/checkout/settlement mutation tests, pool/memory/lock/error/throughput evidence. No Production load. Measure true indexable product and field CWV. |
| RC-OPS-02 external watchdog | Workflow is Staging-only and unaccepted. User has not authorized push/merge/secret changes or new mail. After approval, install it on the repository default branch; set WELMES_AFFILIATE_WORKER_SECRET, WELMES_STAGING_ANON_KEY, WELMES_STAGING_PROTECTION_BYPASS and WELMES_WATCHDOG_RESEND_API_KEY in approved GitHub secrets, then WELMES_AFFILIATE_WATCHDOG_ENABLED=true. Observe scheduled healthy→safe fault→one mail/admin receipt→normal recovery→resolved receipt, retry/dedup and cache-loss behavior; assign primary/backup/SLA and an independent check for missing GitHub schedules. Existing internal Worker mail/unit tests do not complete acceptance. |
| RC-OPS-03 auth/webhook coverage | Current external auth probe checks the Supabase Auth settings endpoint only; it does not perform a signup. Reconcile missing referral claim only after successful Auth inserts. Provider webhook delivery failures need provider delivery logs and bounded safe redelivery; the DB monitor cannot detect a provider event that never reached Supabase. Test both in isolated Staging with disposable approved identities and sandbox orders. |
| RC-UX-01 | Dashboard Lifetime labels cover all13 site locales; local public layout passed 375/390/768/1024/1440 widths. Translate/review public acquisition copy for launch locales; admin Lifetime details/legacy labels still need a Japanese and English review. |
| RC-POLICY-01 irreversible rate boundary | Historical 2%/1–3% product pilot rates are not Lifetime terms. Finance/product owner must explicitly accept migration 20270117 also fixing future eligible product rules at 100bps when Lifetime starts. Existing financial snapshots remain unchanged. |
| RC-LEGAL-01 | Named legal/privacy/tax/business approval for effective terms/date, countries/partner types, disclosure, withholding/payout, return hold, account duplication/withdrawal/re-registration, deletion/retention/cross-border processing, succession and program termination. Current Korean terms/privacy are draft only. |
| First payout gate | After 2027-01-01, verify normal month close, virtual no-transfer payout and provider refund-after-payout on the retained Hosted order or approved equivalent, using the normal calendar/policies/reviews. No date/threshold/reviewer bypass. Block first real payout until PASS. |
| Separate authorizations | Production code+schema deployment with flags off; limited acquisition activation; public launch/terms publication; and first real payout require separate explicit approvals. |

The exact Production source comparison preserved six admin support files byte-identically; AffiliateCenter and the two admin locale maps integrate Lifetime additions. The actual merge resolved13overlaps on the isolated RC branch; its tree is identical to the first parent, Production f40ac79 is now an ancestor, and original main/index remain untouched.
## Production release order after the open approvals close

1. Review the completed source-preserving merge of f40ac79 plus its deployed-but-uncommitted Operator UI;13conflicts were resolved in the isolated branch. Protect the existing main worktree/index. Confirm the reviewed integration SHA and its existing713/14 regression evidence; capture a dry-upload list and compare every regular file/hash.
2. Verify the completed current backup/recovery evidence: private native PostgreSQL17.6 restore+7-file transaction,160table/71,864row hashes, authenticated encrypted DB/Storage delta, iCloud destination hash and provider upload. Repeat timestamped Production metadata/baseline immediately before change; refresh/rehearse only if business state has changed.
3. Rehearse exact 20270114–20270120 only. The committed PGlite historical-row simulation is supporting evidence, not a substitute. Require before/after commerce and finance hashes to be identical, all seven migrations to pass atomically, and both Lifetime switches/policies/relations to remain closed. No migration ledger is created or inferred.
4. With separate Production deployment approval, apply the reviewed additive delta once, deploy the exact reviewed source with acquisition/invitations false, then smoke website/product SSR, registration/email/OAuth, existing product affiliate links, checkout/payment webhook authorization, admin/partner views, payout role boundaries, worker/monitor and alert health.
5. Enable only named disposable internal accounts after legal, privacy, finance and partner-clearance evidence is recorded. Test product priority, lifetime fallback, replay/idempotency, rate boundary, refunds and reconciliation. Compare signup/referral, commission, ledger and preserved financial hashes.
6. Obtain independent legal/privacy/business approval and external Watchdog run/alert receipt before public recruitment. Open acquisition only under separate owner approval; verify one referral end-to-end and reconcile it before widening access.
7. Complete normal-calendar Hosted month close, no-transfer payout and provider refund-after-payout after 2027-01-01 before the first real payout. Keep actual money movement separately authorized and maker/checker controlled.

## Production rollback

The previous active Production deployment dpl_HnqViYdcFvyg3mtDVarguWNcxCrZ is the code rollback target only after verifying compatibility with the additive schema and old commerce/admin smoke. If compatible, restore its Vercel alias while retaining the seven migrations and disabling new Lifetime acquisition. If incompatible, close acquisition and deploy a reviewed forward fix.

After any valid referral, order, provider event or ledger row exists, stop new acquisition and use compatible code/forward fixes while preserving all immutable relationships, snapshots, provider events, ledger, allocations and audit. Do not delete Lifetime schema or restore an old DB snapshot over newer trades. Reconcile before reopening. Forced payout retry, ledger edits or down-migration are not rollback.

## 적용 전

1. [검증 보고서](LIFETIME_AFFILIATE_REPORT_2026-12-10.md)와 남은 출시 차단 조건을 검토한다. 원격 운영 배포·DB 쓰기·실제 결제/환불/송금/알림은 별도 승인 대상이다.
2. 기존 `20270113`까지의 실제 함수·권한·데이터와 신규 SQL `20270114`–`20270120` 해시를 비교한다. 운영에는 migration ledger가 없으므로 전체 디렉터리를 무조건 push/reset/replay하지 않는다.
3. 원본 계정·링크·상품 규칙·귀속·원장·정산·정책·설정과 백업/복구 방법을 확보한다. 기존 코드 후보의 Git 출처를 정리한다. 이번 작업의 기본 브랜치나 미커밋 전체를 즉시 운영 소스로 사용하지 않는다.
4. `(order_item_id)`의 기존 중복, accrual/confirmation 중복, null/잘못된 FK를 조회한다. 중복이 있으면 금융 데이터를 삭제·재계산하지 말고 근거를 검토한다. UNIQUE 추가 실패는 전체 트랜잭션을 롤백한다.
5. 신규 획득·초대 플래그 false 상태로 승인된 Staging에 설치한다. 설치 SQL은 선행 스키마를 요구한다. 이미 적용된 migration을 강제로 재실행하지 않는다.

## 정책 수락과 활성화

기존 국가·개인정보·광고·세무·정산·반품 보류 승인과 파트너 지급 clearance를 유지한다. 추가 `lifetime_referral` 정책은 다른 관리자의 독립 승인을 받아야 한다. 결정 데이터의 필수 의미는 다음과 같다.

```json
{
  "rate_bps": 100,
  "duration": "lifetime",
  "referral_model": "first_valid_touch",
  "priority": "product_first",
  "terms_version": "lifetime-1"
}
```

이는 기술적 정책 형식이며 법률 승인 그 자체가 아니다. 시행본·시행일·증거·적용 국가·계약상 권리 보호를 승인한 후 등록한다. Affiliate는 새 설명을 읽고 `lifetime-1`을 명시적으로 수락한다. 기존 계정·정산 계좌를 재등록하지 않는다.

승인된 관리자만 `admin_set_affiliate_flags`로 `lifetime_acquisition_enabled=true`, `invitation_links_enabled=true`를 설정한다. 이 RPC는 기존 유효 상품 규칙의 향후 요율을 100bps로 전환하고 감사 기록을 남기며 다단계/캠페인 요율을 켤 수 없게 한다. 기존 주문·원장·정산 금액은 변경하지 않는다. 최초 전환 경계를 나중에 지우거나 과거 요율로 되돌리지 않는다.

일반 상품 링크는 그대로 재사용하고 일반 초대도 같은 `/r/:code`를 사용한다. 활성화를 근거로 과거 회원·과거 주문에 추천 관계나 수수료를 소급 생성하지 않는다.

## 전환 검증

- 기존 상품 링크·최종 상품 클릭 정책과 상품별 원장 귀속을 비교한다.
- 최초 추천 A → 다른 링크 B → 신규 인증 후 A 관계, 기존 회원 로그인 미귀속을 확인한다.
- 다른 상품 구매, 새 브라우저, 쿠키 삭제, 5/10년 안전 시간 데이터, 다른 Affiliate 상품 우선·나머지 라인 보완을 확인한다.
- 기존 배송/부분 배송/반품 보류·부분 환불·전액 환불·차지백·중복 웹훅과 원장 대사를 반복한다.
- 월 마감·독립 승인·불명확 결과·지급 후 환불은 실제 자금 없이 격리 환경에서 검증한다. 합성 지급 결과를 실제 입금 증거로 표시하지 않는다.
- hosted 이메일/OAuth·Sandbox·워커·경보·성능·접근 권한을 실제 배포에서 확인한다. 로컬 Auth fixture나 Staging SQL INSERT가 이 검증을 대체하지 않는다.

## 중단과 긴급 대응

| 제어 | 영향 |
| --- | --- |
| `invitation_links_enabled=false` | 새 일반 초대 링크 제공/발급 중단. 영구 계약은 보존 |
| `lifetime_acquisition_enabled=false` | 새로운 후보·신규 Auth claim 수집 중단. 이미 결합된 가입 인증/재처리와 확정 관계 보존 |
| 상품의 기존 attribution/direct 스위치 | 기존 상품 제휴 수집·선택에 적용. 이미 확정된 Lifetime 관계의 주문 귀속에는 만료 스위치로 쓰지 않음 |
| 기존 지급 요청/위험 보류 | 승인·지급 검토를 보류. 관계/발생 수수료를 삭제하거나 권리를 영구 소멸시키지 않음 |
| 기존 outbox/worker | 이미 발생한 적립·배송 확정·환불·대사 재처리. 신규 획득을 꺼도 계속 운영 |

이전 프런트엔드로 되돌릴 때 DB의 Lifetime 주문 래퍼·관계·원장·권한은 유지한다. raw 기반 주문 함수의 authenticated 실행 권한을 복구하면 영구 귀속을 우회할 수 있으므로 금지한다. 신규 DB를 drop하거나 기존 주문/원장을 수정하는 다운 마이그레이션은 일반 롤백 절차가 아니다.

미확정 가입은 `affiliate_signup_claims`와 증표 결합 상태, 이메일 확인과 현재 승인 정책을 점검한다. 필요 시 기존 worker가 `finalize_pending_affiliate_signups`를 호출한다. 만료된 가입 전 후보만을 이유로 이미 결합된 가입·영구 계약을 삭제하지 않는다. 상품 스냅샷 실패 outbox는 기존 검토 절차를 따르고 현재 정책으로 과거 귀속을 새로 조립하지 않는다.

부정행위·동일 사업자 검토는 기존 Risk review와 근거·액터·사유·승인 로그를 사용한다. 임의 추천인 재배정/삭제, raw 원장 수정, 지급 불명확 상태의 무조건 재송금을 하지 않는다. 계정 삭제·사업자 승계·서비스 종료는 승인된 법률/계약/개인정보 절차가 마련될 때까지 전문가 검토와 개별 권리 보호 판단이 필요하다.

## 이번 검증 증거와 보존 확인

`output/lifetime-affiliate-20261210/`에 코드/마이그레이션 manifest, 로컬 SQL·브라우저·PostgreSQL 결과, 정확한 Staging SQL과 결과를 보관했다. Staging SQL은 최종 ROLLBACK을 포함하며 운영 프로젝트에서 실행하지 않는다. 합성 정책 승인과 가입·주문·지급 기록은 운영 승인이 아니다.

초기 rollback-only checkpoint에서는 계정·링크·원장/함수/설정 동일성과 신규 테이블 제거를 확인했다. 현재 Hosted 배포에는 Lifetime 스키마와 검증된 관계/금융 기록이 의도적으로 남아 있으므로 테이블 부재를 요구하지 않는다. 최신 baseline과 승인된 delta를 비교하고 설명되지 않은 변경은 조사한다. Production 쓰기나 배포는 수행하지 않았다.


## Previous Lifetime Staging deployment and safety state

Historical Lifetime baseline Staging deployment `dpl_H5uVkNHCETmwLVamoCLPNFEHnRXL` and web source `eba6522` are retained in `final-release-source-closure.json`. The Commercial Readiness app source is `09a0441a496f8c096935e2fdb6d480bef1f157a1`, final READY Staging deployment `dpl_9VvDXV5oEDYbvcvxW3hjLhwiDFLq`, exact source SHA metadata, custom environment staging and SSR hnd1. Use **`--environment staging`**, never generic `preview`: Preview inherits Production public Supabase configuration. The failed protected-preview experiment is historical and separate from the final RC.

Google OAuth uses the business-owned `welmes-staging-oauth`, External/Testing and3 approved QA identities. Provider invitation signup, multiple-link first-touch, existing member login, verified-email auto-link, consent cancellation/fresh retry and actual callback replay were verified. Manual account linking stays disabled. Exact new immutable-host callback is allowlisted; do not use wildcard redirects or publish the Testing client.

The actual Sandbox order `ORD-20261210-EF05F` → PayPal order `3BX31619LN519962M` → capture `24135848AT251291H` → commission line34/accrual75(+¥2,000) → refund `37331606DG609644A`/review `e841964a…`/adjustment77(−¥500) retains net¥1,500. Persisted **synthetic QA** shipment `f5cd23d2-73d9-46ff-b288-361ea9d1df98` and delivered event `162f70a4-907f-42c6-9d47-de4bf7363570` use the normal fulfilment RPC; no physical dispatch occurred. Payment review is now closed by the normal verified-partial-refund disposition. No confirmation, settlement or payout for this order is established.

With a normally submitted/independently reviewed1-day QA hold, the current delivery cannot confirm before `2026-12-12T03:04:52.100586Z`. That policy was a rollback probe, so the operational setting is still NULL. Current December payout is rejected; November eligibility is0 for this order. If its confirmation occurs in December, December settlement opens **2027-01-01 00:00 JST (2026-12-31 15:00 UTC)**. Never backdate the confirmation, change ledger defaults, disable immutable triggers or waive minimum/second review. Scenario B needs a distinct not-yet-refunded Sandbox order, normally confirmed and virtually paid¥2,000 before the first¥50,000 refund. Prior synthetic month-close fixtures remain separate evidence.

Final QA close preserves referral3, legacy ledger20/¥4,280 and actual Sandbox ledger2/net¥1,500. Acquisition/invitations=false, synthetic approvals0, hold=NULL; actual provider/financial/referral/audit and alert receipts stay. The intentionally invalid nonfinancial outbox probe alone was removed; the nonfinancial webhook drill is retained with an ignored outcome through the normal event application RPC. [Final state](../output/lifetime-rc-20261210/gate-closure-final-state.json).

## Deployment Runbook

1. Resolve the P0 items in the report and attach final acceptance evidence to the single checklist below. Confirm code SHA, dependency migrations and expected current Production behavior.
2. Review the diff on `codex/lifetime-affiliate-20261210`, protect the original main worktree/index, and approve the source merge/push separately. No force merge, reset, clean, or remote push is implicit.
3. Immediately before an approved Production change, take an approved current backup, verify restore capability, and record the current financial totals, relationship counts, source function hashes, grants/RLS, indexes and FK/unique preflight. Production has historically lacked a migration ledger; never `supabase db push` the entire history blindly.
4. On an isolated current-schema copy, rehearse only the exact reviewed additive bundle. Verify counts and financial totals before/after, and validate that old code and new schema coexist. Investigate duplicate economic lines/accruals instead of deleting or recalculating them.
5. Before any test or rollout, assert both runtime anon-key ref and server Supabase target equal the intended project; refuse generic Preview inheritance. After separate Production approval, apply compatible schema, deploy the exact reviewed code with acquisition/invitations disabled, and verify old product links, checkout, signed payment events, admin/partner views and role denials.
6. Configure approved country/legal/privacy/tax/return-hold and partner clearance evidence using the independent approval UI/RPC. Google Production provider/consent/redirect credentials are a separate authorization; a Staging test client must not be silently promoted.
7. With separate pilot approval, activate new acquisition through `admin_set_affiliate_flags`, which establishes the irreversible forward 100bps boundary. The existing orders remain at their snapshotted rate. Confirm first-touch signup, product priority, direct-repeat fallback and ledger reconciliation for internal accounts.
8. Observe worker/monitor, referral finalization, commission/delivery/refund queues and payouts. Reconcile before broadening pilot volume. Only the operator can approve customer-facing activation.

## Rollback Runbook

| Trigger | Immediate action | Recover without data loss |
| --- | --- | --- |
| Code/Google or email Callback outage | Stop new acquisition/invitation offering; retain original error/event IDs | Roll back compatible UI/server code, keep Lifetime DB wrappers and callback allowlists needed by in-flight attempts; replay verified pending claims through worker |
| Incorrect new referrer or suspected hijack | Stop new acquisition; open audited fraud/correction case; pause affected payout | Preserve immutable referral and touch/claim evidence; require approved legal/finance correction, no direct reassignment/delete |
| Commission omission or duplicate suspicion | Hold affected payout/confirmation; compare order item/source snapshot/idempotency key | Replay saved financial events through existing worker after forward fix; unique constraints reject duplicate accrual; use authorized append adjustment only |
| Payment/refund outage | Preserve provider event ID, signature result and pending outbox | Repair endpoint/configuration and redeliver actual provider event; reconcile provider GET, order/refund reviews and one ledger delta |
| Migration failure | Abort the transaction and stop code activation | Preserve old code/schema compatibility; compare preflight vs actual objects and apply a reviewed forward fix. Never force replay a partial schema |
| DB performance regression | Close acquisition and pause expensive reporting/payout scheduling as needed | Revert query/UI or add reviewed compatible index; retain orders, contracts and queue events; drain after SLO recovers |
| Uncertain payout result | Leave reconciliation-required and reservations intact | Independent reviewer checks transfer evidence before paid/failed outcome; never retry a transfer merely because a request timed out |

A full DB backup restore after legitimate new trades is not the normal rollback strategy. It would erase valid relationships, purchases and finance events. Acquisition pause, compatible code rollback, forward fix and evidence-based replay take precedence.

## Incident Response Runbook

All incidents preserve correlation IDs (provider event/order/line, claim/referral ID, ledger idempotency key, policy version) and use audit reasons without customer contacts, auth tokens or bank details. Record detection time, affected IDs/period, current balances, first action, restoration check and postmortem owner.

| Incident | Detection and triage | Safe recovery and reconciliation |
| --- | --- | --- |
| Referral missing after Auth success | Match verified new Auth INSERT claim, server receipt and first touch; compare worker finalization failure/revocation/policy | Keep in-flight claim; repair callback/worker and rerun bounded finalizer. Never assign by email alone or create retroactive referrals for old members |
| Wrong referrer | Inspect immutable first touch, source link, signup creation/verification and account identity | Stop acquisition, audited case and affected payout hold; protected correction process requires approved reason/authority; maintain evidence |
| Missing/duplicate commission | Compare immutable order item → attribution → line UNIQUE → ledger event keys; check failed/exhausted queue | Repair forward, replay original outbox, reconcile accrual/adjustment/reversal once. Do not delete ledger entries |
| Webhook failure or delay | Provider delivery/signature status vs DB event/outcome and paid/refund state; pending age | Restore endpoint/service secret and request provider redelivery; GET provider evidence and reconcile one economic result |
| Refund adjustment failure | Compare COMPLETED refund amount/currency, approved principal allocation, separate reviewers, ledger target | Retain financial review/payout hold; finish independent allocation and worker retry, then confirm net commission equals floor(eligible remaining × rate) |
| Settlement balance mismatch | Check batch health, reservation totals, confirmed timestamp vs JST cutoff, post-close negative carry | Halt approval/start, compare ledger allocations and requests; approved append adjustment or forward query fix; independent recheck |
| Unclear/failed payout | Result/evidence and reservation held state | Independent reconciliation, no automatic resend; paid/failed audit plus after-payout refund negative adjustment |
| OAuth outage | Provider consent, redirect URI, PKCE origin/verifier, Callback error code and server completion HTTP | Keep email login available; disable Google flag if necessary, restore exact allowlist/secret; no relaxed origin or signature checks |
| New deployment/migration incident | Identify deployed SHA/source-manifest and latest compatible DB objects | Use the rollback runbook; retain immutable contracts and provider events; re-run smoke, role checks and financial comparison |

Migration20270120 extends the existing monitor with verified eligible claims older than15min, missing/duplicate accruals, approved-refund net mismatch, webhooks without outcome older than15min, failed payouts in the last24h, processing/uncertain payouts older than24h, and paid items without matching payout ledger. Claim checks exclude paused policy, revoked consent and known self-referral. These checks report counts only. Incident diagnosis correlates the original private claim/order/line/event IDs; no sensitive values enter email.

Hosted nonfinancial Webhook drill proved health503, one opened email in the approved inbox, normal apply-event retry, health200, resolved email and actual administrator receipt. Missing claim/accrual and refund mismatch/recovery were verified in Hosted SQL rollback. Duplicate normal accrual is blocked by UNIQUE; the monitor check is defense in depth, not evidence of an actual duplicate. Independent GitHub watchdog schedule/notification and long-window reliability are still unaccepted. A failure before any verified server claim/provider event exists needs provider/callback logs and operator triage; this SQL monitor cannot infer an unrecorded external event.

## Historical checkpoint actions — superseded

The older checkpoint checklist is superseded by the current Operator approval checklist above. Its completed Auth matrix and internal financial alert results are retained in the linked historical evidence. Pending calendar payout work is DEFERRED — FIRST PAYOUT GATE, not a blocker to unrelated release preparation.
