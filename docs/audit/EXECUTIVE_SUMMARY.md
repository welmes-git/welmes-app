# WELMES 글로벌 B2B 플랫폼 종합 진단·최종 보고

**배포 후 갱신:** 이후 사용자의 배포 요청으로2026-10-26 운영 앱과 신규DB migration14개를 반영했다. 새 배포본 도메인 전환·기존13주문 금액/상태 보존·익명 권한 거절·운영 브라우저 smoke를 확인했다. [배포 결과와 남은 검증](RELEASE_2026-10-26.md)을 최신 상태로 사용한다. 아래의 미배포 표현은 배포 요청 이전 감사 기록이다.


**최초2026-10-19 / 후속2026-10-26, Asia/Tokyo.** 원문의 사업·기술·보안·상품·무역·UX·SEO 검토를 수행하고, 확인한 거래 장애를 로컬 구현과 테스트로 보완했다. **로컬 개선 완료 범위와 운영 거래 가능 여부를 구분한다. 운영 배포·실제 국제 B2B 거래 준비 완료 판정은 보류한다.**

운영 배포·DB/상품/고객/주문 변경, 실결제·실환불·고객 알림·메일, 유료서비스, 약관·확정 상업조건 변경은 하지 않았다. 운영 상품은 소유자 인증으로 읽기 전용 확인했다. 기존 미커밋 작업을 보존했으며 전체 dirty diff를 이번 변경으로 간주하지 않는다.

## 2026-10-26 후속 작업의 현재 위치

원문 PHASE 1~6의 조사와 핵심 개선, PHASE 7의 로컬 검증, PHASE 8의 위험·migration·롤백 계획과 운영 체크리스트까지 진행했다. 모든 세부 기능이나 사업 사실이 검증됐다는 뜻은 아니다. 추가로 공급 증빙/복수 offer·MOQ, 부분출하/배송/반품 원장, 상품/목적국 검토와 거래 지표를 구현했다. 앞선10/25에는 계정 정지·이전 상태 복원과 서버 차단, 관리자 운영 확인, 결제 생성 응답 유실 복구, 추가 경로 분리·실패 복구와 의존성 패치를 구현했다. [27개 절별 진행표](PROGRESS_2026-10-26.md)에서 완료 범위와 남은 일을 구분한다.

현재 의존성 advisory는 전체·production 모두 0건이다. 같은 SQL 사용자 식별로 정지 직후 신규 거래 차단을 확인했으나 실제 Auth JWT를 폐기한 것은 아니다. 연결 설정은 LIVE 결제, 격리 여부가 확인되지 않은 호스팅 DB, 미확인 테스트 수신자이므로 외부 쓰기 시험을 실행하지 않았다. 운영 배포·DB 적용과 실제 공급·운임·법률 확인도 미완료다.

## 1. WELMES 종합 진단

제조사가 아닌 일본 상품의 해외 사업자 도매·조달 모델로 분석했다. 상품 수나 디자인보다 공급·운임·규제·거래조건의 확인과 결제/재고 예외 복구가 핵심이다. 특정 공급처의35% 조건을 공통 할인·마진으로 확대하지 않았다. 실제 인력·계약·실물재고·판매성과·수익성은 미확인이다.

## 2. 실제 구현되어 있는 기능

기존 상품/브랜드/다국어 검색, 가입·사업자 신청·심사, 승인가격·서버 quote/order·금액 snapshot, cart/wishlist, PayPal·은행정산, 공급처/PO·월CSV·tracking·문의/outbox를 유지했다. 추가로 공급 관찰/복수offer·MOQ, 부분출하/배송/반품·상품/목적국 검토·거래 지표와 정식 RFQ 개정·조건 증빙·수락·은행 대기 주문, 무역서류 검토 발행, 원자 부분입고, 환불/분쟁 원장·대사·hold, 현재조건 재주문을 구현했다. 소스 존재를 실제 제공자/운영 적용의 성공과 같다고 보고하지 않는다.

현재 정적 inventory는 경로선언37개(catch-all 포함), Vercel API10개, migration72개, 테이블명71·view7·함수명137개다. 내부helper/trigger와 과거선언을 포함하므로 실제 운영 schema/RPC 개수가 아니다. [inventory](evidence/2026-10-26/architecture-inventory.json).

## 3. 오류를 재현하고 수정한 기능

웹훅 raw stream·실패 재전송·주문참조 누락, 원가 snapshot 노출·분쟁 출고, 부분환불의 전액 취소/전량 재고복원, capture 불확실 예약해제와 취소paid 충돌, receipt/state/outcome 비원자성·분쟁 역순, legacy 지원/알림 권한을 로컬 재현·수정했다. SSR stack 공개·production demo fallback·허위 주문서 정보·cart focus·누락 DDL·404/FAQ·locale 초기비용도 보완했다.

과거 결함 재현 테스트는 기록으로 유지하며 최신 추가 migration에 대한 별도 검증을 수행했다. 바이어 환불상태 표시 추가 중 발생한 JSX 오류는 lint에서 탐지·수정했고 실패 증거도 보존했다. 실제 운영에서 금전 피해가 발생했다는 주장은 하지 않는다.

## 4. 추가 구현이 필요한 핵심 기능

실물·공급·예약 자료의 진위, 혼합case/샘플·공급취소·대체·반품/환불 배분 정책, 실제 국가×상품 규제/운송사 허용, 조직 역할·실제Auth 회수와 회계·비용·CAC 귀속 자료가 남는다. 공급 관찰/여러offer/일반MOQ·부분출하/반품·목적국 검토·거래 집계의 로컬 기록 기능은15~18에 추가했다. 기존 direct checkout을 RFQ로 자동 분기하는 기준도 사업자 결정이 필요하다. 이미 구현한 RFQ/서류/입고/결제원장을 미구현 목록에 중복 기록하지 않았다.

## 5. 발견한 문제 전체 요약

[등록부](ISSUE_REGISTER.md)의61개 추적ID는 기술11·보안14·상품11·사업8·무역7·UX6·SEO4다. 같은 작업을 다른 관점에서 추적하는 ID가 있어 독립 결함61건을 뜻하지 않는다. ID별 원인·영향·증거·수정·난이도·의존성·검증·현재상태를 남겼다.

[원문 전체 추적표](REQUIREMENT_COVERAGE.md)는 비어 있지 않은1,427행을1,135블록으로 보존해 누락0행을 확인한다. **행 매핑은 구현 완료율이 아니다.** 각 항목의 외부 BLOCKED·DECISION_REQUIRED·UNKNOWN을 유지한다.

## 6. P0/P1 주요 이슈

| 영역 | 로컬 조치 | 출시 전에 필요한 것 |
|---|---|---|
| 결제·환불·분쟁 | 원자 원장, 부분환불 hold, unknown 예약유지/GET·증빙대사, 취소paid/위험출고 차단 | 운영clone·실제 Sandbox·기존거래/환불/재고 대사 |
| RFQ·운임·국제조건 | 미확정 조건/증빙 발행차단, 개정수락·불변주문 | 실제 공급/운임/세무/보험/수입책임·direct 허용 기준 |
| 공급·실재고 | 원자부분입고·관찰/복수offer/MOQ·부분출하·반품원장·예외차단 | stock50 등 실제 의미·실사·가용성 만료·공급SLA |
| 무역서류 | 수락원본·HS/origin/중량/carton/당사자/증빙 gate | 실제 자료의 진위·HS/세관가치·국가별 적격성/운송사 수락 |
| 운영환경·권한 | 전체SQL 설치/거래/dump복원·역할/RLS·SQL연결browser | 실제 Supabase Auth/Storage/Edge·운영grants/JWT회수·staging/복구 |

P0는 이번 범위에서 재현하지 못했다. P0가 없다는 보장은 아니다. 모든 신규 SQL은 운영 미적용이다.

## 7. 직접 수정한 사항

1. 결제/웹훅 전송·정확금액/통화/주문 binding·환불원장·원자 분쟁·재시도·대사·보류.
2. RFQ 요청/개정·증빙확인·발행/만료·수락·고정 주문 전환, 3종 무역서류 초안/확인/발행/인쇄.
3. 원자 부분입고·idempotency·수량/공급예외; 명시 cart/reviews 스키마와 권한·작성자검증.
4. HTTP202를 완료 처리하지 않는 checkout 복구, 관리자/바이어 결제검토·환불상태, 현재조건 재주문.
5. 13locale 필요언어 로딩·요청별 SSR·실패영문복구, FAQ/404·공급확인·모바일/키보드 동선.
6. 국가 식별자249+OTHER(PH 포함), 새UI KO/JA/ZH/zh-TW 번역. 실제 국가허가/계약본문 변경 없음.
7. 주문인쇄 허위 정보/고정약속 제거, SSR오류·demo격리, 호환 보안패치·검사/CI·반복 감사도구.

## 8. 수정 코드·파일과 범위

파일별 구현·검증·배포 영향은 [CHANGELOG.md](CHANGELOG.md), SQL/서버 호환성은 [적용 계획](LOCAL_MIGRATION_ROLLOUT.md)과 [결제 계획](PAYMENT_INTEGRITY_ROLLOUT.md)에 있다. 새 migration20261105~18은 로컬에서만 실행했다. 기존 전체 dirty tree를 reset/stash/폐기하지 않았다. 실제 상품 단가·원가·재고·고객·주문·세율·법률/확정계약은 변경하지 않았다.

## 9. 테스트 결과

<!--final-validation-->
| 검사 | 최종 결과 | 근거·범위 |
|---|---:|---|
| lint·API타입·client/SSR/catalog build | PASS | verify-complete exit0, 마지막 감사도구의 좁은 lint도PASS |
| Node 단위·스키마·PGlite | **611/611 PASS** | 실패·skip0, 실제72migration·거래·원자환불·복원/권한 포함 |
| SSR HTTP | **13/13 PASS** | 언어격리·404·새 private route 직접진입·SEO/캐시 |
| 브라우저 | **87/87 PASS** | 실패·skip0, 실제SQL연결390/1440·언어·오류응답 clear·enabled analytics SSR |
| 공개 runtime | **28/28 HTTP200** | 로컬fixture·브라우저오류/가로넘침0, 익명검색→상세 |
| 의존성 advisory | **전체0 / 운영0** | 10월26일 npm audit 재조회 |

[최신 집계](evidence/2026-10-26/validation-summary.json), [전체 검사](evidence/2026-10-26/verify-complete.log), [브라우저](evidence/2026-10-26/browser-complete.log). GitHub CI/실제Auth·Sandbox·메일·국제배송의 성공 결과가 아니다.
<!--final-validation-end-->

전체SQL 테스트는 실제 pgcrypto/pg_trgm과 Auth/Storage 모사 기반으로 baseline→foundation→모든72migration을 설치한다. 하나의 DB에서 신청/승인→가격권한→RFQ/은행정산/출고/서류, 별도 PayPal mock검증→웹훅/부분·전액환불→전체dump/새DB복원→replay/IDOR를 실행한다. 브라우저는 실제 RFQ/서류 SQL을 연결해390/1440px와 언어전환 주문을 검증한다. 인증 UI·외부 제공자는 fixture/mock이며 실제 이메일/Sandbox/물류는 BLOCKED다. [A–O 상세](B2B_WORKFLOW_AUDIT.md).

## 10. 상품 데이터 검증 결과

공개 저장본5,990행·60source bucket·hash/ID와 운영 products_admin5,990행 전체를 대조했다. 10월25일 운영 읽기는15요청·6,833,426bytes, 상한30요청/16MiB였다. 원시 가격·공급원가·인증값은 저장하지 않았다.

| 결과 | 전체 진단 |
|---|---:|
| JAN 누락 | 229행(3.82%) |
| 동일 JAN | 17그룹·34행, 자동 병합 안 함 |
| 설명 누락 | 23행 |
| 동일 정규화 이름 / P＆G·P&G 표기 후보 | 201그룹434행 / 152행 (공개본) |
| 운영 active / stock50 | 5,985 / 5,454행 |
| 공급원가 기록·시각 존재 | 각각5,935행, 계약가격 진위 보장 아님 |
| 로컬 이미지 파일 누락 / cache ID/hash 불일치 | 0 / 0 |

문제ID·수동검증·재발방지와 가격숫자/옵션 구조 검사는 [상품 감사](PRODUCT_DATA_AUDIT.md), [운영 읽기 증거](evidence/2026-10-25/live-product-readonly.json)에 있다. 원격이미지 HTTP 전수/시각일치·원산지/성분/기한/허가·실물재고/중량·MOQ/가격의 제조사·계약 진위는 UNKNOWN이다. 추정값 생성·대량 수정은 하지 않았다.

## 11. 보안 점검 결과

서버 가격·승인/타인격리·관리자 위장·공급가비노출·환불/분쟁·출고hold·웹훅·세션복구의 로컬 회귀를 보강했다. 실제 운영 grants/Storage·정지JWT/백업·전체Git secret 이력검사는 별도다. 10월19일의 운영 의존성 advisory는3→0이었고, 오늘재조회4건을호환패치해전체·production모두0건이다. [오늘후속](PERFORMANCE_DEPENDENCY_FOLLOWUP.md). 보안패치가 코드 전체의 안전 인증은 아니다. [보안 감사](SECURITY_AUDIT.md).

## 12. 성능·SEO 점검 결과

언어별 분할과 생산 inspector 제거를 적용했다. 10/19 locale분리 기준의 HTML 초기JS raw는1,826,987→1,319,240bytes였고,10/25 후속 같은조건 기준은1,315,138→1,044,671bytes였다. 10/26 최종build의 HTML entry/modulepreload JS 합계는1,050,063bytes다. 서로 다른 변경 집합/언어 추가전송과 구분하며 단독 인과효과나 현지망 개선으로 주장하지 않는다. 최신 build값은 [집계](evidence/2026-10-26/validation-summary.json), 전후 조건은 [성능 후속](PERFORMANCE_DEPENDENCY_FOLLOWUP.md)에 있다.

느린망 단일 LCP후보는4초대로 목표 미달이며 field INP/표준CLS p75·국가망·실제DB p95/cache HIT·검색→매출 성과는 미측정이다. 합성1만/3만/10만행 대체검색과 요청별 관련도 점수 계산 개선은 [규모실험](CATALOG_SCALE_LOCAL.md)에 기록했다. canonical/hreflang/robots/sitemap/구조화자료·동시언어 SSR·복구를 검증했으나 실제 검색성과를 만들었다고 주장하지 않는다.

## 13. UX/UI 개선 결과

기존 브랜드와 디자인을 유지했다. cart dialog/focus/Escape/복귀·주문서 모바일/print·locale FAQ/404·현재조건재주문·결제확인복구·공급확인 안내, 새거래 화면/계정 진입을 추가했다. 390/1440px·13locale 로딩·4주요언어 새UI를 확인했다. 전체WCAG/스크린리더 인증·모든기기/실제provider 거래 완료와 구분한다. [UX 감사](UX_UI_AUDIT.md).

## 14. B2B 거래 프로세스 개선 결과

기존 직접주문 + 수동 확인형 RFQ를 함께 제공한다. RFQ는 운임/세금0도 증빙확인이 필요하고 Incoterms2020·지정장소·수출자/수입자·명시은행결제·납기·관세부담·보험·규제 확인을 개정별로 수락한다. 현재 범위는JPY은행대기주문이며 PayPal견적으로 임의 전환하지 않는다. 실제 조건/공급·수입허용의 사실을 코드가 자동 인증하지 않는다.

## 15. 관리자 운영 효율화 결과

견적 개정·조건검토·발행, 문서 검토발행, 결제hold/증빙대사·환불/분쟁 상태, 원자부분입고·공급예외를 기존 심사/입금/tracking/발주/정산/문의에 연결했다. 실제 건당 시간·SLA·처리량 개선은 미측정이다. 복수offer·부분출하/반품과 거래 지표 화면을 추가했다. 조직역할·실제 자료·회계 순매출/마진과 운영 인수는 미완료다.

## 16. 배포 전 필수 확인 사항

운영 schema/grants/이력·보호백업을 확보하고 비식별 clone에서 backfill·lock·금액/예약보존·실제플랫폼·Sandbox/메일테스트·JWT/Storage를 확인해야 한다. 새RPC 없는 DB는 결제503이므로 DB/API를 따로 무검토 배포하지 않는다. 동일 artifact staging→검토→승인된 운영 적용과 rollback 담당자를 정한다. [수용15기준·출시 gate](PRODUCTION_READINESS.md).

## 17. 아직 해결하지 못한 문제

실물/공급가용성 사실과 direct허용 기준, 확정운임·규제/운송사·법인/약관/FAQ 승인, 공급취소/대체·혼합구매·반품/환불 정책, 실제Auth회수·조직권한·회계/CAC 자료, 실제 외부연동·운영clone/복구·field성능이 남는다. 새 기록 기능과 실제 사실 검증의 차이는 [잔여 실행표](REMAINING_ACTIONS_2026-10-26.md)에 있다. 미완료를 완료 처리하지 않았다.

## 18. 사업자 결정이 필요한 정책

공급확정/유효기간·MOQ/case·샘플/혼합규칙, 계약성립/결제시점·direct/RFQ 분기, 운임/Incoterms/책임·보험/관세·취소/반품·부분환불/재출고, 국가별 증빙·보관·계정정지·지원언어/SLA, 회사·법률 승인본, 회계/마진/CAC 정의다. 일본·한국·대만·필리핀·싱가포르의 공식자료 검토는 [무역 보고](INTERNATIONAL_TRADE_REVIEW.md)에 있으며 상품별 법적 허용 판정은 아니다.

## 19. 향후 개발 로드맵

이미 구현한 결제/원장·RFQ/서류·입고·locale/UX를 운영clone/Sandbox에서 인수검증한다. 실제 공급·운임·규제·계약 기준을 확정해 direct허용과 확인형 RFQ 운영을 정하고, 상품검수·가용성/여러offer·부분출하/반품·계정/역할·회계/퍼널을 이어간다. 이후 field성능·검색전환과 운영대사/SLA를 실측한다. 신규SaaS나 전면재작성 없이 현행기반을 우선한다. 난이도/의존성은 [로드맵](IMPLEMENTATION_ROADMAP.md).

## 20. 실제 거래 가능 수준에 대한 최종 평가

**상품 발견·가입·승인가격·주문에 더해 RFQ조건확정·수락·문서·결제예외복구의 로컬 기반을 구현·검증했다. 실제 공급·국제운임·규제/계약과 운영 외부연동·복구 검증은 미완료다.** 따라서 국제 B2B 거래 전 과정을 안정 운영할 수 있다고 인증하지 않는다. 원문의 금지범위를 지키며 로컬에서 가능한 개선과 검증을 수행했고, 실제 운영 적용은 별도 증빙·검토·승인이 필요하다.

## 요청된 한국어 보고서 13종

[종합](EXECUTIVE_SUMMARY.md) · [사업](BUSINESS_AUDIT.md) · [기술](TECHNICAL_AUDIT.md) · [보안](SECURITY_AUDIT.md) · [상품](PRODUCT_DATA_AUDIT.md) · [B2B](B2B_WORKFLOW_AUDIT.md) · [UX](UX_UI_AUDIT.md) · [국제무역](INTERNATIONAL_TRADE_REVIEW.md) · [SEO/성능](SEO_PERFORMANCE_AUDIT.md) · [이슈](ISSUE_REGISTER.md) · [로드맵](IMPLEMENTATION_ROADMAP.md) · [변경내역](CHANGELOG.md) · [운영준비도](PRODUCTION_READINESS.md)

추가 합성1만/3만/10만행의대체검색전후측정과32개결과정확일치대조는[규모실험](CATALOG_SCALE_LOCAL.md)에있다. 10만행 검색14.6초는목표미달이며현재6천규모의속도개선은입증하지못했다. 전체Git/현재text/clientbuild의설정된비밀값및인식패턴검사범위에서는일치0개였고, 미지의과거키·제공자유효성검사를대체하지않는다.
