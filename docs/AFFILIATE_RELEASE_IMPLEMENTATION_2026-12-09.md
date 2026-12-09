# WELMES Partners 출시 전 구현·검증 기록 — 2026-12-09

이 문서는 이전 완료·GO 문구를 대체한다. 운영 DB/API/배포와 실제 자금 이동은 수행하지 않았다. 승인된 격리 staging과 PayPal Sandbox, 별도 로컬 PostgreSQL만 사용했다.

## 세 가지 상태

| 구분 | 현재 상태 | 남은 조건 |
|---|---|---|
| Implementation Completeness | 요청된 월 마감·정책 승인·국가별 활성화·워커/경보 기능 구현 및 통합 완료 | 전문가의 실제 정책 승인은 구현으로 대체할 수 없음 |
| Technical Readiness | **CONDITIONAL GO — FUNCTIONAL ONLY** | 24시간 관측, 부하시험, hosted capacity, 외부 watchdog 실제 schedule/alert 수신은 미검증이며 승인된 범위에서 제외. Chrome host/auth 회복 후 staging 관리자 smoke를 수행 |
| Production Launch Readiness | 승인 대기 / NO GO | 월 마감, 반품 보류, 국가·세무·개인정보·광고 정책, 운영 담당자/백업, 운영 배포 승인 필요 |

## 대상과 환경

- 정확한 staging: https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app/admin?tab=affiliates
- Supabase staging ref: `zkzxrpfmoskwhitkaudu`.
- Vercel custom staging deployment `dpl_DENwXTkMMzEwciTtRJberjEdxtNC`, `welmes-frqyy2fnl-welmes0001-8815s-projects.vercel.app`의 Ready 및 기존 alias 연결을 CLI로 확인했다. [배포 조회](../output/affiliate-release/deployment-inspect.log).
- 최신 로컬/격리 staging 스키마: 118개 마이그레이션, `20270113_server_read_grants.sql`까지. 2026-12-09 재조회에서도 로컬/원격 이력이 일치했다. [마이그레이션 증거](../output/affiliate-release/migration-dry-run.log).
- 운영 반품 보류일은 NULL이며 승인된 운영 정책은 0건이다. 미승인 국가를 임의 승인하거나 테스트용 0일 보류를 운영 정책으로 설정하지 않았다.

## 구현과 수정

1. `20270104`–`20270110`: 정책별 버전·유효기간·독립 승인, 파트너 국가/세무/수취계정 승인, 국가별 링크·귀속·지급 경계, JST 월 마감, 확정 시점 기준 정산, 변경 불가 원장-배치 할당, 이후 환불/음수 잔액 이월, 승인 최소 보류기간 강제, 관리자/파트너 화면을 연결했다. 과거 주문 환불과 지급 결과 대사는 정책 정지 상태에서도 복구할 수 있다.
2. 공유 워커는 실행 lease, 한 번에 최대 250건·90초, 처리 이력, 재시도 상한, 중복 실행 방지 및 경보 전달/수신을 분리한다. Supabase Edge와 Vercel은 같은 런타임을 사용한다. 인증/JWT 검증은 유지했다.
3. `20270111`: 실제 새 Sandbox 주문에서 드러난 `order_attribution_recovery` 미지원 오류를 수정했다. 정상적인 미승인 정책 거절은 구매를 막거나 복구 큐를 만들지 않는다. 기존 전액 환불 주문은 제공자 증거와 감사 로그로 종결한다. 예상치 못한 snapshot 실패는 관리자 위험 검토로 넘기고 당시 귀속·요율을 재구성하지 않는다. 회귀 시험은 중복 처리와 정책 중지 후 checkout을 검증한다.
4. `20270112`: 보고서의 일별 timestamp→date 변환을 인덱스 가능한 일별 시간 범위로 바꾸고 qualified-click 부분 인덱스를 추가했다. UTC/JST와 7/30/90/365일에서 이전/이후 전체 JSON 결과가 같음을 확인했다. [동등성 증거](../output/affiliate-release/report-optimization-equivalence.json).
5. `20270113`: staging 관리자에서 발견한 문의/환율 503과 상품변경 403의 원인인 SQL 읽기 권한 누락을 수정했다. 서버에는 필요한 컬럼만 SELECT, 상품변경 UI에는 SELECT와 acknowledged 컬럼 UPDATE만 부여했다. 기존 관리자 RLS와 일반 사용자 차단을 유지한다.
6. 실제 PostgreSQL 시험에 사용하던 `postgres` 패키지를 devDependencies/lockfile에 기록해 새 설치에서도 시험을 재현할 수 있게 했다. 브라우저 시험은 lockfile에 맞는 Playwright Chromium으로 실행했다.

권한 수정 후 실제 staging 브라우저에서 문의·환율·상품변경 조회가 각각 HTTP 200임을 확인했다. [보조 API 검증](../output/affiliate-release/auxiliary-api-verification.json). 실제 파트너 세션으로 최신 staging PostgREST 보고서를 연속 5회 조회했고 모두 200, settlement/profile 포함, 63–399ms였다. [hosted 읽기 smoke](../output/affiliate-release/hosted-report-read-smoke.json). 이는 현재 작은 staging fixture의 기능 확인이며 동시 부하 용량 검증은 아니다.

## 새 PayPal Sandbox 증거

최종 staging 브라우저에서 새 주문 두 건을 만들고 기존 저장된 Sandbox 계정으로 승인했다. PayPal Live와 실제 자금은 사용하지 않았다. [원본 DB/제공자 증거](../output/affiliate-release/sandbox-orders.json).

| 경로 | 주문 | 결제와 환불 |
|---|---|---|
| 전액 환불 | `ORD-20261208-D8A9B` | JPY 10,000 캡처 `56C67721DL572570A`; 전액 환불 `4JF128837T209844L` |
| 부분 + 잔여 환불 | `ORD-20261208-22DAF` | JPY 10,000 캡처 `2EX76470634250100`; JPY 3,000 `5CW767706H733614A`, JPY 7,000 `383613681H674100C` |

각 캡처·환불은 서명 검증 경로를 통과한 webhook event ID와 DB 결과로 대조했다. 부분 환불 직후 paid/환불 3,000/검토 true, 최종 refunded/환불 10,000을 확인했다. 배송·반품이 없음을 확인한 뒤 기존 guarded 관리자 RPC로 두 검토를 종결했다. DB 결제 상태를 직접 조작하지 않았다. 임시 `affiliate-sandbox-qa` Edge 함수는 시험 후 staging에서 삭제했다. [삭제 증거](../output/affiliate-release/sandbox-qa-cleanup.log).

새 주문은 승인되지 않은 국가 정책 때문에 제휴 귀속이 없다. 이 결과는 **새 checkout/제공자 환불 검증**이며 새 커미션/지급 Golden Path 증거로 바꾸어 보고하지 않는다. 기존 귀속된 Sandbox 환불의 독립 배분 및 정상/환불 회복 정산 Golden Path는 [이전 격리 staging 기록](affiliate-staging-completion-2026-12-09.md)에 있다. 실제 지급 완료 원장은 rollback-only 시험이고 실제 송금 증거는 아니다.

## 예약 실행·경보

- 기존 Supabase 자원에 pg_cron/pg_net/Vault를 구성했다. 워커는 5분마다, 감시는 2분 offset으로 5분마다 실행된다. cron 성공과 실제 Edge HTTP 200, 워커 실행 이력을 각각 확인했다. 단순 수동 호출을 예약 실행 증거로 사용하지 않았다.
- Resend에서 `welmes.business` 도메인의 verified 상태를 확인했다. 발신자는 `WELMES Operations <alerts@welmes.business>`, 수신자는 사용자가 지정한 `welmes0001@gmail.com`이다. 키는 staging Secrets에만 저장하고 출력/저장소에 기록하지 않았다.
- 테스트 opened/resolved 메일과 실제 큐 지연/복구 메일의 delivery ID를 수신 Gmail 화면과 대조했다.
- staging에 명시적 QA 실패 3건을 기록했다. `worker_failures` 경보가 발송됐고 다음 실제 예약 워커가 정상으로 복구해 recovery 메일을 보냈다. 두 메일 모두 Gmail에서 확인하고 관리자 UI의 Confirm receipt로 수신 증거를 기록했다. [장애 주입](../output/affiliate-release/staging-failure-injection.json), [제공자 전달](../output/affiliate-release/failure-alert-provider-delivery.json), [중복 억제·수신](../output/affiliate-release/staging-alert-dedup.json).
- 반복 monitor 호출 후에도 해당 장애 경보는 한 건, opened/resolved 전달은 각 한 건, 각 attempts=1이다. 과거 큐 지연이 재발했던 기록은 서로 다른 실제 발생이며 중복 메일 성공으로 숨기지 않았다.
- staging snapshot 시점 기준 미처리 큐/열린 경보/미전달 alert 0, 고위험 검토 0, 정산 불일치 0, paid batch 0, 미승인 정책 0, return hold NULL이다. 과거 resolved alert 11건은 Gmail 도착은 확인됐지만 애플리케이션 수신 확인이 기록되지 않았다. 관리자 세션이 만료되어 이 11건을 변경하지 않았고, 새 관측에서는 이를 baseline으로 분리한다. [현재 snapshot](../output/affiliate-release/staging-current-snapshot-2026-12-09.json).
- watchdog 단독 mock 테스트는 GitHub browser audit workflow와 분리했고 9/9 통과했다. 고정 staging target, 두 credential 사전 검사, 응답 schema, 401/403, timeout, unhealthy 응답, 잘못된 URL, 누락 secret 및 오류 redaction을 검증한다. [독립 CI workflow](../.github/workflows/affiliate-watchdog-test.yml).
- 독립 GitHub watchdog [draft PR #1](https://github.com/welmes-git/welmes-app/pull/1)은 미병합 상태다. 기존 CI의 `npm run verify` 단계는 통과했고 별도 `test:browser:audit` 단계가 실패했다. 이 결과를 watchdog 테스트 실패로 집계하지 않는다. PR merge, GitHub variable 활성화 및 외부 schedule은 별도 승인 전 수행하지 않는다.
- 2026-12-09 read-only staging 재확인에서 local/remote 118개 migration이 일치하고, 공개 `affiliate_public_status` RPC는 HTTP 200, worker/monitor cron은 활성, queue 미처리·open/undelivered alert·refund/fulfilment review·고위험 검토·paid/reconciliation payout batch는 0이었다. 실제 payout 원장 0, reservation net 0, 승인 정책 0, return hold NULL이다. 기존 failed rollback-only reconciliation 한 건은 실제 지급이 아니며 성공/paid batch로 해석하지 않는다. [read-only smoke](../output/affiliate-release/staging-readonly-smoke-2026-12-09.json).
- 관리자 브라우저 화면은 현재 Chrome browser access host가 unavailable이라 수행하지 않았다. 이전 staging admin password login도 HTTP 401이었다. 인증을 우회하거나 DB를 직접 조작하지 않았다.
- 24시간 recorder를 staging에 임시 설치해 일부 cron 증거를 수집했지만 사용자의 지시에 따라 중단했다. 불완전 artifact는 `passed=false`로 보존했고 임시 QA cron/table은 제거했다. 원래 worker와 monitor schedule은 유지되며, 24시간 관측 생략은 통과 증거가 아니다. [cleanup 확인](../output/affiliate-release/staging-observation-cleanup-2026-12-09.json).

## 성능 범위와 결과

전용 loopback PostgreSQL 17.6과 실제 RPC를 호출하는 로컬 HTTP adapter를 사용했다. hosted Vercel/PostgREST의 네트워크·connection pool·플랜 제한을 포함한 용량 보장은 아니다.

| 시험 | 결과 | 증거 |
|---|---|---|
| 기본 규모 100명 / 90만 클릭 / 1만 주문 / 10만 ledger | 30분 5rps + 10분 15rps, 오류/누락 0. 이후 2시간 지속 시험 진행 | [기본 장시간 결과](../output/affiliate-release/load-full-1.json); 이 실행의 스키마는 초기 112개 마이그레이션 기준 |
| 3배 데이터 300명 / 270만 클릭 / 3만 주문 / 30만 ledger | 최신 성능 수정 후 5/15rps smoke 오류 0; 로컬 150 동시 burst에서 p95: 클릭 205ms, 보고서 266ms, 상품 207ms, 잔액 257ms | [smoke](../output/affiliate-release/load-smoke-3.json), [burst](../output/affiliate-release/load-bursts-3.json), 최적화 이전 기록도 보존 |
| 월 정산 300명 | JPY 6,000,000 draft 산출 약 23.25초, 전체 rollback | [월 정산](../output/affiliate-release/load-settlement-3.json) |
| 큐 1,000건 | 실제 claim/finish RPC 및 공유 워커 4회로 약 115ms에 처리. 반복 호출 0건, 금융 원장 변경 없음 | [worker drain](../output/affiliate-release/worker-drain.json); provider 없는 paid-event synthetic fixture |
| 3배 데이터 2시간 지속 | 미완료. 이전 시작 시도는 산출물 생성 전에 종료됐으며, 최신 요청에 따라 이번 기능 검증에서는 실행하지 않음 | `load-soak-3.json` 없음 |

기본 장시간 시험을 중간에 중단해 elapsed 증거를 잃지 않았다. 최적화 후 3배 시험은 별도 DB에서 실행했다. 50/150 동시성 burst와 고정 rps 시험은 서로 다른 부하 패턴이며 동일하게 표현하지 않는다.

## 회귀와 남은 승인

이전 checkpoint에서는 최신 **118개 마이그레이션** 기준 PostgreSQL 678/678, PGlite 9/9, 제휴 브라우저 3/3, 전체 브라우저 감사 127 통과/0 실패/선택 SSR 변형 1 skip, SSR 13/13, lint/types/build 통과를 기록했다. 이번 최종 재검증은 전체 `npm test` **695 통과/0 실패/1 환경 의존 skip**, 제휴 fresh-schema 통합 9/9, 제휴 브라우저 3/3, 독립 watchdog 단위 테스트 10/10, migration preflight·lint·API/project TypeScript·production build를 통과했다. [현재 결과](../output/affiliate-release/functional-verification-2026-12-09.json).

사용자가 24시간 관측과 부하시험을 이번 범위에서 제외하도록 선택했으므로 두 항목은 `skipped_by_user`로 기록하며 통과로 집계하지 않는다. hosted capacity와 외부 watchdog 실제 schedule/alert 수신도 검증되지 않았다. 남은 한계와 함께 기능·보안·migration·staging public smoke 기준의 **CONDITIONAL GO FUNCTIONAL ONLY**를 기록한다. 이는 장기 안정성이나 용량 주장이 아니다. Production은 정책 및 별도 rollout 승인 전까지 **NO GO**다. 상태 JSON의 [현재 상태](../output/affiliate-release/release-status.json)를 확인한다.

운영 정책 초안·검토 책임·문서 입력 절차는 [승인 패킷](AFFILIATE_POLICY_APPROVALS.md)을 따른다. 법률·세무·개인정보 판단을 AI나 테스트 계정의 관리자 승인으로 대체하지 않는다. 다음 남은 작업을 구분한다.

1. 기술: 독립 외부 watchdog의 실제 실행/경보 확인과 staging 관리자 재인증. 24시간 관측 및 부하시험은 이번 범위에서 생략됐으며 용량·장기 안정성 증거로 간주하지 않는다.
2. 회사 승인: JST 월 마감, 반품/클레임 보류, 출시 국가·파트너 형태, 세무·원천징수, 개인정보 처리/보관, 광고 표시와 수취계정 검증. 기본/백업 담당자와 응답 시간.
3. 출시 실행: 최종 change set/rollback 검토 후 별도의 운영 배포·설정·pilot 활성화 승인. 실제 수동 송금 및 증빙 대사는 이번 작업에 포함하지 않았다.
