# Lifetime Affiliate 전환·복구 Runbook

## 최종 사업 승인 후속 — 현재 기준

Hosted 지속 조회 용량은 **NOT ACCEPTED**다. 격리Staging5RPS/50가상세션 첫구간699.5초에3,497요청/35오류(33상품404+2타임아웃),1.0009%로자동중단했다.3배peak/후속구간NOT RUN. 상품p95 213ms이지만p99 4.95초이며오류를percentile로숨기지않는다. DB44표본연결최대24/60·활성4·잠금/교착0, Vercel676invocation중675hot/1cold, peak563/2048MB. 404origin11건은모두hot이며CDN404기록34건중23HIT/11MISS다. DB/메모리포화나coldstart원인이라고단정하지않는다. 실제fixture/배포는유지됐고중단후단건200; upstream일시실패시번들snapshot에없는합성ID의nullfallback가능성은있으나개별upstream원인은미확정이다. 금융22행/¥5,780/hash와추천4건보존. 추가코드수정·재부하·기능/회귀검증없음.


이번 범위는 일본 국내 법인 출시 가능 범위, 지급기한 충돌, 전문가 검토 자료 하나, 실제 공동대표 등록, 미수락 Hosted 지속 용량이다. 새 기능 개발과 Watchdog·Pilot·전체 회귀·Production 배포 검증은 반복하지 않는다.

**otaro@welmes.business를 두 번째 Production 앱 관리자로 초대·등록했다.** 초대 요청은 2026-12-11 15:21:45 UTC에 수락됐고, `members.is_admin=true` 및 감사 기록이 저장됐다. 공동대표가 직접 초대 메일을 열어 인증해야 한다. 기존 구매자 승인 상태는 변경하지 않았으며, 앱은 인증된 관리자에게 별도로 관리 접근을 허용한다. 현재 역할은 전체 관리자이고 심사 전용 역할은 없다. 잘못 지정됐던 이전 주소에는 권한을 부여하지 않았다. 에이전트는 공동대표로 로그인하거나 정책을 승인하지 않았고, 사업 정책3건은 검토 대기다.

현재 자료는 [국내 출시·전문가 검토 묶음](AFFILIATE_POLICY_APPROVALS.md) 하나다. JP/business 국가 정책·계정별 clearance가 제한하는 범위, 법인 자동 검증 및 구매자 국가 제한이 없는 한계,76/45/57일 지급 예시와¥600 이월 위험, 최소 수정 조항과 현재 hard minimum의 한계, 법률/개인정보/세무 질문, 실제 회사·처리업체 확인사항 및 공동대표의 직접 승인 절차를 포함한다. 과거 “관리자1명”과 일반 사업승인 대기 표시는 이 기준으로 대체한다.

초기 파트너는 일본 법인 중 등기·실제 임원/근로자·납세·계좌·활동·지급기한 검토를 통과한 계정에 한정한다. 개인·개인사업자·대표1명 외 임원/근로자가 없는 법인과 불명확한 거래는 별도 판정 전 제외한다. 해외 국가 정책/clearance를 승인하지 않고 해외 지급 flag는 OFF를 유지한다. `business` 유형은 법인 검증이 아니므로 비공개 증빙을 심사한 계정에만 clearance를 부여한다.

파트너별 조기·소액 지급 예외 기능은 없다. 예외가 필요한 거래는 적법 지급 능력을 확보하기 전 최초 모집에서 제외한다. 실제 지급 OFF와 법정·계약기한을 동시에 지킬 수 없다면 외부 유상 활동을 시작하지 않는다. 이미 발생한 보수채무를 검증 일정으로 지연시키거나 날짜/원장/임계값을 우회하지 않는다. 신규 획득 중단으로 기존 권리가 소멸하지 않는다.

격리 Staging의 지속 읽기 부하는 첫50가상세션/5RPS구간에서오류율중단조건에도달했다. 결과는 `final-business-hosted-capacity.json`에 기록했고3배peak·후속구간은실행하지않았다. 전체지속용량은미수락이며원인조치없는반복부하는수행하지않는다. 이범위는대용량데이터·주문/결제변경부하·fieldCWV·24시간soak를보증하지않는다.

전문가 판정·개인정보 실제 사실·수취인 정책·공동대표의 독립 승인 등 필수 조건 전에는 공개하지 않는다. 조건 충족 후에는 이미 위임된 활성화 권한으로 진행하며, 실제 지급은 별도 검증·승인 전OFF다.

## Final operational result — 2026-12-11 14:44 UTC

**Alternate external Watchdog ACCEPTED.** cron-job.org automatically executed website and boolean Worker/Auth/finance health probes; actual Staging-only synthetic503 twice→one operator Gmail failure receipt14:41:09UTC→normal200→one recovery receipt14:42:13UTC. No job edit during that corrected incident; repeated-failure notification suppression and recovery passed. Production remained healthy, Staging drill=false and all3jobs restored5min. IndependentSupabaseobserver actual14:31/33 and14:41/43UTCcronruns succeeded and confirmed required2Productionjobs healthy. GitHubnative schedule remains0 and is not claimed repaired; alternate replaces its operating role. [Final acceptance](../output/lifetime-rc-20261210/activation-watchdog-acceptance-summary.json). Independent observer404failure→oneopen/outbox→dedup→healthy→resolved/outbox also passed inrollback; actualProductionjobsneverstopped and no extraemail emitted. All3jobswereenabled/healthyat14:48UTC. Existing restrictedResend actual mail evidence remains valid; new provider key/password stored only in GitHubSecrets/Vault, raw values absent.

Production appSHA1d4dcb1, same-source secret redeploy dpl_3KddnQWXSkncHLkgzQr9yhkWUTV9 READY. Minimal Edgehealth source9c1db2b targeted4/4pass. Owner policies approved,3submissions pending real independent-admin review, only1admin currentlyexists. HostedStaging technicalPilot1newemailverified100bpsrelation/ledgerhashpreserved and closed; narrowCDNrevalidation accepted, broadcapacity/actualprice-stockedit/fieldCWV not certified. Commercial **NO GO / DISABLED** because Japan-specific professional/privacy/tax and actual company/processor facts remain unresolved; no generic approval request. First Payout **NO GO — DEFERRED — FIRST PAYOUT GATE**. No effective legal draft published and no funds.


2026-12-11 Commercial Readiness final merged RC c5c6ec354689867726f7b0e85151581e30af031d; application-source SHA 09a0441a496f8c096935e2fdb6d480bef1f157a1. Final Staging deployment dpl_9VvDXV5oEDYbvcvxW3hjLhwiDFLq is READY at https://welmes-6winhdnam-welmes0001-8815s-projects.vercel.app, custom environment staging, SSR hnd1.

Full regression713/0/0, SSR14/0/0, admin browser13, Watchdog13, migration upgrade rehearsal, build/lint/API types and125 migration preflight passed. Acquisition/invitations remain closed and existing referral/ledger history is preserved. Normal month-close/virtual payout/after-payout provider refund remains DEFERRED — FIRST PAYOUT GATE.

## Current release

<a id="operator-approval-checklist"></a>

## Autonomous activation execution — 2026-12-11 latest

The owner delegated policy decisions/environment setup/conditional launch. Do not ask again for those authorizations. Business policy now approved: Lifetime/product100bps prospectively, ¥1,000JPY carry, JST month-end, next-month15th planned transfer,30day delivery hold, company-paid JP bank fees, overseas after per-country clearance. Existing records/rates protected. Production three policy submissions `OWNER-DECISION-20261211` are pending **independent administrator review**, not pending business permission. Production has only one administrator; do not add/impersonate a second reviewer or bypass the built-in separation of duties.

Production-only AFFILIATE_COOKIE_SECRET generated384bit and stored sensitive; same app SHA1d4dcb1 redeployed as dpl_3KddnQWXSkncHLkgzQr9yhkWUTV9 READY. Existing credentials unchanged. Homepage/product/partners/login200. Acquisition/invitations/payout/all activation flags remainOFF. No effective legal publication.

GitHub native schedules remain missing; owner authorized an alternative. Free cron-job.org account confirmed via operator inbox, no subscription/purchase. Its terms disallow security-critical job secrets, so jobs fetch only public website or boolean-only Supabase `affiliate-public-health`; no worker key, account identifier, order/ledger count is sent. The tiny adapter reads existing health/integrity and Auth settings, performs no processing/financial action and returns onlyhealthy true/false with no-store. Targeted3tests pass. Both Production and Staging Edge adapters deployed; the website and Production health jobs each had a real automatically scheduled200 at14:10UTC. No dispatch run is relabelled native schedule. Final notification/self-monitor acceptance is recorded in the later artifact; prior GitHub stale alarm is not falsely cleared as native recovery.

Hosted Staging technical Pilot: one existing synthetic issuer,1new mailbox-alias identity (within3member/20visit/3session envelope). Real consent→email signup→actual received confirmation→verification produced immutable invitation referral bc6dd205-eaa9-456b-90f0-e2d1c1bab71d at100bps. Existing ledger22/net¥5,780/hash458b7e6a62f2b988731d5b936a6a67d9 preserved. Existing other-product/repeat/product-first/nonduplication evidence reused. No Production signup/order/payment/refund/payout. Staging acquisition/invitation/payout then closed and synthetic policy fixtures suspended; relation and ledger retained. This is a short technical Pilot, not7day sustained or external commercial Pilot.

Synthetic indexable Staging product990992: initial MISS TTFB1.976s;6subsequent concurrency1HIT samples TTFB p50/p95/p99=58/64/64ms,0errors; no wholesale/original/set-price fields. Title update observed old CDN object within300s, STALE atage325, new titleHIT after background revalidation at14:16:49UTC. Fixture metadata restored; no Production edit/load/purge. Public CDN can serve stale content up to its configured300s+3600s window; an admin needing immediate correction uses approved purge/redeployment, not the15sL1 claim. Project-wide cache purge would affect Production too and was not exercised. This closes narrow caching behavior only; sustained50user/3xpeak/fieldCWV remains unaccepted.

Specific professional blockers from official sources: Freelance Act2..5 applicability/service-receipt clock and60day remuneration deadline vs delivery30day/monthly15th/minimum carry; Civil Code termination/succession/setoff; APPI actual processor/cross-border route and enforceable retention/deletion (append-only unneeded touches are not assumed forever legal); recipient-specific withholding/invoice/tax classification. Terms/privacy drafts incorporate settled policies and visible advertising disclosure, with no invented opinion/effective date. Missing registered address and provider support/subprocessor facts are not fabricated. [Policy register and official citations](AFFILIATE_POLICY_APPROVALS.md) contains the review-ready questions. Source copies/hash inventory are in legal-official/source-manifest.json.

Commercial launch remains NO GO due these unresolved Japan-specific conditions, independent review and capacity acceptance. Overseas unreviewed countries are excluded rather than treated as a blanket reason to block a cleared cohort; no cohort currently has the required Japan classification/processing evidence. First payout stays NO GO — DEFERRED — FIRST PAYOUT GATE. The delegated conditional activation is standing authorization once genuine prerequisites pass; no further generic launch permission is requested.

## Operator approval checklist — 최종 활성화 승인 (2026-12-11)

Production은 **DEPLOYED**, SHA `1d4dcb14368adeb97746eca711cbd03256341348`. 승인 RC `c5c6ec3`의 앱은 그대로이며 7개 신규 migration 적용·금융 보존·제한적 Production Smoke는 완료했다. **713 PASS / SSR 14 PASS를 재사용**하며 이번 확인은 읽기 전용 운영 설정과 GitHub 실행 이력뿐이다. Commercial Launch **NO GO / DISABLED**, First Payout **NO GO — DEFERRED — FIRST PAYOUT GATE**. 아래 목록이 이전 배포 전 체크리스트를 대체한다.

### 현재 운영 설정과 승인 경계

| 항목 | Production 실측 / 남은 결정 |
|---|---|
| 신규 추천·초대·지급 | `lifetime_acquisition_enabled=false`, `invitation_links_enabled=false`, `payout_requests_enabled=false`; 기타 제휴 활성화 flags도 OFF |
| 적용 요율 | 적립 OFF, 활성 상품별 규칙 0개. 과거 `pilot-1` 기본 직접 200bps(2%), 간접 100bps(1%)가 비활성 값으로 남음. Lifetime은 고정100bps(1%); 최초 활성화가 향후 적격 상품 제휴도100bps로 고정하며 과거 주문 snapshot/원장은 보존. `lifetime_policy_started_at=NULL` |
| 지급 최소·통화 | ¥1,000 / JPY. 미달분 이월. 자동 송금 provider 없음; 승인된 수동 지급과 증빙 대사 방식 |
| 정산·송금일 | Asia/Tokyo 월 마감, 다음 달1일00:00 JST 이전 확정 건과 미지급 이월, 이후 음수 조정 반영. 실제 송금일·처리기한·수수료 부담은 운영 승인 필요; 월 마감이 자동 지급일이라는 의미가 아님 |
| 반품 보류 | `commission_return_hold_days=NULL` — 확정 차단. 최종 배송 증빙 후30일 또는 더 긴 계약/분쟁 기간은 **제안**이며 미승인 |
| 지급 국가·세무 | 승인 국가/정책/파트너 clearance 각0. `international_payouts_enabled=false`; 일본도 자동 승인 아님. 국가별 파트너 유형·JPY 수취·원천징수·청구/신고·증빙을 전문가/재무가 결정 |
| 추천 후보 | 가입 전24시간, 확정 관계에는 만료 없음. 기존 회원 소급 귀속/자기 추천/다단계 금지 |
| Production 서명키 | Vercel Production metadata에 `AFFILIATE_COOKIE_SECRET` 없음. 획득 전 보안 등록·동일 앱 재배포·한정 smoke 필요. Google은 OFF 유지 가능; 제공할 때만 별도 승인/설정 필요 |

[실측 설정](../output/lifetime-rc-20261210/activation-operational-settings.json), [환경 이름만 확인](../output/lifetime-rc-20261210/activation-runtime-metadata.json). 비밀값·고객 데이터는 기록하지 않았다.

### Watchdog 현재 수락

2026-12-11 **13:44 UTC** GitHub 전체 workflow의 실제 `event=schedule` **0건**. 예정 시각 경과 후에만 조사했다. 기본 `main`, active workflow449633386, `4-59/5 * * * *`, Actions 사용 권한, ENABLED=true, STAGING_DRILL=false가 정상이고 GitHub Status도 정상이다. 미발행의 실제 원인은 확정하지 못했다. 기존 활성화/cron 재등록을 반복하거나 dispatch를 schedule로 대체하지 않는다. GitHub 소유자는 [이력/설정](../output/lifetime-rc-20261210/watchdog-acceptance-native-schedule-final.json)과 [진단](../output/lifetime-rc-20261210/watchdog-acceptance-native-scheduler-diagnosis.json)으로 GitHub Support에 문의할 수 있다. 실제 native 성공과 독립 observer의 자연 복구 전에는 **NOT ACCEPTED**.

Resend Sending-only/welmes.business 제한 키, 실제 운영자 Gmail opened1·resolved1 수신, 중복 억제·장애 해제는 기존 증빙을 재사용한다. 새 키·메일·장애 주입은 수행하지 않았다. Supabase 독립 observer는13:33UTC 정상 실행됐고 missing-schedule 경보는 open 상태다. 수동 해제하지 않는다.

### Historical predelegation checklist — current owner permission supersedes approval requests

- [ ] **ACT-01 운영/Watchdog:** 첫 native schedule가 Production·Staging 모두 success, 독립 observer 복구. 실명 primary/backup, 대응시간·에스컬레이션 확정.
- [ ] **ACT-02 운영자/재무:** 향후 상품 제휴까지100bps가 되는 최초 활성화 경계, ¥1,000 최소·JPY/JST 월 마감·이월, 송금일/비용, 반품 보류기간 승인. 기존 주문·원장 소급 변경 금지. 활성화 후 OFF로 경계를 되돌릴 수 없음을 수락.
- [ ] **ACT-03 법률 전문가 + 운영자:** `lifetime-1`의 기존 권리·프로그램/서비스 종료·승계, 탈퇴/재가입·동일 사업자 복수 계정, 환불/상계·부정행위/보류·이의제기, 국가별 광고 표시를 검토하고 최종 언어·버전·시행일·통지/동의 방식 승인. 시행본 공개는 별도 승인.
- [ ] **ACT-04 개인정보 전문가/책임자:** 추천 cookie/가입 claim/영구 관계/원장 데이터의 목적·동의/철회, 보존/삭제·회계/백업 예외, 실제 수탁자·국외 처리, 권리요청 창구/절차 및 대상 언어 고지 승인.
- [ ] **ACT-05 세무 전문가 + 재무/법률:** 국가·개인/법인 유형·JPY 지급수단·계좌/세무 clearance, 원천징수/청구/신고/수수료와 비공개 증빙 저장소 승인. 국가0이므로 JP도 미승인. Release policies/Partner clearances에 검토문서·담당자·시행일을 등록하고 다른 관리자가 승인.
- [ ] **ACT-06 운영 환경:** Production 전용 `AFFILIATE_COOKIE_SECRET` 보안 등록·동일 frozen 앱 재배포·승인된 계정의 consent/signup 최소 smoke. Google을 제공할 경우에만 별도 Production provider/callback/flag 승인 및 확인; 이메일 전용 Pilot은 Google OFF 유지.
- [ ] **ACT-07 미해결 Hosted 수락:** 대표 public 상품의 cold/warm SSR/CDN·공개 재고/내용 갱신 SLA와 purge, 실제 이메일/동의/추천 모바일 흐름을 제한된 범위에서 수락. 정식 확대 전 기존50동시/3배 peak 용량·pool/error·대표 모바일 렌더링 수락. 기존 read-only public/admin/390px·가격 접근제어 smoke와713/14는 재실행하지 않음. Production 부하 금지.
- [ ] **ACT-08 Pilot 운영 승인:** 아래 실명 대상·국가·기간·한도·중단 기준과 전역 flag의 외부 노출 가능성을 승인. 구매자 allowlist/자동 인원·기간 제한이 없으므로 제한을 기술적으로 보장한다고 안내하지 않음.
- [ ] **ACT-09 첫 지급 통제:** `payout_requests_enabled=false`, 수동 송금·batch 승인/start·자금 이동 금지. 실제 지급 검증 보류와 지급 일정/조건을 오해 없이 안내하고 발생 채무·지급 보류의 계약 위험을 법률/재무가 수락. 2027-01-01 이후 정상 Hosted 월 마감→무자금 가상 지급→지급 후 환불 검증은 첫 실제 지급 전 필수이며 현재 PASS가 아님.
- [ ] **ACT-10 별도 활성화 승인:** 위 필수 조건 충족 후 정확한 Pilot flag 변경을 운영자가 승인. Pilot 대사·중단 확인을 마친 뒤 정식 공개는 다시 별도 승인. 기존 배포 승인은 기능 활성화·약관 시행·실제 지급 승인이 아님.

검토 원문은 실제 Legal 페이지가 사용하는 [약관](../src/content/legal/terms-ko.md)과 [개인정보 처리방침](../src/content/legal/privacy-ko.md)의 Lifetime 부록이다. 이전 `docs/legal` 기본 초안만으로 Lifetime 검토를 완료하지 않는다. [정책 승인 register](AFFILIATE_POLICY_APPROVALS.md)와 [기계 판독 체크리스트](../output/lifetime-rc-20261210/watchdog-acceptance-remaining-launch-actions.json)에 책임/증거를 기록한다. AI는 전문가/운영자 승인을 대신하지 않는다.

### 제한적 Pilot 제안 — 아직 미승인

먼저 격리 Hosted Staging의 기존 승인 테스트 계정·Sandbox 증빙으로 반복/다른 상품/직접 방문/상품 우선·중복 방지를 재사용한다. Production Pilot은 법률·개인정보·운영 조건 완료와 별도 승인 후 **실명 JP Affiliate1명, 서로 독립적인 동의한 신규 구매자 최대3명, 7일, 링크 방문20회/일·계획 동시3세션**을 제안한다. JP는 제안이며 지급 국가 승인으로 보지 않는다. 자기 추천·동일 사업자 변칙 가입을 하지 않는다. 별도 거래 승인 없이는 Production 주문·결제·환불·지급0건으로 가입·관계·표시만 수락한다. 금융 귀속은 기존 격리 증거를 사용하며 Production 구매 검증으로 표시하지 않는다.

한도는 **운영자 수동 감시/중단 기준**이다. 기존 파트너 심사·국가 정책·clearance는 링크 발급자를 제한할 수 있으나 구매자 allowlist는 없다. 비공개 개별 초대·광고/외부 모집 금지, 승인된 대상 외 관계 발생 즉시 중단한다. 외부 공유 가능성을 수락할 수 없으면 Production은 OFF를 유지하고 Staging Pilot만 수행한다. 숫자 한도나7일 만료를 자동 강제하는 기능은 추가하지 않는다.

기존 Affiliate Center에서 승인 정책/파트너 clearance/`lifetime-1` 동의·적격 상품을 준비하고, 승인된 창에서 감사 사유와 함께 기존 flag RPC를 사용한다. 상품/초대 경로에 필요한 `program_public`, `link_creation_enabled`, `attribution_enabled`, `lifetime_acquisition_enabled`, `invitation_links_enabled`를 승인된 조합으로 켜며 첫 활성화는 direct100bps와 향후 상품100bps 경계를 설정한다. indirect/campaign/cross-device/international/payout은 OFF 유지. 불특정 신청을 열지 않으며 지정 파트너 신청이 필요하면 그 창만 별도 승인한다. **이번 작업에서는 어떤 flag도 변경하지 않았다.**

개인정보·가격 노출, 비대상/자기 추천, 기존 회원 재귀속, 수수료 누락/중복·원장 불일치가1건이라도 발견되거나 한도 도달·반복 인증/API 오류·감시 불능이면 즉시 신규 획득/초대를 OFF한다. 7일 종료 시에도 OFF하고 가입/관계/집계를 대사한다. 기존 관계·주문·원장·`lifetime_policy_started_at`은 유지하고 Worker·환불/대사는 계속한다. 획득 중단이 기존 관계의 미래 적립까지 취소하지 않음을 운영자가 이해해야 한다.

### Hosted에서 실제 남은 범위

완료된 Chrome 연결·대표 public 상품5997/SEO/이미지·390px 레이아웃·비회원 가격 접근제어·관리자 Lifetime read-only 화면은 더 이상 blocker가 아니다. 미완료는 대표 public 상품 CDN 갱신/재고 표시·cold/warm/현장 렌더링, 실제 동의→이메일 가입→추천/파트너 흐름의 Production 수락(현재 파트너0), 기존 목표의 지속 용량이다. 합성30회/동시2/p95 1.968초를 전체 공개 상품/50사용자 보증으로 확대하지 않는다. 출시 국가·Pilot 범위에 필요한 public 안내/법률 번역·JP/EN 운영 문구 검토만 남기며13개 언어의 이미 완료된 Lifetime label을 다시 개발하지 않는다. 광범위 공개 전 기존 목표를 수락하거나 낮춘 노출 한도를 명시적으로 승인한다; 낮은 한도는 용량 PASS가 아니다.

## Historical Production deployment sequence — completed with activation OFF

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
