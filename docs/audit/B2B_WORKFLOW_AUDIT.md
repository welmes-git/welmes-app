# B2B 구매·운영 흐름 감사

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


## 2026-10-25 최신 판정

기존RFQ/입고/서류에 계정정지/복원·운영확인·PayPal생성응답유실복구를추가했다. 순수조회→기존승인/정산 재개를구분하며과거주문/지원접근을보존한다. 실제외부서비스는LIVE설정/격리미확인으로시험하지않았다. [27개절별 진행표](PROGRESS_2026-10-25.md). 아래의10/19수치·발견상태는당시기록이며현재미완료판정은오늘진행표와등록부를기준으로한다.

2026-10-19 JST. 아래 PASS는 명시한 **격리 SQL·가상 인증·브라우저·제공자 mock 범위**다. 실제 Supabase Auth 이메일·PayPal Sandbox·은행 송금·운송·운영 배포의 성공과 구분한다. 운영 회원·주문·결제·재고·메일은 생성하거나 변경하지 않았다. 최초 조사와 발견한 결함은 [수정 전 기록](evidence/b2b-initial-findings.md)에 보존했다.

## 구현된 두 주문 경로

```mermaid
flowchart TD
 A[상품 탐색·검색] --> B[이메일 가입·사업자 신청]
 B --> C[관리자 심사·승인]
 C --> D[승인 가격·구매단위·cart]
 D --> E[직접 checkout: 서버 재가격]
 E --> F[주문·금액/세금/환율 snapshot]
 F --> G[PayPal binding·capture 대사 또는 은행 정산]
 D --> H[정식 RFQ 요청]
 H --> I[관리자 공급·운임·규제·세금·결제 증빙]
 I --> J[개정 견적 발행·만료]
 J --> K[바이어 해당 개정 수락]
 K --> L[주소·옵션·가용수량 재검증]
 L --> M[고정 JPY·은행 대기 주문]
 M --> N[관리자 실제 입금 정산]
 G --> O[발주·원자 부분입고·출고 검토]
 N --> O
 M --> P[수락 원본으로 무역서류 검토 발행]
 O --> Q[배송 정보·회원 이력·지원·현재조건 재주문]
```

RFQ의 명시된 범위는 **JPY + bank_transfer**다. PayPal로 임의 전환하지 않는다. 기존 직접 checkout은 유지하며 현재 조건·운임·공급·수입 적격성이 실제로 확정됐다는 사업 증거는 별도로 필요하다. 세금 계산이 통과했다는 사실은 세무 적합성 승인과 다르다.

## 기능별 결과

| 업무 | 구현·확인 내용 | 남은 제한 |
|---|---|---|
| 가입·인증·신청 | 이메일 대기/재전송/재개·증빙·동의·보완·심사 lifecycle, 국가 식별자 ISO249+OTHER(PH 포함) | 실제 메일 링크·Storage·등록부 진위·스팸 운영설정·retention 미검증. 코드 추가는 국가별 판매허가 아님 |
| 사업자 권한 | pending/approved/rejected + application_state; 서버 가격·주문 승인/자기승격 차단·타인격리 | 정지/이전상태복원은 추가구현. 회사 중복 정책·실제 JWT 회수·세분 역할은 정책/실환경 검토 |
| cart/가격 | 명시 cart_items foundation·본인/승인 RLS·서버 quote·양의 정수·세트 옵션·현재가격·snapshot, modal 키보드 | 일반 상품별 MOQ/혼합case 규칙은 사업 정의 필요. set 단위와 독립 MOQ를 같다고 취급하지 않음 |
| RFQ | /quotations + /admin/quotations. key 재시도/충돌, draft 비공개, CAS 개정, 발행·만료·수락/거절, 불변 견적, 중복 없는 주문 전환 | 실제 합의·증빙 내용의 진위, 모든 기존 direct 주문의 자동 RFQ 분기는 미구현/정책 필요 |
| 거래 조건 | 운임·세금0도 confirmed/evidence 필수; Incoterm/2020/지정장소·수출자/수입자·은행조건·납기·관세부담·보험 명시 | 표준 코드를 저장하는 것과 책임의 법적 적합성·운송사 수락을 구분 |
| 주문 전환 | 본인·승인·수락개정·유효기간·현재active·동일 옵션/포장·가용수량 row lock, 공급참조/금액·buyer/조건 freeze | 실제 실물재고/공급배정·규제 승인 미확인; 기존 표시stock은 증빙 아님 |
| 결제 복구 | provider order binding·capture 시작 원자 guard·GET 재조회·unknown 예약 유지·review hold·취소paid 차단·증빙대사 | 실제 Sandbox, 다중 리전 경합·제공자 서명/재전송·회계 정산 검증 필요 |
| UI 결제 | HTTP202 미완료 처리, cart/주문 보존·기존 결제 재확인·동일탭 새로고침 복구·관리자 hold/대사 | 생성 응답을 ids 수신 전에 잃는 경우·다중탭/기기·실제 PayPal popup 전체는 추가 환경 검증 |
| 환불·분쟁 | refund ID/완료액/통화 원장, 부분환불 hold·재고 유지, 누계 전액만 미출고 예약 반환, 원자 event/outcome·분쟁ID/time·복원 replay | 부분 수량/반품배분·종결 후 재출고는 사업 결정. 발송 후 실물재고 자동 복원 안 함 |
| 공급·입고 | paused/미매핑 공급 예외 차단, 수량검증·idempotency·원자 부분입고, 입고원장·품목·PO 상태 함께 처리. 상품 판매재고는 자동 가산하지 않음 | 다수 공급 offer·계약 변경·실물/공급/예약/입고 원장 운영·부분출하·반품/공급취소 업무는 별도 |
| 무역서류 | /trade-documents + /admin/trade-documents. 수락 snapshot 기반 proforma/commercial invoice/packing list, 증빙 gate·불변 개정·본인 issued만 열람·인쇄 | HS/origin/중량·세관가치·당사자 사실/서류적격성과 전문가 확인, 실제 제출/배송 미실행 |
| 이력·재주문 | 현재active·가격·정확옵션/포장·stock·전체cart server quote 재검증 후만 추가, 하나라도 불가하면 부분추가 없음 | 목적국 규제/운임·수익성 검증을 재주문이 대신하지 않음 |
| 관리자·정산 | 심사/보완·입금·CAS 출하·tracking·RFQ·문서·hold·발주/월CSV·문의·outbox 유지 | 고정 소비세/월정산은 기존 구현값이며 세무·은행 계약으로 인증하지 않음. 조직 책임/처리시간·최소권한 추가 검토 |

입고는 판매재고를 자동 늘리지 않는다. 주문에 이미 예약된 조달품인지 자유 판매재고인지 확인되지 않았기 때문이다. 입고원장과 PO/품목 상태만 원자 갱신하며, 재고 배정·실사·예약가능량 정책은 별도 운영 결정이다.

## A–O 테스트 결과

| 시나리오 | 결과 | 실제 증거와 한계 |
|---|---|---|
| A 비회원→검색→상세 | PASS_LOCAL | 390/1440 실제 링크 클릭·h1, [public runtime](evidence/public-runtime.log). 모든 실제 SKU 구매성공 아님 |
| B 신규가입→이메일확인→사업신청 | PASS_MOCK/SQL, BLOCKED_EXTERNAL | 가입 browser와 전체SQL save_member_application·EMAIL_NOT_VERIFIED·증빙/동의/lifecycle. 실제 인증메일 미발송 |
| C 관리자 로그인→승인 | PASS_LOCAL_PARTS, BLOCKED_EXTERNAL | 가상 인증 UI, 전체SQL 관리자승인·일반회원거절. 실제 관리자 세션·권한회수는 미검증 |
| D 승인회원 도매가 | PASS_SQL/UI | 최신 전체SQL product_prices_approved 역할·승인카탈로그 UI fixture |
| E 미승인 가격·주문차단 | PASS_SQL | pending/anon·승인회수 시 가격 0행, place_order 거절; 운영 모든API 우회검증은 아님 |
| F 상품→수량→cart | PASS_LOCAL_PARTS | cart dialog/quote/sync와 실제 cart DDL의 owner/approval/quantity·복원, RFQ는 저장된cart context 사용. 실세션 다기기 통합 미검증 |
| G MOQ·구매단위 오류 | PASS_BOUNDARIES / NOT_IMPLEMENTED_GENERIC_MOQ | 양의 정수·상한·정확옵션/포장·재고 부족 거절. 독립 MOQ 정책 모델은 미정 |
| H RFQ→관리자 검토→견적 확인 | PASS_LOCAL_E2E | 실제 신규 SQL을 브라우저 RPC로 연결한 요청→draft 비노출→issue→수락→주문. [상업 여정](evidence/continuation/commercial-browser.log) |
| I 주문→결제테스트→상태 | PASS_LOCAL, BLOCKED_PROVIDER | 전체최신SQL의 은행정산→출고, 별도 PayPal verify/mock·웹훅완료/중복·환불과 API transport. 실 Sandbox 미실행 |
| J 품절/공급확인 | PASS_STOCK_GUARD / PARTIAL_SUPPLY | 재고부족·inactive·옵션변경 atomic rollback, 확인안내·RFQ증빙·paused 예외. 실공급/가용성 정책 UNKNOWN |
| K 통화·가격 조작 | PASS_LOCAL | 위조 클라이언트금액 무시·exact charge/currency/custom_id·결제binding·초과/오류환불 rollback |
| L 타인 주문정보 | PASS_SQL | 최신전체 DB 주문/order_items/RFQ/문서/환불 역할·IDOR, dump 복원 후 다시검사. 운영권한 사본은 아님 |
| M 모바일 구매 여정 | PASS_LOCAL_RFQ / BLOCKED_LIVE | 390px에서 RFQ요청→관리자검토→수락→주문→문서 전체 실행, cart/결제복구/인쇄 별도. 실제 provider/배송 제외 |
| N 언어전환 후 주문 | PASS_LOCAL | RFQ 수락 후 한국어 전환→주소·주문, 문서 KO/JA/ZH/zh-TW 표시·13locale public SSR/로딩/실패 fallback. 모든 언어 실결제 완료 아님 |
| O 실패·만료·API복구 | PASS_LOCAL_CASES / BLOCKED_EXTERNAL | capture 응답유실 GET복구·unknown202/cart보존·기존결제재확인·웹훅실패 rollback·조회재시도·recovery만료·dump/replay. 실제 제공자/세션 장애 전과정 미검증 |

최신 실행의 정본은 [verify](evidence/continuation/verify.log), [browser](evidence/continuation/browser.log)다. `tests/full-schema-install.test.mjs`는 baseline+foundation+모든65migration을 순서대로 설치해 위 핵심 SQL 흐름을 하나의 DB에서 실행하고 전체 gzip dump→새 PGlite 복원 후 replay/IDOR를 재검증한다. Auth/Storage 플랫폼을 명시적으로 모사하고 허용한 local grant를 사용한다. `tests/commercial-workflow.browser.mjs`는 신규 RFQ/서류 SQL을 실제 실행하며 인증 UI는 fixture다. 각자 한계를 숨겨 “전체 운영 E2E PASS”로 합치지 않는다.

## 직접 주문과 RFQ의 운영 결정

확정된 소규모 표준 거래에는 기존 direct, 대량·공급/운임·수입 제한·협상에는 수동 확정형 RFQ를 사용할 수 있는 Hybrid 기반을 구현했다. 실제 어느 SKU/국가/금액을 어떤 경로로 보낼지, 계약성립·결제시점·MOQ·보험·취소·반품·부분출하·대체공급은 사업자가 정해야 한다. 기존 상업조건을 일괄 변경하거나 특정 공급처35%를 공통 마진으로 적용하지 않았다. [최종 출시 gate](PRODUCTION_READINESS.md), [무역 검토](INTERNATIONAL_TRADE_REVIEW.md).
