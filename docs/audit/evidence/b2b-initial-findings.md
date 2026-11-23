원래 docs/audit/B2B_WORKFLOW_AUDIT.md에 있던 최초 조사 기록. 상대 링크만 사본 위치에 맞췄으며 현행 상태는 상위 보고서가 기준이다.

# B2B 구매·운영 흐름 감사

검토일: 2026-10-19 (Asia/Tokyo). 현재 로컬 소스와 mock/PGlite 실행에 한정한다. 아래 `PARTIAL`은 화면 또는 함수가 존재한다는 뜻이며 운영에서 성공했다는 뜻이 아니다. `VERIFIED`는 명시된 하위 테스트 범위만 가리킨다. 운영 DB·회원·주문·메일·결제는 생성·변경하지 않았다.

## 현재 데이터 흐름

```mermaid
flowchart TD
    A[공개 목록 · 브랜드 · 검색] --> B[상품 상세]
    B --> C[이메일 계정 생성 · 확인]
    C --> D[사업정보 · 증빙 · 동의 제출]
    D --> E[관리자 심사 · 보완 · 승인/거절]
    E --> F[승인회원 카탈로그 · 세트 수량]
    F --> G[서버 장바구니 · quote_order]
    G --> H[배송지 · 서버 가격/세금 재계산]
    H --> I[place_order · 가격/환율 스냅샷 · 재고 차감]
    I --> J[은행송금 대사 또는 PayPal create/capture]
    J --> K[관리자 주문/발주/출하 · tracking]
    K --> L[회원 주문이력 · 주문기록 인쇄]
    B --> M[비회원/회원 상품·운임·견적 문의]
    M --> N[관리자 배정 · 답변 · 내부 견적 초안]
    N -. 수락·주문 전환 미구현 .-> I
```

운송비·수입 적격성·공급확인은 위 주문 생성 이전에 반드시 해결되었다고 볼 수 없다. 서버의 `quote_order`는 **현재 장바구니 가격을 계산하는 read-only RPC**이며, 영업 담당자가 거래조건을 작성·발송하고 바이어가 수락하는 상업 견적서와 다르다.

## 가입·사업자 승인

| 점검 항목 | 현재 구현·근거 | 판정·남은 검증 |
|---|---|---|
| 이메일 계정/인증 | `db.signUp`, resend, Supabase auth; Register 이메일 대기·재개 UI | PARTIAL. 로컬 신청 lifecycle의 EMAIL_NOT_VERIFIED 거부 VERIFIED. 실제 메일 delivery·확인 링크는 BLOCKED |
| 로그인·비밀번호 재설정 | Login, ResetPassword, authFlow/passwordRecovery, returnTo | PARTIAL. 실제 recovery token·실패·만료 환경 검증 필요 |
| OAuth | 검토한 auth는 `signInWithPassword`, `signUp` | MISSING. 필수 도입으로 권하지 않음 |
| 회사명·국가·담당자·연락처 | Register에서 회사명·국가·담당자·국제전화·등록번호 필요 | 형식검증 helper VERIFIED. 법인 실재성 검증과 동일하지 않음 |
| 주소 | 가입 때 optional, 배송단계 회사/수취인/전화/상세주소/시/우편번호/국가 필요 | PARTIAL. 가입 마찰은 낮추나 실제 청구·수입자 주소는 별도 판단 |
| 국가별 식별자 | KR10/JP13/TW8/CN18/US9 형식, 나머지 범용문자 | 형식 일부 VERIFIED; 체크섬·정부등록 조회 아님. PH는 OTHER |
| 증빙 | PDF/JPEG/PNG/WebP, 5MB; 저장경로·소유권·객체존재·동의검증 | helper/PGlite VERIFIED. 업로드 production storage 설정·악성파일 운영검사는 별도 |
| 웹사이트·사업유형·판매채널·희망상품·예상구매액 | BusinessApplication에 없음 | MISSING. 모두 필수로 추가하지 말고 적격 lead 후속 질문 후보로 평가 |
| 관리자 보완·승인·거절 | `request_member_changes`, `review_member_application`, member mail outbox·delivery | lifecycle PGlite VERIFIED. 실제 관리자 UI→권한갱신→메일 수신 E2E는 BLOCKED |
| 보류·정지 | pending+application_state로 draft/submitted/changes_requested 표현 | 부분 지원. 독립 suspended 상태·사유·회복 모델 MISSING |
| 중복 신청 | auth_id/email unique, APPLICATION_ALREADY_SUBMITTED, consent/application revision | PGlite 중복 제출거부 VERIFIED. 회사 중복 계정 정책·계정 합병 미정 |
| 스팸 | Supabase 및 서버 validation·파일제한 존재 | 실제 signup rate/CAPTCHA·abuse 운영설정 미검증. 미도입 SaaS를 가정하지 않음 |
| 개인정보 | consent version, 인증증빙 private path, analytics opt-in·DNT/GPC | 해당 로컬 검증 일부 VERIFIED; 실제 retention·위탁·권리행사 공지는 draft |

현재 상태는 `members.status = pending | approved | rejected`, `application_state = draft | submitted | changes_requested`, 이메일 확인은 auth.users 필드로 나뉜다. 제안된 `PENDING_EMAIL_VERIFICATION` 등 새 enum을 무조건 덮어쓰지 않았다. 이 조합에서 명확한 사용자 상태를 파생하고 필요한 정지·재심사만 호환성 있게 설계하는 편이 안전하다.

프런트 `ProtectedRoute requireApproved`만으로 권한을 결론내리지 않았다. 최신 quote_order는 `catalog_can_see_prices()`를 확인하고 place_order는 auth.uid 기반 member의 approved를 확인한다. 인증·권한·IDOR 전체 결과는 SECURITY_AUDIT를 참조한다. 이번 문서는 실제 운영 RLS 적용 상태를 확인하지 못했다.

## 장바구니·가격·주문 기능

| 업무 | 근거와 현재 상태 | 다음 gate |
|---|---|---|
| 상품/세트/수량 선택 | ProductDetail `unitsPerSet`, 세트 금액·개당 참고금액·총개수; 서버 `_price_order` 양의 수량·존재·active·옵션 검증 | 일반 MOQ/주문배수 정책은 BIZ-008 |
| cart persistence | member cart RPC·cartSync, 승인회원 소유와 저장오류 처리 | cart-sync helper/PGlite 일부 VERIFIED, 다기기 실세션은 BLOCKED |
| 가격 재검증 | cartQuoteMatches가 product/option/quantity 일치·금액 유한성 검증; quote 변경시 갱신 | cart-quote 4개 하위 테스트 VERIFIED. 네트워크 응답 실패 후 stale quote와 실제 결제 차이 검증 필요 |
| 단가 체계 | original/reference와 wholesale, set.price, supplier/source cost 분리; SMILY 전용 volume/test rule 있음 | 전브랜드 tier/negotiated price로 일반화하지 않음 |
| 세금·통화 | DB tax_rules JP10%/그 외0% seed, base JPY·server FX·charge snapshot | 계산구현은 확인했으나 세무 적합성 승인 아님; 목적국만으로 면세 확정 위험 TRADE-007 |
| 재고 | place_order 트랜잭션의 row lock·INSUFFICIENT_STOCK·차감 | supplier stock/unknown/reserved/incoming/ATP 별도표현 부족 |
| 상업 RFQ | 문의 주제 quote와 제품·수량·JAN·국가·기한 context, 관리자 금액/통화 draft | revision·발송·바이어 수락·유효기간·라인별 확정·order linkage MISSING |
| Proforma invoice | order email 문구는 추후 발송을 안내 | **생성/승인/발송 기능 MISSING**. 메일 문구는 기능 증거가 아님 |
| 주문확정 | 은행송금 direct RPC 또는 PayPal create에서 주문행 생성, 상태 pending/unpaid | 접수·계약승인·결제성공을 분리하는 운영 시점 결정 필요 |
| 주문 스냅샷 | order_items product_snapshot/set_option, subtotal/vat/total, charge/FX/tax/shipping/incoterms | 고객 bill-to는 현재 회원자료를 인쇄하므로 주문시점 완전 불변 스냅샷 아님 |
| 중복 방지 | member+idempotency key·PayPal request identifiers·webhook receipt 존재 | 프로세스 재시작·다중탭·timeout·동시요청 전체 staging 검증 필요 |
| 취소·환불 | unpaid cancel/expire, paid cancellation 거부·refund webhook·capture mismatch 보상 코드 | **SEC-006/007 로컬 SQL FAIL 확인**: 부분환불→전액취소/전량재고복원, 취소행→paid 재고 미예약. buyer self cancellation·partial refund UI도 미완 |
| 부분공급·출하 | PO qtyReceived, tracking·상태 존재 | 주문 line별 partial fulfillment·shipment package와 refund 배분 MISSING |
| 배송·이력 | 관리자 tracking 입력, account status/search/print | 실제 carrier 연동·배송완료 reconciliation·통관지연 timeline 미검증 |
| 재주문 | wishlist·이력 조회 있음 | 별도 reorder MISSING. 과거가격 아닌 새 server quote 필수 |

## 결제·정산

은행송금은 주문시 청구통화·금액·server FX·기한을 기록하고 관리자가 받은 금액·통화·참조로 대사하는 구조다. 코드상 wire 기한은 7일이며, 이것은 현재 구현된 상수이지 검증된 공통 신용조건이 아니다. 이 상수·부족입금 허용정책·은행계좌를 감사 중 변경하지 않았다. 실제로 활성화된 계좌·은행계약·회계처리는 운영자 확인이 필요하다.

PayPal은 브라우저가 가격을 넘기는 대신 `api/paypal.ts`에서 서버 주문을 만들고 캡처 금액·통화·custom order ID를 대조한다. 불일치 보상 refund와 review 상태, webhook signature/중복처리 및 실패상태 코드가 있다. client ID가 없으면 PayPal UI를 숨긴다. 이 존재가 실제 sandbox 설정·webhook 도달·수취 성공을 입증하지 않는다.

결제 완료→DB 기록 실패, capture 결과 불명→다시 capture, webhook 역순·중복, 송금기한 만료 직전 입금, 부분환불·차지백·환차손, 물류비 별도 청구의 회계 시나리오를 **test DB와 PayPal sandbox**에서 검증해야 한다. 실제 자금 이동 테스트는 하지 않았다.

별도 보안 감사가 실제 SQL을 로컬 실행하여 **100 JPY 주문에 1 JPY 환불을 전달해도 refunded/cancelled와 전량 재고복원**, **failed/cancelled 주문을 같은 금액으로 paid 전환하면서 재고 미예약**하는 결함을 확인했다. SEC-006/007은 OPEN이며 주문·결제 무결성 출시 gate다. 이것은 실제 PayPal 장애를 발생시킨 실험이 아니라 소스와 SQL 상태전이의 재현이다. [보안 감사](../SECURITY_AUDIT.md), [실행 JSON](payment-integrity-edge-cases.json).

## 운영자 업무 적합성

| 업무 | 현재 코드 | 운영 공백 |
|---|---|---|
| 상품 | 등록·수정·bulk status·중복/이름·SEO 검수 queue | 규제/공급확인·원산지/중량/기한을 함께 검수하는 완전한 상품 master 부족 |
| 바이어 | 신청·증빙·보완·승인·거절·국가/검색·추가정보요청·메일실패 | suspend/reinstate·역할별 승인/민감정보 접근·회사중복 정책 |
| 주문 | pagination·상태전이 CAS·입금·tracking·상세 review·이벤트 | 주문조건 최종승인·견적 revision·commercial invoice·packing list |
| 공급 | suppliers·product_supply·PO draft/sent/accepted/received/cancelled·월별 집계/CSV | `src/lib/settlement.ts:buildSettlement`가 JST received월·입고수량×원가와 고정10% 세액을 집계, `AdminSupply.tsx:SettlementTab`이 CSV 생성. 실제 이체·정산완료 원장·회계정확성 검증 아님. 공급처 stock·납기·대체 source·부분입고와 buyer 약속 연결도 부족 |
| 문의 | guest/member, 담당배정·상태·내부메모·SLA·휴지통 | 견적 발송/수락·order attribution·외부 WhatsApp/Email 대화의 공식기록 연결 |
| 분석·권한 | paid dashboard·방문집계·isAdmin·admin_order_events | 최소권한 역할, 전업무 불변 감사로그, 수익성·획득비용·리드 qualification |

실제 운영자가 한 주문을 접수→공급확인→규제확인→운임확정→견적승인→정산→발주→입고→서류→출하까지 처리하는 staging 훈련에서 건당 시간과 예외율을 측정해야 처리 가능 주문량을 말할 수 있다.

## A–O 전체 사용자 여정 검증 범위

여기서는 **전체 시나리오**를 기준으로 PASS/FAIL/BLOCKED/NOT_IMPLEMENTED를 표시한다. 통과한 unit/mock 일부를 전체 PASS로 승격하지 않는다. 다른 감사 문서의 실제 실행 증거가 추가되면 동일 조건·환경을 명시하여 갱신한다.

| 시나리오 | 이번 전체 결과 | 실제 실행된 부분·남은 부분 |
|---|---|---|
| A 비회원→검색→상품상세 | PASS(local fixture 한정) | 통합 담당이 홈·익명 검색결과→상품링크 click→상세 h1 전환을 390/1440px로 확인. [최종 JSON](performance-after.json)의 searchToDetail PASS. 실제 운영상품 전체·검색정확성 검증 아님 |
| B 신규가입→이메일인증→사업신청 | BLOCKED(실메일) / PASS(mock 하위) | member-application PGlite guard PASS. 추가 담당의 기존 가입 browser suite 12/12 PASS(브랜드 suite 포함): 이메일 대기·reload·재전송·증빙실패 재시도·4언어·승인별 가격옵션. [재검증 근거](registration-browser-analysis.md). 실제 메일 링크 E2E 미실행 |
| C 관리자 로그인→승인 | BLOCKED | PGlite ADMIN_REQUIRED·보완·승인 lifecycle 일부 PASS. 관리자 실세션·권한재갱신 미실행 |
| D 승인회원 가격 | BLOCKED | quote/cart helper와 서버 승인 guard 소스 확인. 실제 역할 세션 카탈로그 전체 미실행 |
| E 미승인 가격·주문차단 | BLOCKED | quote_order/place_order 승인조건 소스 확인; 실제 API/HTML 모든 경로 우회 검증 아님 |
| F 상품→수량→cart | BLOCKED(전체) / PASS(cart UI 하위) | cart-sync/cart-quote helper PASS; 새 cart dialog empty/items×390/1440 keyboard·quote payload/금액 4/4 PASS. 실제 상품선택→서버저장→재로딩 전체 미실행 |
| G MOQ·구매단위 오류 | NOT_IMPLEMENTED (일반 MOQ) | 세트옵션/양의 정수/상한 검증과 독립 MOQ는 구분. 일반 MOQ 정책 모델 없음 |
| H RFQ→관리자검토→바이어견적 | NOT_IMPLEMENTED | 문의·관리자 draft 일부만 존재, 발송/수락/개정 미구현 |
| I 주문→결제→상태변경 | FAIL(하위 상태전이) / BLOCKED(전체 sandbox) | 정상 helper 일부 PASS이나 SEC-006/007 actual SQL 재현 FAIL. 실결제·전체 E2E 미실행 |
| J 품절/공급확인필요 | BLOCKED / NOT_IMPLEMENTED(공급미확정) | 재고부족 guard 존재. supplier unknown/backorder 상태 전체 처리 없음 |
| K 통화·가격 조작 | BLOCKED | `checkout-payment-integrity`: 위조 요청금액 무시·통화/금액 불일치 등 PASS. 전체 HTTP+RLS+gateway 통합은 미실행 |
| L 타인 주문차단 | BLOCKED | order-print fixture의 null 응답 시 문서 미출력 PASS는 UI만 검증. 실제 DB 타인접근 거부를 입증하지 않음 |
| M 모바일 구매 전체 | BLOCKED | order-print 390px·통합 public 13routes 390px runtime/overflow PASS. cart/승인/결제 전체는 아님 |
| N 다국어 후 주문 | BLOCKED | wholesale content 각 언어 정적 검증 PASS; 언어전환→결제 전체는 아님 |
| O 실패·세션만료·API복구 | FAIL(SEC-007 상태전이) / BLOCKED(전체) | quote·인쇄조회 재시도 PASS. cancelled→paid와 예약 불일치 로컬 SQL FAIL. 실결제 timeout·세션만료 전과정 미실행 |

## 권장 거래 경로와 실행 조건

| 방식 | 적합 후보 | 주의·현재 공백 |
|---|---|---|
| Direct checkout | 공급/판매가능국/포장/운임이 확정된 표준 소규모 거래 | 현재 운임0·규제gate 부재에서 모든 주문에 확대하면 안 됨 |
| RFQ | 대량·미확인공급·다국가규제·별도운임·협상조건 | 완전한 견적 revision/수락/유효기간/가격동결이 필요 |
| Hybrid | 바이어 cart를 공통 입력으로, 확정조건 충족 여부로 분기 | 추천 검토안. 실제 계약성립·결제시점 정책 확정 전 자동 분기·강제정책을 넣지 않음 |

작은 첫 구현 후보는 기존 문의와 상품 context를 보존한 RFQ 관계 모델 및 견적 승인 checklist다. 실제 거래조건·세율·MOQ·마진·수입책임·운송사를 임의로 채우는 작업은 포함하지 않는다.

## 이번 직접 개선

`src/pages/OrderPrint.tsx`에서 실제 계약 증거가 없는 서울주소·번호·도메인·VAT10%·30일 지급·7일 반품·소유권/무서명 법적효력 문구를 제거했다. 회사 footer에 이미 사용되는 회사명·연락처만 재사용하고, 저장된 세액·운임·청구통화·due timestamp를 표시한다. 별도 상업송장/packing list가 아니라 주문기록이라고 구분한다. 기존 주문 DB·법률정책·결제기한은 수정하지 않았다.

`tests/order-print.browser.mjs` 3/3 PASS, [로그](order-print-browser.txt). 1440px/390px 스크린샷과 print media 헤더/푸터 숨김을 검증했다. [Desktop](order-print-desktop.png), [Mobile](order-print-mobile.png). 보완된 인쇄가 완전한 무역서류·서명·법률유효성을 보장하지 않는다. 장문·다수 품목의 다중페이지 인쇄와 과거 bill-to 불변성은 후속 검증 대상이다.

추가로 `CartDrawer.tsx`에 기존 Radix Dialog primitive를 적용해 modal 이름·닫기 accessible name·focus 초기화/Tab 순환/Escape/복귀·배경 scroll lock을 보강했다. quote/가격/권한/수량 로직은 유지했다. `tests/cart-dialog.browser.mjs` empty/items×390/1440 **4/4 PASS**, [로그](cart-dialog-browser.txt). UI 승인계정은 fixture이며 실제 계정/주문은 생성하지 않았다.
