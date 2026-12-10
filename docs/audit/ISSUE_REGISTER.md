# WELMES 통합 이슈 등록부

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


기준일: 최초2026-10-19 / 후속2026-10-26 (Asia/Tokyo). **61개 추적 ID**를 기술 11·보안 14·상품 11·사업 8·무역 7·UX 6·SEO 4로 취합했다. 일부는 같은 작업을 다른 관점에서 기록하므로 61개의 독립 결함이라는 뜻이 아니다. P0는 이번 범위에서 재현하지 못했다. 운영 배포·운영 DB 변경·실결제·메일 발송을 완료한 이슈는 없다.

원문 9종: [기술](TECHNICAL_AUDIT.md), [보안](SECURITY_AUDIT.md), [상품](PRODUCT_DATA_AUDIT.md), [사업](BUSINESS_AUDIT.md), [B2B 여정](B2B_WORKFLOW_AUDIT.md), [UX](UX_UI_AUDIT.md), [무역](INTERNATIONAL_TRADE_REVIEW.md), [로드맵](IMPLEMENTATION_ROADMAP.md), [준비도](PRODUCTION_READINESS.md). B2B/로드맵/준비도는 기존 ID를 참조하며 새로운 독립 ID를 만들지 않았다. SEO-001~004는 통합 담당의 추가 관찰을 포함한다.


**후속 갱신:** 초기 발견 설명과 과거 재현 증거는 보존하되 아래 Status/후속 구현을 현재 판정으로 사용한다. 정식 RFQ·무역서류·원자부분입고·환불/분쟁/대사·재주문·국가식별·locale분할/FAQ/404는 추가 구현했다. 운영 적용은 전부 미완료다. 원문의 행별 연결은 [요구사항 추적표](REQUIREMENT_COVERAGE.md)에 있으며, 모든 항목을 구현완료로 자동 집계하지 않는다.

## 상태와 증거 해석

- **COMPLETED_LOCAL_UNDEPLOYED**: 로컬 수정·명시한 회귀만 완료. 배포와 운영 안전성은 미확인.
- **PROPOSAL_TESTED_NOT_APPLIED**: 제안 SQL을 격리 PGlite에서 검증. 연결 DB에 미적용.
- **CONFIRMED_SOURCE / SOURCE_ONLY**: 현재 파일을 관찰. 실제 운영 schema/실행 및 악용 여부는 UNKNOWN.
- **CONFIRMED_SNAPSHOT / REVIEW_SNAPSHOT**: 10/12 공개 저장본의 관찰·대조 후보. 원본 가격/원가/실물재고·식별자 진위 평가 아님.
- **VERIFICATION_BLOCKED / MEASUREMENT_GAP**: 환경·관측 증거가 없음. 실제 장애 또는 취약점이 발생했다는 뜻이 아님.
- **DECISION_REQUIRED**: 계약·세무·법률·운영 정책을 사업자가 결정해야 함. 임의 코드로 완료 처리하지 않음.
- **LOCAL_FILES_ONLY_CI_UNRUN**: 파일 작성만 완료. TECH-010의 GitHub CI 실행·Node24 runner 검증은 미실행.

Severity는 사업·기술 우선순위 P1/P2이며 CVSS가 아니다. Complexity는 상대 난이도이고 인력·계약자료가 없어 납기를 약속하지 않는다. 전체 최신 검증은 [verify-final.log](evidence/verify-final.log), 개별 근거는 각 항목의 Evidence에 기록한다. Webhook SEC-012 경계와 SEC-013 동시 중복 보수 차단은 로컬 회귀를 추가했다. SEC-013은 후속 신규 migration/API에서 원자 처리·순서·중단 복구를 로컬 구현·검증했다. 실제 Sandbox와 운영 적용은 BLOCKED다.

## 중복·의존성 지도

| 공통 작업 | 관련 ID | 통합 처리 방식 |
|---|---|---|
| 법률문서·동의 | BIZ-003 ↔ UX-002; SEO-004 의존 | 같은 정책 결함의 사업/UX 관점. 승인본·언어·동의 version을 한 작업으로 처리 |
| 운임확정·금액 안내 | TRADE-002 ↔ UX-006; BIZ-001 의존 | 같은 source 불일치. 한 정책/주문 gate/안내 변경으로 검증 |
| 주문 인쇄 수정 | TRADE-001 ↔ UX-004 | 같은 파일·공통 browser 증거지만 사실성/모바일 두 완료조건은 별도 |
| 초기 bundle·느린 mobile | TECH-007 ↔ SEO-002 | 같은 성능 작업. 개발 inspector 제거 완료와 locale split 미완을 구분 |
| 가용성·공급·입고 | BIZ-002 ↔ DATA-013/014/015 | 상위 업무와 세부 원인. bool 가용성/다중 offer/원자입고를 독립 acceptance로 처리 |
| 정지·관리자 역할 | BIZ-005 ↔ SEC-009 | 일부 overlap. 조직권한과 자격정지/토큰회수는 각각 검증 |
| 운영환경/권한/관측 | TECH-008 ↔ SEC-008; TECH-009 ↔ SEO-003 | 환경 gate·보안 HTTP·성능 field 범위가 달라 하나의 PASS로 대체하지 않음 |
| 상품 무역자료 | DATA-016 ↔ TRADE-004/005; BIZ-008 의존 | master 사실·국가별 적격성·문서·MOQ는 공통자료를 쓰되 각 승인 분리 |
| 견적→주문→문서 | BIZ-001 ↔ TRADE-005/002/003 | 계약/견적 revision 확정 후 서류/금액 snapshot 연결 |
| 환불·결제·재고 | SEC-006 ↔ SEC-007; DATA-013 의존 | 출시 차단 두 결함. 상태전이·원장·가용성 대사 합동 검증 |

PASS 검사 ID DATA-001/002/005/008/009/010은 현재 결함이 없어 등록하지 않았다. 구조화 세부카테고리 전수 결측은 선택 필드 관찰로 상품 원문에 남기되 새로운 결함 ID를 만들지 않았다. SEO-005의 공개 Offer/도매가격 비노출은 **보존할 보호사항**이므로 이슈에서 제외했다. 별도 /cart·/verify-email 페이지 부재나 OAuth 미도입도 기능이 다른 위치에 존재하거나 필수성이 확정되지 않아 억지 이슈로 추가하지 않았다.

## 기술·개발·운영

### TECH-001

- **ID:** TECH-001 · **Severity:** P1 · **Category:** Schema/복구
- **Affected Page/API:** cart·reviews·신규 DB · **RelatedFiles:** `src/lib/db.ts`, `supabase_schema.sql`, `supabase/migrations`
- **Description:** 조회·저장하는 cart_items/reviews의 CREATE TABLE을 저장소 baseline/migrations에서 확인하지 못함. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [선언 inventory](evidence/architecture-inventory.json)
- **BusinessImpact:** 새 환경 설치·재해 복구와 권한 재현을 보장하지 못함. **RootCause:** 수동 DB 변경과 migration 계보가 연결되지 않은 가능성; 운영 실재 상태 UNKNOWN.
- **ProposedFix:** 비식별 schema dump와 저장소를 대조하여 누락 DDL·권한을 검토하고 clone restore 수행. **Complexity:** 중 · **Dependencies:** 최소권한 schema 자료·격리 DB·SEC-008
- **Verification:** clone 초기설치/복원 후 cart/reviews CRUD와 역할별 거부 응답 확인. **Status:** PARTIAL_LOCAL_VERIFIED_UNDEPLOYED

- **후속 구현·현재 근거:** 기존 누락 cart_items/reviews의 명시 DDL/foundation+20261111을 추가. baseline→foundation→모든65migration 설치·거래·전체dump/restore 회귀 통과. 실제 Supabase 플랫폼/운영clone 복원은 별도. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### TECH-002

- **ID:** TECH-002 · **Severity:** P2 · **Category:** Test/회귀 신뢰성
- **Affected Page/API:** 인증·상품명 도구 테스트 · **RelatedFiles:** `tests/auth-flow.test.mjs`, `tests/product-name-i18n-translate.test.mjs`, `tests/product-name-providers.test.mjs`
- **Description:** 초기 502개 중 3개가 삭제 CLI import·언어/지원 provider 고정 기대 불일치로 실패. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [수리 회귀](evidence/targeted-baseline-repairs.log) · [최종 검증](evidence/verify-final.log)
- **BusinessImpact:** 실제 회귀와 오래된 fixture 실패를 구분하기 어려움. **RootCause:** 수동 번역 workflow 전환 후 테스트 계약 미갱신.
- **ProposedFix:** 현행 순수 helper·경계검증에 이관하고 provider identity·언어 검증 유지. **Complexity:** 낮음 · **Dependencies:** 현재 지원 provider/언어 계약
- **Verification:** 수리 대상 31개 PASS; 최종 전체 테스트 로그 대조. **Status:** COMPLETED_LOCAL_UNDEPLOYED

### TECH-003

- **ID:** TECH-003 · **Severity:** P2 · **Category:** 개발 품질/정적 검사
- **Affected Page/API:** 전체 소스·api/*.ts · **RelatedFiles:** `eslint.config.js`, `package.json`, `api/*.ts`
- **Description:** 생성 산출물 lint와 unused 코드가 검사 실패를 만들고 일부 API가 타입검사에서 빠짐. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [lint](evidence/lint-final.log) · [API 타입](evidence/typecheck-all-api.log)
- **BusinessImpact:** 실제 오류의 탐지와 배포 전 검증 신뢰성 저하. **RootCause:** 검사 대상·제외 경계와 API 목록이 수동으로 고정됨.
- **ProposedFix:** 생성물만 제외하고 unused 제거; api/*.ts 전체 타입검사. **Complexity:** 낮음 · **Dependencies:** 현행 build 산출물 경계
- **Verification:** lint/API 타입검사와 전체 verify 재실행. **Status:** COMPLETED_LOCAL_UNDEPLOYED

### TECH-004

- **ID:** TECH-004 · **Severity:** P1/P2 · **Category:** 의존성 보안
- **Affected Page/API:** 배포 runtime·개발 build 도구 · **RelatedFiles:** `package.json`, `package-lock.json`
- **Description:** 초기 advisory 24건/운영 3건. 호환 패치 후 로컬 운영 의존성 0건, dev 7건 잔존. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [전](evidence/dependency-audit.json) · [후](evidence/dependency-after.json) · [운영 후](evidence/dependency-production-after.json)
- **BusinessImpact:** 취약 버전 배포 또는 개발 도구 체인 위험. **RootCause:** 패치 버전 지연; dev 해결 일부는 Tailwind major 변경 영향.
- **ProposedFix:** 호환 패치를 배포 검토하고 dev advisory 영향·최소패치/별도 major migration 평가. **Complexity:** 중~높음 · **Dependencies:** Tailwind/CSS·print 회귀; 배포 승인
- **Verification:** npm audit와 lockfile 재현; build·unit·browser 회귀. 실제 배포 버전은 미확인. **Status:** COMPLETED_LOCAL_UNDEPLOYED

- **2026-10-25 후속:** 2026-10-25 최신 advisory4건(high1/moderate3)을 재확인해 Zod4.6.7·parser7.1.6 override로 전체/production0건. Tailwind3유지·frozen CSS byte/hash 동일·후속회귀. 과거7건을현재수치로재사용하지않음. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

### TECH-005

- **ID:** TECH-005 · **Severity:** P2 · **Category:** CLI 입력검증
- **Affected Page/API:** 수동 상품명 export · **RelatedFiles:** `scripts/manual-name-i18n.mjs`, `scripts/lib/manual-name-options.mjs`, `tests/product-name-i18n-translate.test.mjs`
- **Description:** size=0·음수·비정수 입력이 종료하지 않는 loop를 만들 수 있음. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [경계 회귀](evidence/targeted-baseline-repairs.log)
- **BusinessImpact:** 작업 중단·반복처리와 잘못된 TSV 전달 위험. **RootCause:** 배치 크기를 인증/읽기 전 검증하지 않음.
- **ProposedFix:** 1..1000 정수 검증과 TSV 탭·개행 정규화. **Complexity:** 낮음 · **Dependencies:** 기존 수동 export 계약
- **Verification:** 잘못된 size는 인증·catalogue 읽기 전에 실패; identity·3열 TSV 보존 PASS. **Status:** COMPLETED_LOCAL_UNDEPLOYED

### TECH-006

- **ID:** TECH-006 · **Severity:** P2 · **Category:** 오류정보 노출
- **Affected Page/API:** /api/ssr·로컬 SSR adapter · **RelatedFiles:** `api/ssr.ts`, `server/runtime.mjs`, `tests/ssr-api-routing.test.mjs`
- **Description:** SSR 예외의 stack/내부 경로가 공개 HTTP 본문에 노출됨. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [adapter 회귀](evidence/ssr-error-regression.log)
- **BusinessImpact:** 내부 구조 노출과 장애 시 사용자 경험 저하. **RootCause:** 진단과 공개 오류응답을 분리하지 않음.
- **ProposedFix:** 서버 진단 log 유지, 공개 generic 500/no-store로 변경. **Complexity:** 낮음 · **Dependencies:** 두 SSR adapter 동등 계약
- **Verification:** 두 adapter 예외 주입 시 stack/path 비노출·500/no-store; 3 tests PASS. **Status:** COMPLETED_LOCAL_UNDEPLOYED

### TECH-007

- **ID:** TECH-007 · **Severity:** P2 · **Category:** Bundle/성능
- **Affected Page/API:** 공개 초기 진입·모든 locale · **RelatedFiles:** `src/i18n.ts`, `vite.config.ts`, `src/entry-client.tsx`
- **Description:** 초기 React/locale 의존성이 크고 locale 자원이 eager load됨. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [최종 bundle/lab](evidence/performance-after.json)
- **BusinessImpact:** 느린 기기·망의 탐색 시작 지연. **RootCause:** 언어 자원을 초기 dependency chain에 포함. 개발 inspector 생산 주입은 이번에 제거.
- **ProposedFix:** 언어별 code split·필요 locale preload·entry 분석; SEO-002와 공동 처리. **Complexity:** 중 · **Dependencies:** SSR hydration/locale fallback·SEO-002
- **Verification:** 같은 기기/망 조건의 반복 lab·전송량과 field p75 별도 비교. **Status:** COMPLETED_LOCAL_UNDEPLOYED; FIELD_LCP_OPEN

- **후속 구현·현재 근거:** client 필요한locale만 동적로딩, SSR 요청별 인스턴스 격리, chunk실패 영어fallback·13언어/동시렌더 검증. HTML초기JS 약28% 감소. 느린LCP·field목표 잔여. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

- **2026-10-25 후속:** 기존locale분할에 공개6경로client lazy/server eager Provider를추가. 동일조건초기JS1,315,138→1,044,671B(-20.57%),gzip추정17.57%감소. SSR본문·hydration·chunk실패복구검증. slowhomeLCP목표미완. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

### TECH-008

- **ID:** TECH-008 · **Severity:** P1 · **Category:** Release/환경 검증
- **Affected Page/API:** staging·DB·Storage·PayPal Sandbox · **RelatedFiles:** `vercel.json`, `supabase/migrations`, `api/paypal.ts`, `server/preview.mjs`
- **Description:** 공식 staging·운영 grants·restore·외부 결제 전체 성공 증거 없음. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [출시 gate](PRODUCTION_READINESS.md) · [A–O](B2B_WORKFLOW_AUDIT.md)
- **BusinessImpact:** 로컬 통과와 운영 안전성 사이에 큰 검증 공백. **RootCause:** 격리 test 환경·운영 적용 계보·외부 test 연결 미확보.
- **ProposedFix:** 비식별 clone과 provider test 환경에서 승인부터 장애복구까지 검증. **Complexity:** 높음 · **Dependencies:** 환경 접근·SEC-006/007·SEC-008·사업 조건
- **Verification:** schema restore, 역할별 HTTP/Storage, Sandbox 결제/환불/재전송·메일 대사. **Status:** PARTIAL_LOCAL_VERIFIED; EXTERNAL_ENVIRONMENT_BLOCKED

- **후속 구현·현재 근거:** 격리 전체설치/거래/dump복원·브라우저SQL연결을 추가했다. 공식staging·실제Auth/Storage·Sandbox·운영grant/restore는 미확인. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

- **2026-10-25 후속:** 전체68migration+정지/health/생성복구를격리SQL검증. 설정은LIVE/호스팅DB격리미확인/테스트수신자미확인이라외부쓰기시험안함. 실제clone/Auth/Storage/Sandbox검증남음. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

### TECH-009

- **ID:** TECH-009 · **Severity:** P2 · **Category:** 관측/운영 복구
- **Affected Page/API:** admin·workers·FX·fulfilment · **RelatedFiles:** `server/traffic-attribution.mjs`, `server/search-console-sync.mjs`, `supabase/functions`, `src/components/admin`
- **Description:** 실패율·메일 backlog·FX stale·출하 SLO 및 알림 책임자 증거 미확인. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [관측/복구 gate](PRODUCTION_READINESS.md)
- **BusinessImpact:** 일시 장애·결제누락·업무 적체를 늦게 발견할 수 있음. **RootCause:** 도메인별 console/event/outbox가 운영 runbook과 연결되지 않음.
- **ProposedFix:** 기존 로그 기반 임계치·담당자·대사·복구 절차와 queue health 마련. **Complexity:** 중 · **Dependencies:** 업무 SLA·BIZ-007·DATA-012
- **Verification:** 합성 실패/적체/만료 사건에서 탐지→담당→복구 기록과 restore 훈련. **Status:** PARTIAL_LOCAL_VERIFIED_UNDEPLOYED; OPERATIONS_OWNERSHIP_BLOCKED

- **2026-10-25 후속:** admin_operations_health 읽기전용집계와/admin/operations·누락UNAVAILABLE·시각null/future·PII/가격비노출·권한·조회오류복구. 실제worker/제공자가동·담당자/SLA·자동경보인수는미완. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

### TECH-010

- **ID:** TECH-010 · **Severity:** P2 · **Category:** 문서/CI 재현성
- **Affected Page/API:** 개발환경·GitHub 검증 workflow · **RelatedFiles:** `README.md`, `.env.example`, `.github/workflows/verify.yml`, `package.json`
- **Description:** 기존 Vite template README와 CI 정의 공백을 로컬 파일로 보완함. **Evidence:** [기술 원문](TECHNICAL_AUDIT.md) · [최종 로컬 검증](evidence/verify-final.log)
- **BusinessImpact:** 새 담당자 설치·검증·안전한 환경 분리가 어려움. **RootCause:** 프로젝트 운영계약·자동 검증이 문서화되지 않음.
- **ProposedFix:** 프로젝트 README·환경 예시·가짜 credential 기반 검증 CI 작성. **Complexity:** 낮음 · **Dependencies:** GitHub runner·Node24 환경·repository secrets 없는 mock 경로
- **Verification:** 로컬 verify PASS 범위와 원격 runner 결과 별도 확인. 원격 CI 실행 증거 없음. **Status:** LOCAL_FILES_ONLY_CI_UNRUN

### TECH-011

- **ID:** TECH-011 · **Severity:** P1(발생 조건 한정) · **Category:** 카탈로그 신뢰성/운영 fallback
- **Affected Page/API:** 상품 목록·facets·ID 조회의 legacy fallback · **RelatedFiles:** `src/lib/db.ts`, `src/data/products.ts`, `tests/legacy-catalog-isolation.test.mjs`
- **Description:** catalog RPC 부재와 legacy 조회 빈 결과가 겹치면 production에서도 임의 demo 가격/재고/리뷰를 상품으로 반환할 수 있었다. **Evidence:** 실제 legacyCatalogFor 함수 실행 [회귀 로그](evidence/legacy-catalog-isolation.txt), 소스의 무조건 initialProducts 대입. 현재 운영 발생 여부는 미재현.
- **BusinessImpact:** 실제 취급·가격·재고·거래 실적이 아닌 demo를 고객에게 안내할 가능성. **RootCause:** local dev 주석만 있고 runtime 환경 조건은 없었음.
- **ProposedFix:** import.meta.env.DEV가 true일 때만 demo 허용, 실제 row는 항상 우선. **Complexity:** 낮음 · **Dependencies:** 기존 pre-migration 호환 fallback 유지
- **Verification:** 실제 함수에서 production 빈 목록/undefined 환경은 0건, 개발 demo 유지·real row 보존 회귀 2건. 최종 build/SSR/browser 회귀. **Status:** COMPLETED_LOCAL_UNDEPLOYED


## 보안·결제

### SEC-001

- **ID:** SEC-001 · **Severity:** P1 · **Category:** Webhook 전송 무결성
- **Affected Page/API:** POST /api/paypal-webhook · **RelatedFiles:** `api/paypal-webhook.ts`, `server/webhook.mjs`, `tests/paypal-webhook-transport.test.mjs`
- **Description:** bodyParser:false인 Node 요청에서 req.body만 읽어 raw stream 정상 이벤트를 EMPTY_BODY로 거절. **Evidence:** [보안 원문](SECURITY_AUDIT.md) · [실행](evidence/security-tests.log)
- **BusinessImpact:** 환불·분쟁 이벤트가 주문에 반영되지 않을 수 있음. **RootCause:** Node IncomingMessage stream과 미리 parse된 body 혼동.
- **ProposedFix:** raw Buffer/stream을 UTF-8 보존하여 읽고 adapter 연결. **Complexity:** 중 · **Dependencies:** 기존 webhook schema·서명 검증
- **Verification:** 실제 Node Readable 분할 UTF-8·공백 보존; 잘못된 서명 무쓰기·method405 PASS; provider stub. **Status:** COMPLETED_LOCAL_UNDEPLOYED

### SEC-002

- **ID:** SEC-002 · **Severity:** P1 · **Category:** Webhook 재시도/멱등성
- **Affected Page/API:** POST /api/paypal-webhook · **RelatedFiles:** `api/paypal-webhook.ts`, `supabase/migrations/20261004_paypal_webhooks.sql`
- **Description:** event claim 후 처리 실패한 이벤트를 재전송에서 duplicate로 영구 생략. **Evidence:** [보안 원문](SECURITY_AUDIT.md) · [실행](evidence/security-tests.log)
- **BusinessImpact:** 일시 DB 장애가 환불·분쟁 영구 누락으로 바뀜. **RootCause:** 수신 중복 키와 처리 완료 상태를 동일시.
- **ProposedFix:** 완료 outcome만 duplicate 종료, null outcome은 멱등 order RPC 재실행. **Complexity:** 중 · **Dependencies:** 기존 order RPC 멱등성·outcome 원장
- **Verification:** 첫500→둘째 처리200→셋째 duplicate; outcome 저장 실패 재전송 PASS. **Status:** COMPLETED_LOCAL_UNDEPLOYED

환불/ignore 재시도 교정에 한정한 완료다. 미완료 dispute는 503으로 중단하며 SEC-013 원자 복구·운영 대사가 필요하다. exactly-once나 분쟁 순서 안전을 완료했다는 뜻이 아니다.

### SEC-003

- **ID:** SEC-003 · **Severity:** P2 · **Category:** 결제 주문연결 검증
- **Affected Page/API:** PayPal capture 검증 · **RelatedFiles:** `server/payments.mjs`, `tests/checkout-payment-integrity.test.mjs`
- **Description:** custom_id가 누락되면 주문 연결 대조를 생략. **Evidence:** [보안 원문](SECURITY_AUDIT.md) · [실행](evidence/security-tests.log)
- **BusinessImpact:** 금액·통화가 같아도 provider 주문과 내부 주문 연결을 증명하지 못함. **RootCause:** 조건부 비교로 누락값을 허용.
- **ProposedFix:** 누락·null·빈 custom_id를 거절하고 내부 주문 ID와 필수 비교. **Complexity:** 낮음 · **Dependencies:** PayPal 주문 생성 custom_id 계약
- **Verification:** 누락/null/빈값/타주문·정상값 unit 회귀 PASS; 실제 provider 왕복 미검증. **Status:** COMPLETED_LOCAL_UNDEPLOYED

### SEC-004

- **ID:** SEC-004 · **Severity:** P1 · **Category:** 원가 기밀
- **Affected Page/API:** place_order·buyer order_items · **RelatedFiles:** `supabase/migrations/20261020_smily_order_snapshot.sql`, `proposals/security-hardening.sql`, `tests/security-hardening-proposal.test.mjs`
- **Description:** 주문 set_option snapshot에 공급원가 sourcePrice가 포함됨. **Evidence:** [보안 원문](SECURITY_AUDIT.md) · [실행](evidence/security-tests.log) · [미적용 SQL](proposals/security-hardening.sql)
- **BusinessImpact:** 바이어가 내부 매입가를 읽어 협상·공급관계에 영향. **RootCause:** 판매 옵션과 내부 원가를 주문 snapshot에서 분리하지 않음.
- **ProposedFix:** 신규/수정 snapshot sourcePrice 제거 trigger와 기존행 backfill 제안. **Complexity:** 중 · **Dependencies:** clone 현재 triggers·backfill 범위·내부 회계 보존 검토
- **Verification:** 실제 place_order·기존행에 제안 적용 시 제거, 판매가/수량/charge/재고 유지 PASS. **Status:** COMPLETED_LOCAL_UNDEPLOYED

- **후속 구현·현재 근거:** 20261105에 주문 snapshot sourcePrice제거를 승격. 실제 전체SQL 주문/RLS에서 원가제거·판매가/수량보존 검증. 기존backfill 영향과 운영권한 대조 필요. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### SEC-005

- **ID:** SEC-005 · **Severity:** P1 · **Category:** 분쟁 출고 통제
- **Affected Page/API:** admin_update_order·shipping queue · **RelatedFiles:** `supabase/migrations/20261011_admin_console.sql`, `proposals/security-hardening.sql`, `src/components/admin/OrderReview.tsx`
- **Description:** open/lost 분쟁의 paid 주문도 shipped 전환 가능. **Evidence:** [보안 원문](SECURITY_AUDIT.md) · [실행](evidence/security-tests.log) · [미적용 SQL](proposals/security-hardening.sql)
- **BusinessImpact:** 차지백·구매자 승소 상태에서 물품까지 출고할 위험. **RootCause:** 관리자 출고 gate가 payment_status만 검사.
- **ProposedFix:** 분쟁 transition guard 제안·화면 hold/대기열 제외·운영 절차 연결. **Complexity:** 중 · **Dependencies:** 현재 분쟁행 검토·출고정책·clone 적용
- **Verification:** 실제 RPC/직접 UPDATE open/lost 차단, won/resolved/null 정상 출고 PASS. **Status:** COMPLETED_LOCAL_UNDEPLOYED

- **후속 구현·현재 근거:** 20261105 DB trigger/RPC로 review/open/lost 출고를 차단, 관리자UI에도 보류 표시/대사. 운영 해제절차·Sandbox·실적용 필요. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### SEC-006

- **ID:** SEC-006 · **Severity:** P1 · **Category:** 환불/재고 원장
- **Affected Page/API:** refund_order·PayPal refund webhook · **RelatedFiles:** `supabase/migrations/20261004_paypal_webhooks.sql`, `api/paypal-webhook.ts`, `server/webhook.mjs`
- **Description:** 1 JPY 부분환불도 100 JPY 전액환불·주문취소·전량 재고복원으로 처리. **Evidence:** [보안 원문](SECURITY_AUDIT.md) · [SQL 재현](evidence/payment-integrity-edge-cases.json)
- **BusinessImpact:** 금액·주문·재고 불일치와 중복 판매·후속 환불 누락. **RootCause:** refund_order가 p_amount를 사용하지 않고 누적 refund ID/통화 원장이 없음.
- **ProposedFix:** provider refund transaction 원장·누적액/통화 검증·부분수량/출고 정책 설계. **Complexity:** 높음 · **Dependencies:** 사업자 부분환불/재고복원 규칙·Sandbox·SEC-007
- **Verification:** 실제 SQL에서 부분/전액/중복/역순/다중 refund·출고후 환불과 Sandbox 대사. **Status:** COMPLETED_LOCAL_UNDEPLOYED; commercial partial-fulfilment DECISION_REQUIRED

- **후속 구현·현재 근거:** provider refundID·capture·금액·통화·완료상태 원장, 부분환불 hold/재고유지, 누계전액만 미출고 예약반환. 중복/초과/통화충돌/rollback 및 전체DB복원 replay 검증. 실제 Sandbox·반품수량 정책 별도. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### SEC-007

- **ID:** SEC-007 · **Severity:** P1 · **Category:** Capture/주문 원자 상태전이
- **Affected Page/API:** POST /api/paypal?action=capture·mark_order_paid · **RelatedFiles:** `api/paypal.ts`, `supabase/migrations/20260926_secure_checkout.sql`, `server/webhook.mjs`
- **Description:** capture 응답 불명도 fail/cancel 처리, 취소행은 재고 재예약 없이 paid 전환 가능. **Evidence:** [보안 원문](SECURITY_AUDIT.md) · [SQL 재현](evidence/payment-integrity-edge-cases.json)
- **BusinessImpact:** 실청구를 실패로 기록하거나 복원 재고를 이중 판매할 위험. **RootCause:** unknown과 확정 decline 미분리; paid/cancel/refund DB 전이 guard 부재.
- **ProposedFix:** unknown 예약 보존·provider GET 재조회·동일 request ID 복구·행잠금 전이·대사큐. **Complexity:** 높음 · **Dependencies:** 결제/취소/재조달/환불 정책·SEC-006·Sandbox
- **Verification:** 응답유실/timeout/동시취소/중복·역순 webhook/재시작과 재고·provider 금액대사. **Status:** COMPLETED_LOCAL_UNDEPLOYED; PROVIDER_VALIDATION_BLOCKED

- **후속 구현·현재 근거:** provider 바인딩/원자capture guard, unknown예약유지·GET복구, 취소paid차단, 관리자 제공자조회+증빙대사. HTTP202/불완전금액확인은 UI완료금지·cart보존/재확인. 실제 Sandbox 미실행. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

- **2026-10-25 후속:** capture복구에더해생성응답유실전요청키보존·본인조회·동일provider참조재개·요청hash충돌·최초6h후재생성차단·미결예약보존·binding후생성flag해제. 완료GET검증재capture금지·새cart보존. 실제제공자미검증. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

### SEC-008

- **ID:** SEC-008 · **Severity:** P1 · **Category:** RLS/IDOR 검증 공백
- **Affected Page/API:** 회원·가격·주문·Storage·결제 API · **RelatedFiles:** `tests/security-access-matrix.test.mjs`, `supabase/migrations`, `src/lib/db.ts`, `api/paypal.ts`
- **Description:** 운영 role/grants·2바이어 HTTP·실제 Storage/기존세션 검증 증거 없음. **Evidence:** [보안 원문](SECURITY_AUDIT.md) · [실행](evidence/security-tests.log)
- **BusinessImpact:** 다른 계정 자료·승인가격·첨부 보호를 운영에서 보장하지 못함. **RootCause:** checked-in SQL 및 의도한 fixture grants와 실제 운영 상태의 비교 부재.
- **ProposedFix:** 익명/pending/approved A·B/rejected·suspended/admin의 REST/API/Storage 거부행렬 실행. **Complexity:** 중~높음 · **Dependencies:** test clone·최소권한 test계정·TECH-008·SEC-009
- **Verification:** 로컬 SQL 역할행렬 PASS; 실제 HTTP 권한거부·타인 signed URL·변조/만료JWT·가격회수 추가. **Status:** PARTIAL_LOCAL_VERIFIED; REAL_AUTH_STORAGE_VALIDATION_BLOCKED

- **2026-10-25 후속:** 같은SQL request identity로정지직후신규가격/견적/주문차단을검증. 실제발급JWT/Storage/Edge세션회수·운영권한대조는여전히미완. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

### SEC-009

- **ID:** SEC-009 · **Severity:** P2 · **Category:** 계정 정지/권한 회수
- **Affected Page/API:** auth session·admin·approved price · **RelatedFiles:** `src/store/useStore.ts`, `src/lib/db.ts`, `supabase/migrations/20260913_disable_leaked_demo_accounts.sql`
- **Description:** 전용 suspended 상태·사유·복구 및 기존 토큰/관리자 권한 회수 흐름 미확정. **Evidence:** [보안 원문](SECURITY_AUDIT.md)
- **BusinessImpact:** 승인/관리자 자격 종료 후 접근·민감정보 cache 처리 위험. **RootCause:** 일반 회원 상태와 is_admin이 별개이며 일회성 demo 계정 처리만 존재.
- **ProposedFix:** 정지·재심사 정책/이력·토큰/권한회수와 가격/cart cache 정리 설계. **Complexity:** 중 · **Dependencies:** 정지 중 주문·대금·지원 접근 정책·BIZ-005
- **Verification:** 기존 JWT/열린탭·캐시가격·관리자 세션·복구를 test HTTP로 확인. **Status:** OPEN_SOURCE_ONLY_AND_DECISION_REQUIRED

### SEC-010

- **ID:** SEC-010 · **Severity:** P2 · **Category:** Legacy RPC 인가
- **Affected Page/API:** increment_room_unread·legacy support · **RelatedFiles:** `supabase/migrations/20260707_notifications_and_chat_unread.sql`
- **Description:** SECURITY DEFINER unread RPC가 room 소유자 검사 없이 anon UPDATE를 허용. **Evidence:** [보안 원문](SECURITY_AUDIT.md)
- **BusinessImpact:** 방 식별자를 아는 호출자의 unread 조작·legacy 안내 위조 위험. **RootCause:** 인증/소유자와 sender_role 진위 검사가 느슨한 legacy 권한 유지.
- **ProposedFix:** 실사용·운영 grants 확인 후 anon revoke·소유자/서버 발신 검증 또는 legacy 제거. **Complexity:** 중 · **Dependencies:** legacy 사용계보·운영 schema 확인
- **Verification:** anon/다른회원/admin의 RPC·메시지 INSERT 거부를 clone에서 시험. **Status:** COMPLETED_LOCAL_UNDEPLOYED

- **후속 구현·현재 근거:** 20261106에서 익명 unread권한 회수, 본인방/실제관리자 확인 및 sender위장차단; 실제SQL 역할 회귀. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### SEC-011

- **ID:** SEC-011 · **Severity:** P2 · **Category:** 알림 발신 권한
- **Affected Page/API:** notifications INSERT/UPDATE · **RelatedFiles:** `supabase/migrations/20260707_notifications_and_chat_unread.sql`
- **Description:** 로그인 회원이 다른 member_id에 승인·출하 등 알림을 만들 수 있는 policy. **Evidence:** [보안 원문](SECURITY_AUDIT.md)
- **BusinessImpact:** 가짜 안내로 구매자 신뢰 저하; 실제 승인·결제 변경 권한은 아님. **RootCause:** INSERT가 auth.uid()!=null만 검사.
- **ProposedFix:** 서버/관리자 발신만 허용하고 바이어 UPDATE를 read 필드로 제한. **Complexity:** 중 · **Dependencies:** 알림 발신주체·호환 UI·운영 grants
- **Verification:** A→B 알림 생성 거부, 본인 read 변경과 정상 서버 알림 허용. **Status:** COMPLETED_LOCAL_UNDEPLOYED

- **후속 구현·현재 근거:** 20261106 알림 생성은관리자, 수신자 UPDATE는read열만 허용. 위조발신·타인대상·content변조거절과 관리자/수신자 정상작업 SQL검증. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### SEC-012

- **ID:** SEC-012 · **Severity:** P2 · **Category:** Webhook 본문 한도/가용성
- **Affected Page/API:** POST /api/paypal-webhook·Node/Web adapter · **RelatedFiles:** `server/webhook.mjs`, `api/paypal-webhook.ts`, `tests/paypal-webhook-transport.test.mjs`
- **Description:** raw stream 수신 추가 시 무제한 본문 소비에 대한 상한 필요. **Evidence:** [보안 원문](SECURITY_AUDIT.md) · [보안 실행](evidence/security-tests.log)
- **BusinessImpact:** 큰 선언/분할본문이 함수 메모리·읽기 시간을 소모할 수 있음. **RootCause:** declared content-length와 실제 누적 byte 한도가 없었음.
- **ProposedFix:** 1MiB 한도·Node/Web 조기중단·generic413/400·method405를 본문읽기 전에 적용. **Complexity:** 중 · **Dependencies:** 정상 provider payload 범위 확인(미확인)·기존 signature byte 보존
- **Verification:** agent 보고: 경계/UTF8/declared무읽기/chunked/Webcancel, 관련19tests·typecheck·localhost413 PASS. **Status:** COMPLETED_LOCAL_UNDEPLOYED; root 최종 검증/문서 갱신 대상

### SEC-013

- **ID:** SEC-013 · **Severity:** P1 · **Category:** 결제 분쟁 이벤트 원자성/복구
- **Affected Page/API:** /api/paypal-webhook, flag_order_dispute · **RelatedFiles:** `api/paypal-webhook.ts`, `supabase/migrations/20261004_paypal_webhooks.sql`, `tests/paypal-webhook-transport.test.mjs`
- **Description:** claim·상태변경·outcome 저장의 트랜잭션이 분리되고 provider event 순서가 검증되지 않는다. 미완료 duplicate의 자동 상태 재적용이 최신 won을 open으로 되돌릴 수 있다. **Evidence:** [보안 상세/동시 barrier 재현](SECURITY_AUDIT.md), [보안 회귀](evidence/security-tests.txt).
- **BusinessImpact:** 잘못된 분쟁/배송 보류 상태·실패 이벤트 복구 누락. **RootCause:** atomic inbox processing/lease·event 순서 모델 부재.
- **ProposedFix:** 현재 미완료 dispute duplicate는 503/no-state-write로 보수 차단. 정식 원자 event+order+outcome과 provider 시각/중복/복구·대사 모델 필요. **Complexity:** 높음 · **Dependencies:** DB/API 동시 설계·provider test·운영 대사 담당자
- **Verification:** 첫 open→동시 duplicate503→새won→과거 duplicate503·won 유지 회귀, 정상 최초처리·완료duplicate200 유지. 후속 clone/Sandbox 순서·중단 복구 필요. **Status:** COMPLETED_LOCAL_UNDEPLOYED; SANDBOX_REDELIVERY_BLOCKED


- **후속 구현·현재 근거:** apply_paypal_webhook_event에서 receipt·환불/분쟁/주문·outcome을 한 트랜잭션 처리. disputeID/time/종결역전·다중분쟁, 중간예외 전체rollback·기존미완료event복구·복원replay 검증. 실제 provider 분산동시성 미검증. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### SEC-014

- **ID:** SEC-014 · **Severity:** P1 · **Category:** 신규 검토 RPC의 null 작업 분기
- **Affected Page/API:** product_review_api · **RelatedFiles:** `20261118_product_review.sql`, `tests/product-review-records.test.mjs`
- **Description/Evidence:** 운영 미적용 신규 코드에서 action누락/null이면 관리자 작업 검사와 save 이외 검사 모두 SQL NULL로 건너뛰어 승인 바이어가 VERIFIED 기록을 저장할 수 있었다. 독립 합성 PostgreSQL로 재현했다. 실제 운영에서 발견한 권한 사고라는 주장은 아니다.
- **BusinessImpact/RootCause:** 검토 증빙 위조 위험. SQL3값 논리의 fail-open 분기. **Complexity:** 중 · **Dependencies:** 실제 운영 적용 전 동일 RPC/권한 대조
- **Fix:** object/크기/action타입·allowlist 선검증, nullable회원권한 failclosed, save경계 관리자 재검증.
- **Verification:** 누락/null/unknown/다른타입 action·scalar/array/null본문·과대본문·nullable회원·실관리자 정상 저장을 실제 SQL로 실행. **Status:** COMPLETED_LOCAL_UNDEPLOYED
- **근거:** [상품 검토](PRODUCT_REVIEW_LOCAL.md), [권한 회귀](evidence/2026-10-25/product-review-dispatch-security.log), [최신 통합검증](evidence/2026-10-26/validation-summary.json).

## 상품·재고·공급

### DATA-003

- **ID:** DATA-003 · **Severity:** P2 · **Category:** 상품 필수 콘텐츠
- **Affected Page/API:** 상품 상세·공개 snapshot · **RelatedFiles:** `server/data/public-catalog-snapshot.json.gz`, `scripts/audit-product-data.mjs`
- **Description:** 전체 5,990행 중 설명 결측 23행. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · [전수 JSON](evidence/product-data.json)
- **BusinessImpact:** 구매판단·검색품질 저하와 반복 문의. **RootCause:** legacy/초기 상품의 설명 보완 미완; 정확한 수집 경위 UNKNOWN.
- **ProposedFix:** 제조사/공급처 원문을 대조한 보완 후보와 승인 diff 작성. **Complexity:** 중 · **Dependencies:** 원문 증빙·관리자 검수
- **Verification:** dry-run 결측 ID 대조→검수승인→범위 적용 후 재감사. 이번에는 데이터 미수정. **Status:** CONFIRMED_SNAPSHOT; OPEN_REVIEW

### DATA-004

- **ID:** DATA-004 · **Severity:** P2 · **Category:** 식별자 완전성
- **Affected Page/API:** 상품·검색·발주 대조 · **RelatedFiles:** `server/data/public-catalog-snapshot.json.gz`, `scripts/audit-product-data.mjs`
- **Description:** JAN/GTIN 결측 229행(3.82%); 존재 5,761행 checksum 통과. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · [전수 JSON](evidence/product-data.json)
- **BusinessImpact:** 동일 상품·규격·제조사 대조가 어려움. **RootCause:** 미수집/미부여/해당없음 원인이 구분되지 않음.
- **ProposedFix:** not_assigned/pending/not_applicable 구분과 증빙 저장; 임의 식별자 생성 금지. **Complexity:** 중 · **Dependencies:** 공급처/제조사 확인
- **Verification:** 229행 사유 분류 및 실물라벨/원본 대조; 체크디지트만으로 진위 확정 금지. **Status:** REVIEW_SNAPSHOT; 운영 원본 UNKNOWN

### DATA-006

- **ID:** DATA-006 · **Severity:** P2 · **Category:** JAN 중복 후보
- **Affected Page/API:** 상품 master·공급처 offer · **RelatedFiles:** `server/data/public-catalog-snapshot.json.gz`, `scripts/audit-product-data.mjs`
- **Description:** 같은 JAN의 서로 다른 내부 ID 17그룹/34행. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · [전수 JSON](evidence/product-data.json)
- **BusinessImpact:** 포장/가격/공급처 혼동과 중복 운영 가능. **RootCause:** 여러 offer·세트·variant를 독립 상품행으로 저장했을 가능성; 확정 원인 UNKNOWN.
- **ProposedFix:** JAN·포장·공급처·세트 비교 후 canonical master/offer 관계 결정. 자동삭제·병합 금지. **Complexity:** 중 · **Dependencies:** 원본 SKU/포장 증빙·DATA-014
- **Verification:** 전수17그룹 review, 기존 주문참조·URL·variant 보존 검증. **Status:** REVIEW_SNAPSHOT; 중복 SKU 확정 아님

### DATA-007

- **ID:** DATA-007 · **Severity:** P2 · **Category:** 명칭 중복 후보
- **Affected Page/API:** 상품 검색·variant 선택 · **RelatedFiles:** `server/data/public-catalog-snapshot.json.gz`, `scripts/audit-product-data.mjs`
- **Description:** 정규화한 동일 상품명 201그룹/434행. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · [전수 JSON](evidence/product-data.json)
- **BusinessImpact:** 검색결과에서 용량·색상·케이스 차이를 구별하기 어려움. **RootCause:** 동일 명칭 변형 가능, 구조화 variant/포장 구분 부족.
- **ProposedFix:** JAN/용량/색상/세트 차이를 먼저 구조화하고 검수. **Complexity:** 중 · **Dependencies:** 제조사 자료·DATA-006·BIZ-008
- **Verification:** 이름만 병합하지 않고 동일명별 구매단위·식별자 확인. **Status:** REVIEW_SNAPSHOT; 의미적 중복 UNKNOWN

### DATA-011

- **ID:** DATA-011 · **Severity:** P2 · **Category:** 브랜드 표준화
- **Affected Page/API:** brand filters·brand routes · **RelatedFiles:** `server/data/public-catalog-snapshot.json.gz`, `src/config/brandNames.ts`, `src/lib/brands.ts`
- **Description:** P＆G 78행과 P&G 74행, 총152행이 별도 원문 라벨. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · [전수 JSON](evidence/product-data.json)
- **BusinessImpact:** 브랜드 집계·검색/관리 정합성 저하 가능. **RootCause:** 문자폭 표기와 브랜드 정체성의 연결이 일관되지 않음.
- **ProposedFix:** canonical brand ID/alias를 검토하고 기존 이름·URL·주문 참조 보존. **Complexity:** 낮음~중 · **Dependencies:** 브랜드 동일성 검수·기존 alias 동작
- **Verification:** 152행 매핑 후보 review와 영·일문검색·필터·redirect 회귀. **Status:** REVIEW_SNAPSHOT; 데이터 미수정

### DATA-012

- **ID:** DATA-012 · **Severity:** P1 · **Category:** 데이터 시점/최신성
- **Affected Page/API:** 공개 fallback·상품 가용성 · **RelatedFiles:** `server/data/public-catalog-snapshot.json.gz`, `server/data/product-seo-manifest.json.gz`, `scripts/finalize-seo-public-assets.mjs`
- **Description:** 10/12 snapshot과 10/19 SEO manifest 시점이 다르고 일부 상태를 합성. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · [전수 JSON](evidence/product-data.json)
- **BusinessImpact:** SEO 갱신일을 재고/가격 확인일로 오해할 수 있음. **RootCause:** content/availability/price/SEO 시각이 분리되지 않음.
- **ProposedFix:** 시점별 timestamp·출처·유효기간을 분리하고 현재 서버 quote/예약 검증 사용. **Complexity:** 중 · **Dependencies:** 상태별 SLA·TECH-009·BIZ-002
- **Verification:** 오래된 fallback·만료 가용성·새 SEO만 존재하는 경우 화면/구매 gate 검증. **Status:** LIVE_CATALOGUE_READ_RECHECKED_2026_10_25; PHYSICAL_TRUTH_UNKNOWN

- **후속 구현·현재 근거:** 공개본과 별도로 운영 products_admin 전체5,990행 읽기전용 대조 완료. 페이지형조회이며 실물·계약가격의 진위는UNKNOWN. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

- **2026-10-25 후속:** 운영products_admin5,990행전체를다시읽기전용대조(15요청·6,833,426B). JAN229·17중복그룹·설명23동일. 기록과실물/공급사실은구분. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

### DATA-013

- **ID:** DATA-013 · **Severity:** P1 · **Category:** 재고 의미/예약
- **Affected Page/API:** 상품·checkout·SD import/monitor · **RelatedFiles:** `scripts/lib/sd-core.mjs`, `scripts/sd-monitor.mjs`, `src/store/useStore.ts`
- **Description:** parser DEFAULT_STOCK=50; 공개 snapshot 5,452행(91.02%)이50. 각 행 실재고는 UNKNOWN. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · [전수 JSON](evidence/product-data.json)
- **BusinessImpact:** 공급처 '재고 있음'을 실제 예약가능 50개로 오인하면 과판매 가능. **RootCause:** bool availability·공급처 수량·창고실사·예약 수량을 한 stock에 표현.
- **ProposedFix:** 공급처 availability와 물리재고/예약원장을 분리하고 수량 미확인 상태 지원. **Complexity:** 높음 · **Dependencies:** BIZ-002·창고/조달 운영 정의·실사
- **Verification:** 실사·가용성 만료·동시예약·공급취소 테스트. 공개 수치를 원본 재고 결함으로 세지 않음. **Status:** LOCAL_EVIDENCE_AND_FULFILMENT_VERIFIED_UNDEPLOYED; PHYSICAL_TRUTH_UNKNOWN

- **후속 구현·현재 근거:** 운영stock50는5,453행. 수치만으로 실물/배정/출고일이 확정되지 않는 안내·상품문의와 RFQ 공급확인/증빙gate추가. 기존stock 의미나미확정정책을임의변경하지 않음. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

- **2026-10-25 후속:** 10/25 운영stock50는5,454행(10/19 5,453). 차이를오류/원인으로단정하지않고실물/배정/납기증빙UNKNOWN유지. 신규가용수량생성/대량정정안함. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

- **2026-10-26:** 추가 기록/검증 구현은 [상세](SUPPLY_EVIDENCE_LOCAL.md)와 [통합 검증](evidence/2026-10-26/validation-summary.json) 참조. 실제 운영 자료/정책과 배포 미완료를 유지한다.

### DATA-014

- **ID:** DATA-014 · **Severity:** P1 · **Category:** 다중 공급처/offer
- **Affected Page/API:** /admin/supply·PO 생성 · **RelatedFiles:** `supabase/migrations/202609169999_supply_pilot.sql`, `src/lib/supply.ts`
- **Description:** product_supply.product_id 단일 PK로 상품당 공급처/원가 하나만 표현. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · schema/code 정적검토
- **BusinessImpact:** 복수 source·통화·MOQ·원가유효기간·공급중단 처리의 한계. **RootCause:** 상품 master와 supplier offer를 일대일로 결합.
- **ProposedFix:** supplier SKU별 offer/통화/MOQ/case/lead time/valid_until 모델과 예외 큐. **Complexity:** 높음 · **Dependencies:** 공급계약·BIZ-002·BIZ-008·기존 PO 호환
- **Verification:** 복수공급·paused/미매핑·원가변경·부분입고·공급취소 시 발주/원가 snapshot 검증. **Status:** LOCAL_MULTIPLE_OFFERS_VERIFIED_UNDEPLOYED; CONTRACTS_UNKNOWN

- **2026-10-26:** 추가 기록/검증 구현은 [상세](SUPPLY_EVIDENCE_LOCAL.md)와 [통합 검증](evidence/2026-10-26/validation-summary.json) 참조. 실제 운영 자료/정책과 배포 미완료를 유지한다.

### DATA-015

- **ID:** DATA-015 · **Severity:** P1 · **Category:** 입고 원자성/원장
- **Affected Page/API:** receivePurchaseOrder·/admin/supply · **RelatedFiles:** `src/lib/supply.ts`, `supabase/migrations/202609169999_supply_pilot.sql`
- **Description:** 입고행을 순차 UPDATE한 뒤 PO received 변경; 일부 저장 실패·원장 연결 공백. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · src/lib/supply.ts:197 정적검토
- **BusinessImpact:** 부분 저장을 완료입고로 오해하거나 재고·정산이 어긋날 수 있음. **RootCause:** 클라이언트 다중 요청; qty_received>=0 외 상한/입고 이벤트·원장 증거 부족.
- **ProposedFix:** 멱등 단일 DB transaction 입고 RPC·부분입고 이벤트·재고원장 대사. **Complexity:** 높음 · **Dependencies:** DATA-013/014·입고/초과입고 정책·정산 연계
- **Verification:** 2인동시입고·중간실패·중복·초과/부분입고·반송·정산 합계 검증. **Status:** COMPLETED_LOCAL_UNDEPLOYED; OPERATIONAL_RECONCILIATION_REQUIRED

- **후속 구현·현재 근거:** 20261108 원자 부분입고RPC/idempotency·수량상한·paused/미매핑공급 차단. 입고원장·품목·PO상태 함께변경, 상품 전산재고 자동가산 없음하고 중간실패rollback·중복/초과/부분입고검증. 실제창고·반품/정산정책 별도. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### DATA-016

- **ID:** DATA-016 · **Severity:** P1 · **Category:** 상품 무역/배송 필수정보
- **Affected Page/API:** 상품·checkout·견적·서류 · **RelatedFiles:** `src/store/useStore.ts`, `src/data/smily-method/drafts.json`, `src/lib/buyerProductFacts.ts`
- **Description:** 상품별 검증 배송중량·치수·HS·원산지·수출제한·MOQ/최신 원가를 공개자료로 확인 불가. **Evidence:** [상품 원문](PRODUCT_DATA_AUDIT.md) · [전수 JSON](evidence/product-data.json)
- **BusinessImpact:** 정확한 운임·통관·확정 견적 산정 불가. **RootCause:** 공개 상품 projection에 상업/규제 원본이 없고 일부 구조화 master가 부족.
- **ProposedFix:** 유형별 필수정보·출처/검수자·UNKNOWN 상태를 등록하고 전문가 검토 연결. **Complexity:** 높음 · **Dependencies:** TRADE-004/005·BIZ-008·제조사·물류/규제 담당
- **Verification:** 실측 포장·원본 문서·목적국 review 대조; 초안22개 중 중량 flags12도 원본과 검수. **Status:** LOCAL_FACT_REVIEW_VERIFIED_UNDEPLOYED; SOURCE_TRUTH_UNKNOWN

- **2026-10-26:** 추가 기록/검증 구현은 [상세](PRODUCT_REVIEW_LOCAL.md)와 [통합 검증](evidence/2026-10-26/validation-summary.json) 참조. 실제 운영 자료/정책과 배포 미완료를 유지한다.

### DATA-017

- **ID:** DATA-017 · **Severity:** P2 · **Category:** 신규 상품 검토의 번역 지문 누락
- **Affected Page/API:** product_review_source_hash / product_review_api · **RelatedFiles:** `20261118_product_review.sql`, product-review fixture/tests
- **Description/Evidence:** 신규 검토의 지문에 name_en/name_i18n/description_i18n 및 검토 상태가 빠져 번역 수정 뒤에도 translation VERIFIED가 유지되는 것을 합성 SQL로 재현했다.
- **BusinessImpact/RootCause:** 다른 번역 내용을 검토한 기록이 현재 자료로 오인될 위험. 카탈로그 identity 범위 누락. **Complexity:** 낮음~중 · **Dependencies:** 현행 실제 schema와 번역 원본 필드
- **Fix:** 존재를 확인한5개 번역/상태 필드를 지문에 포함했다.
- **Verification:** 각 필드 변경 뒤 current=false, NEEDS_REVIEW와 바이어값NULL, 원본 불변을 실제 SQL로 검증. **Status:** COMPLETED_LOCAL_UNDEPLOYED
- **근거:** [상품 검토](PRODUCT_REVIEW_LOCAL.md), [회귀](evidence/2026-10-25/product-review-dispatch-security.log). 실제 번역의 정확성을 인증한 것이 아니다.

## 사업·B2B 업무

### BIZ-001

- **ID:** BIZ-001 · **Severity:** P1 · **Category:** RFQ/상업 견적
- **Affected Page/API:** /support·admin inquiry·order · **RelatedFiles:** `src/components/admin/BuyerSupportInbox.tsx`, `server/inquiry-conversion.mjs`, `supabase/migrations/20261003_buyer_support.sql`
- **Description:** 견적은 비발송 내부 draft로 revision/유효기간/수락/주문전환 없음. **Evidence:** [사업 원문](BUSINESS_AUDIT.md) · [여정 H](B2B_WORKFLOW_AUDIT.md) · [업무 tests](evidence/business-tests.txt)
- **BusinessImpact:** 문의가 확정 거래로 전환되는 과정과 책임 기록 부족. **RootCause:** 문의 금액 draft와 상업 quote lifecycle을 같은 것으로 취급할 여지.
- **ProposedFix:** quote header/lines/revision/acceptance/order linkage 및 hybrid 경로. **Complexity:** 높음 · **Dependencies:** 거래조건·TRADE-002/003/005·공급확인
- **Verification:** 두바이어격리·수정/만료·중복수락·가격동결·주문전환 E2E. **Status:** COMPLETED_LOCAL_UNDEPLOYED; CONTRACT_EVIDENCE_REQUIRED

- **후속 구현·현재 근거:** 정식RFQ DB/페이지/RLS·초안/발행·개정/유효기간·조건별증빙·바이어수락·불변snapshot·멱등주문전환. 390/1440 브라우저 실제SQL 연결·최신전체DB 검증. 실제계약내용·운영 적용별도. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### BIZ-002

- **ID:** BIZ-002 · **Severity:** P1 · **Category:** 공급/가용성 운영
- **Affected Page/API:** 상품·checkout·/admin/supply · **RelatedFiles:** `src/store/useStore.ts`, `src/lib/supply.ts`, `scripts/lib/sd-core.mjs`
- **Description:** active/inactive와 stock만으로 공급확인·실재고·리드타임·예약을 구분하기 부족. **Evidence:** [사업 원문](BUSINESS_AUDIT.md) · [상품 원문](PRODUCT_DATA_AUDIT.md)
- **BusinessImpact:** 공급불가 주문·약속 납기 지연·수동조율 증가. **RootCause:** 판매 상태·공급처 정보·창고 재고 의미가 결합됨.
- **ProposedFix:** 출처/시각/확인필요/lead time/예약·입고 상태를 분리. **Complexity:** 높음 · **Dependencies:** DATA-013/014/015·창고/조달 SLA
- **Verification:** 공급취소·부분입고·단종·경쟁주문·정보만료·누락 supplier 예외 훈련. **Status:** LOCAL_SUPPLY_AND_PARTIAL_FULFILMENT_VERIFIED_UNDEPLOYED; OPERATING_RULES_REQUIRED

- **2026-10-26:** 추가 기록/검증 구현은 [상세](FULFILMENT_LOCAL.md)와 [통합 검증](evidence/2026-10-26/validation-summary.json) 참조. 실제 운영 자료/정책과 배포 미완료를 유지한다.

### BIZ-003

- **ID:** BIZ-003 · **Severity:** P1 · **Category:** 약관/개인정보 정책
- **Affected Page/API:** /register·/terms·/privacy · **RelatedFiles:** `src/pages/Legal.tsx`, `src/content/legal/terms-ko.md`, `src/content/legal/privacy-ko.md`
- **Description:** 공개 한국어 draft의 주소·시행·보관·국제 번역 확정 미완. **Evidence:** [사업 원문](BUSINESS_AUDIT.md) · [UX 원문](UX_UI_AUDIT.md) · [공개 HTTP](evidence/production-public-http.json)
- **BusinessImpact:** 가입동의의 설명력·해외 신뢰·분쟁 대응 부족. **RootCause:** 승인된 법인 사실/법률문서와 공개·동의 version 연결 미완.
- **ProposedFix:** 경영/법률 승인본·언어별 공개·동의 version과 보관 정책 확정. **Complexity:** 중 · **Dependencies:** UX-002와 동일작업·법인자료·법률 검토
- **Verification:** 각locale 고지/문서 시행일/동의 기록 대조; 자동 정책 생성 금지. **Status:** DECISION_REQUIRED; 문서 소스·공개 확인

### BIZ-004

- **ID:** BIZ-004 · **Severity:** P2 · **Category:** 국가별 사업자 가입
- **Affected Page/API:** /register·회원 국가분석 · **RelatedFiles:** `src/lib/memberRegistration.ts`, `src/pages/Register.tsx`, `src/lib/registrationPhone.ts`
- **Description:** PH 전용 business country가 없어 OTHER로 처리. **Evidence:** [사업 원문](BUSINESS_AUDIT.md) · [업무 tests](evidence/business-tests.txt)
- **BusinessImpact:** 국가별 적격 서류·식별자·시장분석 확장 한계. **RootCause:** 국가 코드와 식별번호 형식 선택을 제한 목록에 결합.
- **ProposedFix:** 국가와 식별자유형 분리·PH 허용 문서 정책·기존 OTHER 호환. **Complexity:** 중 · **Dependencies:** 현지 사업등록 검토·최소수집 정책
- **Verification:** PH 법인/개인사업자·대체서류·국제전화·기존 OTHER 회귀. **Status:** COMPLETED_LOCAL_UNDEPLOYED; COUNTRY_POLICY_REVIEW_REQUIRED

- **후속 구현·현재 근거:** 국가식별 저장을 ISO249+OTHER로 확장해PH포함. 기존OTHER/동의/심사/메일lifecycle보존 검증. 국가별 사업자번호진위·통관/배송허용정책은 추가검토. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### BIZ-005

- **ID:** BIZ-005 · **Severity:** P2 · **Category:** 관리자 역할/정지
- **Affected Page/API:** /admin·/admin/supply·auth · **RelatedFiles:** `src/store/useStore.ts`, `src/components/admin`, `supabase/migrations`
- **Description:** isAdmin 단일 역할과 3개 회원상태만으로 영업/지원/운영·정지 분리 부족. **Evidence:** [사업 원문](BUSINESS_AUDIT.md) · [보안 원문](SECURITY_AUDIT.md)
- **BusinessImpact:** 필요 이상 권한과 승인/민감정보 업무의 책임 경계 불명. **RootCause:** 업무 역할과 자격/정지·감사 이력 모델 미분리.
- **ProposedFix:** 최소권한 역할·승인권한·정지/복원 이력 설계. **Complexity:** 중~높음 · **Dependencies:** SEC-009와 일부 overlap·조직 운영정책
- **Verification:** 역할별 실제 API 거부·승인/출하/증빙 접근·기존세션 회수 검증. **Status:** PARTIAL_LOCAL_VERIFIED; RBAC_AND_AUTH_REVOCATION_POLICY_REQUIRED

- **2026-10-25 후속:** 회원정지/이전상태복원·revisionCAS/멱등·자기/관리자잠금방지·사유/감사·직접PATCH차단·관리자UI·신규거래서버거절. 조직세분역할과실제Authrevoke는미완. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

### BIZ-006

- **ID:** BIZ-006 · **Severity:** P2 · **Category:** 재구매
- **Affected Page/API:** /account·/wishlist · **RelatedFiles:** `src/pages/MyAccount.tsx`, `src/pages/Wishlist.tsx`, `src/lib/cartQuote.ts`
- **Description:** 주문이력·찜은 있으나 별도 reorder 없음. **Evidence:** [사업 원문](BUSINESS_AUDIT.md) · [여정](B2B_WORKFLOW_AUDIT.md)
- **BusinessImpact:** 반복구매 입력·문의비용 증가 가능; 실제 전환 영향 미측정. **RootCause:** 과거 주문을 현재 상품/공급/가격으로 재검증하는 경로 부재.
- **ProposedFix:** 확정 SKU 소규모 재주문 pilot; 현재 quote를 새로 계산. **Complexity:** 중 · **Dependencies:** 안정된 quote·DATA-013·실제 반복매출 cohort
- **Verification:** 단종·옵션/가격/목적국 변경·일부 품목 불가를 검증, 과거가격 재사용 거부. **Status:** COMPLETED_LOCAL_UNDEPLOYED

- **후속 구현·현재 근거:** 현재active/가격/정확옵션·포장/재고·전체serverquote 재검증한후만cart추가. 일부불가/계정·cart변경은부분추가 없이 중단, browser회귀. 목적국규제/실매출효과 UNKNOWN. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### BIZ-007

- **ID:** BIZ-007 · **Severity:** P2 · **Category:** KPI/매출 귀속
- **Affected Page/API:** /admin analytics·/api/traffic·RFQ · **RelatedFiles:** `server/traffic-attribution.mjs`, `api/traffic.ts`, `src/components/admin/ExecutiveOverview.tsx`
- **Description:** 5개 traffic 이벤트·paid dashboard만으로 RFQ매출/순이익/CAC를 계산 불가. **Evidence:** [사업 원문](BUSINESS_AUDIT.md) · [업무 tests](evidence/business-tests.txt)
- **BusinessImpact:** 획득채널·국가·제품 수익성과 운영 병목을 근거로 판단하기 어려움. **RootCause:** 문의→quote→order 관계와 회계 정의·원가/비용 snapshot 부족.
- **ProposedFix:** 회계 분모/분자·inquiry/quote/order ID·server outbox event·동의 표본 명시. **Complexity:** 중 · **Dependencies:** 개인정보/회계 검토·BIZ-001·환불 원장
- **Verification:** 중복/취소/환불·통화·opt-in 편향·PII payload 비포함 검증. **Status:** LOCAL_COHORT_AND_CURRENCY_MEASUREMENT_VERIFIED; ACCOUNTING_AND_ATTRIBUTION_DATA_REQUIRED

- **2026-10-26:** 추가 기록/검증 구현은 [상세](COMMERCE_MEASUREMENT_LOCAL.md)와 [통합 검증](evidence/2026-10-26/validation-summary.json) 참조. 실제 운영 자료/정책과 배포 미완료를 유지한다.

### BIZ-008

- **ID:** BIZ-008 · **Severity:** P1 · **Category:** MOQ/주문 단위
- **Affected Page/API:** 상품·quote_order·place_order · **RelatedFiles:** `src/store/useStore.ts`, `src/pages/ProductDetail.tsx`, `supabase/migrations/20261019_smily_order_price_rules.sql`
- **Description:** 일반 MOQ·주문배수·case pack의 독립 모델/서버검증 없음. **Evidence:** [사업 원문](BUSINESS_AUDIT.md) · [여정 G](B2B_WORKFLOW_AUDIT.md)
- **BusinessImpact:** 공급처 최소발주 조건을 충족하지 않는 주문 위험. **RootCause:** 세트 unitsPerSet·양의수량 검증과 일반 MOQ를 구분하지 못함.
- **ProposedFix:** 상품/offer별 검증된 최소수량·배수·혼합 허용만 구조화. **Complexity:** 중 · **Dependencies:** 실제 공급계약·DATA-014·샘플/예외 승인정책
- **Verification:** MOQ미달·배수오류·옵션혼합·서버직접우회·호환주문 회귀. **Status:** LOCAL_OPT_IN_MOQ_CASE_VERIFIED_UNDEPLOYED; REAL_RULES_AND_DIRECT_POLICY_REQUIRED

- **2026-10-26:** 추가 기록/검증 구현은 [상세](SUPPLY_EVIDENCE_LOCAL.md)와 [통합 검증](evidence/2026-10-26/validation-summary.json) 참조. 실제 운영 자료/정책과 배포 미완료를 유지한다.

## 국제무역·문서

### TRADE-001

- **ID:** TRADE-001 · **Severity:** P1 · **Category:** 주문문서 진실성
- **Affected Page/API:** /order/:id/print · **RelatedFiles:** `src/pages/OrderPrint.tsx`, `tests/order-print.browser.mjs`
- **Description:** 허위 회사정보와 VAT10%·30일·7일 고정문구가 저장 주문과 충돌. **Evidence:** [무역 원문](INTERNATIONAL_TRADE_REVIEW.md) · [브라우저](evidence/order-print-browser.txt)
- **BusinessImpact:** 잘못된 상업 조건 전달·바이어 신뢰 저하·분쟁 위험. **RootCause:** mock 문서 텍스트가 실제 주문 출력에 남음.
- **ProposedFix:** 기존 공개 회사명·연락처와 저장 tax/shipping/charge/due만 표시; 근거없는 계약문구 제거. **Complexity:** 낮음 · **Dependencies:** UX-004 공동 검증; 새 정책 결정 없음
- **Verification:** 3/3 fixture:국내/해외·legacy·오류재시도·390/1440·print PASS. 상업송장 적격성은 별도. **Status:** COMPLETED_LOCAL_UNDEPLOYED

### TRADE-002

- **ID:** TRADE-002 · **Severity:** P1 · **Category:** 국제운임/확정 시점
- **Affected Page/API:** /checkout·quote_order · **RelatedFiles:** `supabase/migrations/20261019_smily_order_price_rules.sql`, `supabase/migrations/20260930_destination_tax.sql`, `src/locales/en/translation.json`
- **Description:** 운임0 산정과 total에 국제운임 포함이라는 DAP 안내가 양립하지 않음. **Evidence:** [무역 원문](INTERNATIONAL_TRADE_REVIEW.md) · [사업 원문](BUSINESS_AUDIT.md) · [UX 원문](UX_UI_AUDIT.md)
- **BusinessImpact:** 총부담을 모른 채 결제·주문 확정하여 추가청구/취소 분쟁 위험. **RootCause:** 운임확정·수락·계약/결제 시점이 주문 gate에 연결되지 않음.
- **ProposedFix:** 미확정/확정 운임·통화/기한·buyer 수락·결제승인 절차 합의. **Complexity:** 중~높음 · **Dependencies:** UX-006 동일작업·운송계약·BIZ-001·TRADE-003
- **Verification:** 운임변경/미수락/추가결제/취소·중복을 test DB/Sandbox로 검증. **Status:** PARTIAL_LOCAL_UNDEPLOYED; DIRECT_CHECKOUT_POLICY_REQUIRED

- **후속 구현·현재 근거:** RFQ 운임/세금0도확인·증빙·개정수락전제 후 주문금액고정. 기존direct 운임0/기본조건과RFQ자동분기·추가운임청구는사업결정필요. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### TRADE-003

- **ID:** TRADE-003 · **Severity:** P1 · **Category:** Incoterms/EOR·IOR
- **Affected Page/API:** 견적·주문·출하 · **RelatedFiles:** `supabase/migrations/20260930_destination_tax.sql`, `src/pages/Checkout.tsx`, `src/pages/OrderPrint.tsx`
- **Description:** DAP 고정, 판·named place·수출입 책임자·보험 부족; FCA enum 미지원. **Evidence:** [무역 원문](INTERNATIONAL_TRADE_REVIEW.md)
- **BusinessImpact:** 위험/비용이전·수입통관·반송 책임 분쟁 위험. **RootCause:** 문자열 incoterms와 완전한 거래합의를 동일시할 수 있음.
- **ProposedFix:** 전문가 검토 후 주문별 규칙/판/지정장소/EOR/IOR·책임 snapshot. **Complexity:** 중 · **Dependencies:** 상업/법률/포워더·TRADE-002; 과거주문 임의 backfill 금지
- **Verification:** FCA/DAP·인도/상차·통관·보험·반송 사례와 acceptance 검증. **Status:** PARTIAL_LOCAL_UNDEPLOYED; CONTRACT_REVIEW_REQUIRED

- **후속 구현·현재 근거:** RFQ Incoterm2020/namedplace·EOR/IOR·관세부담·보험조건을명시확정/수락. 실제책임/계약적격성은자동판정하지 않음. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### TRADE-004

- **ID:** TRADE-004 · **Severity:** P1 · **Category:** 목적국/제품 적격성
- **Affected Page/API:** 상품·checkout·출하 gate · **RelatedFiles:** `src/store/useStore.ts`, `src/config/countries.ts`, `src/pages/Checkout.tsx`
- **Description:** SKU×국가 규제·성분·위험물·carrier 인수 gate 부재. **Evidence:** [무역 원문](INTERNATIONAL_TRADE_REVIEW.md) · [상품 원문](PRODUCT_DATA_AUDIT.md)
- **BusinessImpact:** 수입불허·통관보류·운송거절·반송/폐기 비용 위험. **RootCause:** 주소 국가목록·상품 카테고리를 규제/운송 허용 증거로 쓸 수 없음.
- **ProposedFix:** 출처 기반 product/country/IOR 규제·transport review와 유효기간/보류상태. **Complexity:** 높음 · **Dependencies:** DATA-016·제조사·현지 IOR/전문가·물류사
- **Verification:** 규제보류/항공불가/허가만료/국가변경·자료미확인 시 보류 검증. **Status:** LOCAL_BOUND_COUNTRY_CARRIER_REVIEW_VERIFIED_UNDEPLOYED; ACTUAL_LEGAL_CLEARANCE_UNKNOWN

- **2026-10-26:** 추가 기록/검증 구현은 [상세](PRODUCT_REVIEW_LOCAL.md)와 [통합 검증](evidence/2026-10-26/validation-summary.json) 참조. 실제 운영 자료/정책과 배포 미완료를 유지한다.

### TRADE-005

- **ID:** TRADE-005 · **Severity:** P1 · **Category:** 무역서류
- **Affected Page/API:** 견적·주문·shipment·/order/:id/print · **RelatedFiles:** `src/pages/OrderPrint.tsx`, `src/store/useStore.ts`, `src/components/admin/OrderReview.tsx`
- **Description:** 주문기록과 proforma/commercial invoice/packing list·출하자료 연결 부재. **Evidence:** [무역 원문](INTERNATIONAL_TRADE_REVIEW.md) · [업무여정](B2B_WORKFLOW_AUDIT.md)
- **BusinessImpact:** 통관/선적/청구 문서 간 수량·가액·주소 불일치 위험. **RootCause:** 공식 문서번호/revision/승인·carton·HS/원산지/중량 master 미완.
- **ProposedFix:** 검증 자료 기반 문서 snapshot·승인·다운로드·권한·archive 흐름. **Complexity:** 중~높음 · **Dependencies:** BIZ-001·DATA-016·EOR/IOR·통관필수항목
- **Verification:** 주소/통화/HS/원산지/carton 합계·revision·역할접근·장문 다중페이지 대조. **Status:** COMPLETED_LOCAL_UNDEPLOYED; DOCUMENT_FACTS_VERIFICATION_REQUIRED

- **후속 구현·현재 근거:** 20261110+TradeDocuments: 수락견적원본·proforma/commercial invoice/packinglist·HS/origin/중량/carton/당사자/증빙gate·불변issued·본인열람/인쇄. SQL·브라우저 검증. 실제 서류 사실/법적적격성미인증. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### TRADE-006

- **ID:** TRADE-006 · **Severity:** P1 · **Category:** 배송/반품 약속
- **Affected Page/API:** /support FAQ·buying-guide·약관 · **RelatedFiles:** `src/components/support`, `src/locales`, `src/content/legal`, `src/pages/BuyingGuide.tsx`
- **Description:** 50+국·carrier·12개월·7일 보장 문구의 계약/운영 증거 미확인. **Evidence:** [무역 원문](INTERNATIONAL_TRADE_REVIEW.md)
- **BusinessImpact:** 지원 가능 범위·유통기한·반품 약속을 지킬 수 없는 분쟁 위험. **RootCause:** 마케팅/FAQ 문구와 상품·물류계약·정책 승인본 연결 부족.
- **ProposedFix:** 공개 약속별 증빙/책임자를 대조하고 언어별 확정 문구 정합성 검토. **Complexity:** 중 · **Dependencies:** 사업정책·물류계약·BIZ-003·TRADE-002
- **Verification:** 승인자료↔FAQ↔약관↔견적 일치, 언어별 예외·반송 부담 확인. **Status:** DECISION_REQUIRED; 계약사실 UNKNOWN

### TRADE-007

- **ID:** TRADE-007 · **Severity:** P1 · **Category:** 세금/수출면세
- **Affected Page/API:** tax_rules·_price_order·송금대사 · **RelatedFiles:** `supabase/migrations/20260930_destination_tax.sql`, `supabase/migrations/20260929_wire_reconciliation.sql`
- **Description:** 목적국 JP10/그외0 분기만으로 상품별 국내세율·수출증빙·입금자 요건 확인 불가. **Evidence:** [무역 원문](INTERNATIONAL_TRADE_REVIEW.md)
- **BusinessImpact:** 과세/면세 판단과 증빙이 실제 거래에 맞지 않을 위험. **RootCause:** 배송국가 기반 계산모델과 법적 거래유형/증빙상태가 분리되지 않음.
- **ProposedFix:** 세무전문가 검토 후 거래유형·증빙·검토승인·tax snapshot 연결. **Complexity:** 높음 · **Dependencies:** 세무사·실수출/일본인도·지급주체 자료·정책 승인
- **Verification:** 국내식품/화장품·실수출·일본인도·제3자입금·증빙누락 사례 검증. **Status:** DECISION_REQUIRED; 계산테스트≠세무 승인

## UX·접근성

### UX-001

- **ID:** UX-001 · **Severity:** P2 · **Category:** 지원 내비게이션
- **Affected Page/API:** Footer→/support FAQ/배송/반품 · **RelatedFiles:** `src/components/Footer.tsx`, `src/components/support`
- **Description:** 여러 footer 링크가 같은 support URL로 이동하여 특정 내용 도달 보장 없음. **Evidence:** [UX 원문](UX_UI_AUDIT.md)
- **BusinessImpact:** 문의 전 self-service 탐색 비용 증가. **RootCause:** FAQ category/section state와 URL 목적지가 연결되지 않음.
- **ProposedFix:** 언어 유지 section/deep link와 목적 콘텐츠 연결. **Complexity:** 낮음 · **Dependencies:** 확정된 FAQ/배송·반품 안내·TRADE-006
- **Verification:** 각 링크 keyboard/mobile/locale에서 실제 목적 section 도달 확인. **Status:** COMPLETED_LOCAL_UNDEPLOYED

- **후속 구현·현재 근거:** locale유지 /support#faq/#faq-orders/#faq-returns로연결하고대상details자동열림.390/1440 actualnavigation검증. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### UX-002

- **ID:** UX-002 · **Severity:** P1 · **Category:** 동의/법률 신뢰
- **Affected Page/API:** /register·/terms·/privacy · **RelatedFiles:** `src/pages/Legal.tsx`, `src/content/legal`, `src/pages/Register.tsx`
- **Description:** 가입동의 경로의 한국어 draft와 주소/시행/보관/번역 미완. **Evidence:** [UX 원문](UX_UI_AUDIT.md) · [사업 원문](BUSINESS_AUDIT.md)
- **BusinessImpact:** 해외 바이어의 이해와 동의 증거 약화. **RootCause:** 승인된 법률 본문·언어·동의 version 미연결.
- **ProposedFix:** BIZ-003의 승인본/현지화/고지 일치 작업에 통합. **Complexity:** 중 · **Dependencies:** BIZ-003 동일문제·경영/법률 결정
- **Verification:** 언어별 확정문서와 실제 가입동의 version·저장기록 대조. **Status:** DECISION_REQUIRED; duplicate workstream BIZ-003

### UX-003

- **ID:** UX-003 · **Severity:** P2 · **Category:** 접근성/장바구니
- **Affected Page/API:** Header cart drawer · **RelatedFiles:** `src/components/CartDrawer.tsx`, `tests/cart-dialog.browser.mjs`
- **Description:** overlay에 modal semantics·이름·focus trap·opener 복귀가 없었다. **Evidence:** [UX 원문](UX_UI_AUDIT.md), [실제 키보드 회귀](evidence/cart-dialog-browser.txt).
- **BusinessImpact:** 키보드·스크린리더 사용자의 cart 탐색/닫기·복귀 실패. **RootCause:** 수동 div overlay 사용.
- **ProposedFix:** 기존 Radix Dialog의 Portal/Overlay/Content/Title 사용, 닫기 이름·focus 복귀 보강. 기존 가격·quote·수량·권한 로직 유지. **Complexity:** 중 · **Dependencies:** 기존 @radix-ui/react-dialog만 사용
- **Verification:** 390/1440×빈/상품 cart 4건, Enter·Tab/ShiftTab trap·Escape·닫기·focus 복귀·스크롤 잠금·서버 금액 및 수량-only quote payload. **Status:** COMPLETED_LOCAL_UNDEPLOYED

### UX-004

- **ID:** UX-004 · **Severity:** P2 · **Category:** 인쇄 모바일 레이아웃
- **Affected Page/API:** /order/:id/print · **RelatedFiles:** `src/pages/OrderPrint.tsx`, `tests/order-print.browser.mjs`
- **Description:** 고정 A4 width가 작은 viewport를 넘음. **Evidence:** [UX 원문](UX_UI_AUDIT.md) · [브라우저](evidence/order-print-browser.txt) · [390px](evidence/order-print-mobile.png)
- **BusinessImpact:** 모바일 주문문서 읽기와 인쇄 유용성 저하. **RootCause:** 고정 문서 폭과 viewport scroll 경계를 분리하지 않음.
- **ProposedFix:** 내부 scroll container와 print 레이아웃 분리. **Complexity:** 낮음 · **Dependencies:** TRADE-001 동일파일 공동 검증
- **Verification:** 390/1440 viewport 외부 overflow 없음·print header/footer 숨김 3/3 PASS. **Status:** COMPLETED_LOCAL_UNDEPLOYED

### UX-005

- **ID:** UX-005 · **Severity:** P2 · **Category:** 오류복구/404
- **Affected Page/API:** SPA 내부 존재하지 않는 public route · **RelatedFiles:** `src/App.tsx`, `server/runtime.mjs`
- **Description:** 서버 404는 검증했으나 SPA inner Routes의 명시적 복구 화면 공백. **Evidence:** [UX 원문](UX_UI_AUDIT.md) · [기술 원문](TECHNICAL_AUDIT.md)
- **BusinessImpact:** 잘못된 링크 이동 후 홈/검색으로 회복하기 어려움. **RootCause:** SSR notFound와 SPA catch-all 사용자 안내가 별도 처리됨.
- **ProposedFix:** locale 유지 404 안내·검색/홈 복귀를 서버 status와 맞춤. **Complexity:** 낮음 · **Dependencies:** 기존 SSR404/noindex 계약
- **Verification:** 직접 invalid URL과 앱 내부 invalid 이동을 desktop/mobile·HTTP status까지 구분 검증. **Status:** COMPLETED_LOCAL_UNDEPLOYED

- **후속 구현·현재 근거:** 13언어NotFound SPA 복귀/검색·noindex와서버실제404/locale복구일치. 신규거래private directroute는200/no-store. 실제HTTP/browser검증. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

### UX-006

- **ID:** UX-006 · **Severity:** P1 · **Category:** 금액/운임 이해
- **Affected Page/API:** /checkout · **RelatedFiles:** `src/pages/Checkout.tsx`, `src/locales/en/translation.json`, `supabase/migrations/20261019_smily_order_price_rules.sql`
- **Description:** freight0와 국제운임 포함 DAP 문구 충돌. **Evidence:** [UX 원문](UX_UI_AUDIT.md) · [무역 원문](INTERNATIONAL_TRADE_REVIEW.md)
- **BusinessImpact:** 최종 지급액 오해·추가청구 분쟁. **RootCause:** 운임 미확정 상태와 확정 total 표시를 분리하지 않음.
- **ProposedFix:** TRADE-002의 확정시점/수락/결제 정책과 함께 금액 상태 안내. **Complexity:** 중 · **Dependencies:** TRADE-002 동일문제·운임 정책
- **Verification:** 운임확인 전/후 바이어 task와 변경금액 재동의 검증. **Status:** DECISION_REQUIRED; duplicate workstream TRADE-002

## SEO·성능

### SEO-001

- **ID:** SEO-001 · **Severity:** P2 · **Category:** 공개 목록 인덱싱
- **Affected Page/API:** /products·/products?search=… · **RelatedFiles:** `server/runtime.mjs`, `src/pages/ProductList.tsx`, `src/components/PublicPageSeo.tsx`
- **Description:** 공개 목록이 CSR shell/noindex이며 서버 HTML에 h1·상품 본문 없음. **Evidence:** [공개 HTTP](evidence/production-public-http.json) · [SSR runtime](evidence/performance-after.json)
- **BusinessImpact:** 일반 상품목록의 organic landing 확장이 제한될 수 있음; 실제 검색영향 미측정. **RootCause:** /products가 private SPA route 정규식/noindex에 포함됨.
- **ProposedFix:** 기본 category/list와 query/facet 중 색인대상 정책을 먼저 정하고 공개 SSR 검토. **Complexity:** 중 · **Dependencies:** SEO canonical/facet 정책·승인 가격 보호·공개 catalog
- **Verification:** 선정 route의 HTML본문/canonical/robots·빈결과·필터중복·가격비노출 회귀 및 GSC 관측. **Status:** CONFIRMED_PUBLIC_HTTP; POLICY_REVIEW_OPEN

### SEO-002

- **ID:** SEO-002 · **Severity:** P2 · **Category:** 초기 전송량/모바일 LCP
- **Affected Page/API:** 홈·buying-guide·초기 locale · **RelatedFiles:** `src/i18n.ts`, `vite.config.ts`, `src/entry-client.tsx`, `public/media`
- **Description:** 느린 mobile lab에서 홈 LCP 4초대; 초기 entry/locale 의존성이 큼. **Evidence:** [최종 lab/bundle](evidence/performance-after.json) · [패치후 기준](evidence/performance-after-dependency-patch.json)
- **BusinessImpact:** 느린 접속자의 탐색/가입 시작 지연 가능; 전환 손실 수치는 UNKNOWN. **RootCause:** 초기 JS·전체 locale·hero/media 비용. 생산 code-path 제거는 로컬 완료.
- **ProposedFix:** TECH-007과 함께 locale split·entry preload/의존성·hero 예산을 반복측정하며 개선. **Complexity:** 중 · **Dependencies:** TECH-007 overlap·SSR/locale/hydration 호환·정확한 field 기준
- **Verification:** 390px/150ms/1.6Mbps/CPU4x lab 전후 반복; 전송량과 실제 field p75 별도 수집. **Status:** PARTIAL_LOCAL_UNDEPLOYED; SLOW_LCP_FIELD_OPEN

- **후속 구현·현재 근거:** locale분할·SSR격리·fallback, 초기JS 약28%감소. 최신번들/단일lab증거보존. 저속LCP4초대·field INP/CLS p75/국가망 미완. [최신 검증](evidence/continuation/verify.log) · [브라우저](evidence/continuation/browser.log) · [업무 범위](B2B_WORKFLOW_AUDIT.md)

- **2026-10-25 후속:** 공개route분리로초기바이트추가20.57%감소,언어/SSR·실패복구검증. 단일slow-homeLCP4,464→4,508ms라개선주장안함. field/국가망/표준CLS·INP미완. [오늘 진행표](PROGRESS_2026-10-25.md) · [최신 실행](evidence/2026-10-25/verify.log)

### SEO-003

- **ID:** SEO-003 · **Severity:** P2 · **Category:** 성능/확장 관측 공백
- **Affected Page/API:** 국가별 public routes·catalog DB · **RelatedFiles:** `server/catalog.mjs`, `server/runtime.mjs`, `scripts/audit-public-runtime.mjs`, `api/traffic.ts`
- **Description:** 국가별 field INP/TTFB·DB query plan/p95/cache HIT/CPU·메모리 미측정. **Evidence:** [측정 범위](evidence/performance-after.json) · [단일 실행호스트 HTTP](evidence/production-public-http.json) · [기술 원문](TECHNICAL_AUDIT.md)
- **BusinessImpact:** 1만/3만/10만 SKU 용량과 국가별 경험을 근거로 예측하기 어려움. **RootCause:** 로컬 합성 fixture와 단일 호스트 GET만 수행; 현장 telemetry/DB 접근 부재.
- **ProposedFix:** 동의·최소수집 기반 field/RUM와 허가된 staging query plan/부하 측정 설계. **Complexity:** 중 · **Dependencies:** TECH-008/009·개인정보·staging·실사용 표본
- **Verification:** 국가/기기별 p75 CWV·INP·TTFB, EXPLAIN ANALYZE·p95·HIT율; 실서비스 무단 부하 금지. **Status:** MEASUREMENT_GAP; 운영 성능 UNKNOWN

### SEO-004

- **ID:** SEO-004 · **Severity:** P2 · **Category:** 지원/법률 콘텐츠 SSR
- **Affected Page/API:** /support·/terms·/privacy · **RelatedFiles:** `server/runtime.mjs`, `src/pages/Legal.tsx`, `src/pages/CustomerSupport.tsx`
- **Description:** 공개 GET200이지만 CSR shell이며 서버 HTML 본문/h1 부족. **Evidence:** [공개 HTTP](evidence/production-public-http.json) · [로컬 runtime](evidence/performance-after.json)
- **BusinessImpact:** 도움말/정책의 초기 가독성·공유/검색 발견성 한계. **RootCause:** 해당 route를 private SPA shell/noindex로 처리; 내용의 승인 상태도 미완.
- **ProposedFix:** 지원·법률 본문의 공개/색인 정책과 승인문서를 확정한 뒤 SSR 범위 검토. **Complexity:** 중 · **Dependencies:** BIZ-003/UX-002·TRADE-006; 가격/개인정보 보호
- **Verification:** 승인된 본문 HTML·locale·robots/canonical·직접링크·hydration·민감정보 비포함 검증. **Status:** CONFIRMED_PUBLIC_HTTP; POLICY_DECISION_REQUIRED

## 등록부 유지 기준

원문 ID·실제 실행 환경·근거를 함께 갱신한다. 로컬 PASS를 운영 VERIFIED로 올리려면 배포 ID, 적용 DB version/grants, test계정으로 얻은 서버 결과와 외부 provider 대사를 별도로 남긴다. 사업자 결정은 승인된 정책·계약 근거가 있어야 해제한다. 제품/가격/재고의 대량 수정은 이 등록부 작성에 포함하지 않았다. 이슈 overlap을 제거한 독립 결함 수·개선 매출효과는 추정하지 않았다.
