# WELMES 사업 운영 감사

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


## 2026-10-25 최신 판정

계정 거래권한 정지/이전상태복원과 운영확인·생성실패복구를 추가했다. 조직별역할·실제수익성/공급/규제/KPI는 여전히사업/증빙대상이다. [27개절별 진행표](PROGRESS_2026-10-25.md). 아래의10/19수치·발견상태는당시기록이며현재미완료판정은오늘진행표와등록부를기준으로한다.

검토일: **2026-10-19 (Asia/Tokyo)**. 대상: 현재 로컬 작업 트리. 기존 미커밋 변경을 포함한 소스·문서·로컬 fixture 테스트를 검토했다. 운영 카탈로그 5,990행은 읽기 전용 확인했으나 고객·주문·결제 장부, 실제 공급계약, 수출실적, 인력 수, 실제 고객 전환율·매출·마진을 조회하거나 변경하지 않았다. 운영 카탈로그 행수는 5,990개다. 상품별 실물 공급 가능성과 제조사 SKU 진위는 별도 검증 대상이다.

## 판단

WELMES에는 공개 상품 탐색, 사업자 신청·관리자 심사, 승인회원 가격, 장바구니, 서버 견적 계산, 은행송금·PayPal 주문 처리, 회원 주문이력, 공급처 발주 및 문의 관리 코드가 있다. 따라서 정적 카탈로그만 있는 상태는 아니다. 후속 구현에서 정식 RFQ의 조건 확인·증빙·개정·수락·은행 대기 주문 전환과 무역서류 검토 발행을 추가했다. 부분환불·unknown capture·취소/paid 충돌·원자 분쟁 처리도 추가 migration/API로 보강했다. 이는 로컬 검증이며 운영 DB에 적용하지 않았다. 실제 공급·규제·세금·운임·결제 조건이 맞다는 사업 증빙은 여전히 필요하다. “국제 B2B 거래를 전 과정 자동 처리할 수 있다”는 결론은 내릴 수 없다. [보안 감사](SECURITY_AUDIT.md)

사업 구조는 제조사가 아닌 일본 상품 B2B 판매·조달 플랫폼으로 평가했다. `src/lib/supply.ts`와 공급 pilot migration은 공급처·매입가·purchase order를 표현한다. 특정 공급처 가격비율, SMILY METHOD의 전용 가격 규칙 또는 공급 pilot을 전 상품 공통 계약·마진으로 확대하지 않았다. 등록·통관·물류 계약이 실제 체결되었다는 주장도 하지 않는다.

**표기:** `VERIFIED`는 명시된 범위에서 이번에 실제 실행한 테스트만 의미한다. `PARTIAL`은 소스가 있으나 전 과정 또는 운영 연결을 확인하지 못한 상태, `MISSING`은 검토 범위에서 기능·모델을 찾지 못한 상태다. `DECISION_REQUIRED`는 운영자 결정, `BLOCKED`는 필요한 환경·자료가 없어 검증할 수 없는 상태다. 소스 정규식 테스트와 PGlite 실행, 브라우저 fixture, 실제 운영 E2E는 서로 다르다.

## 후속 구현 상태 정정

아래 최초 조사표에서 정식 RFQ·재주문·국가 식별자·입고가 MISSING/OPEN으로 기록된 것은 수정 전 발견 상태다. 현재는 `/quotations`, `/admin/quotations`의 개정·만료·조건 증빙·수락·중복 없는 주문 전환, `/trade-documents`의 수락 조건 기반 문서, 현재 가격/옵션/재고를 다시 확인하는 재주문, PH를 포함한 국가 코드 저장, 원자 부분입고를 로컬 구현했다. 테스트와 잔여 한계는 [B2B 감사](B2B_WORKFLOW_AUDIT.md), [등록부](ISSUE_REGISTER.md), [최종 보고](EXECUTIVE_SUMMARY.md)에 반영한다. 국가 코드 추가는 수입·배송 허용, 재주문은 목적국 규제 승인, RFQ 증빙 필드는 실제 계약 확인을 뜻하지 않는다.

## 최초 조사: 실제 사업성 20문항

| # / 질문 | 현재 구현 상태·근거 | 문제점 | 사업 영향 | 개선 방향 | 기술적 해결책 | 우선순위 | 필요한 검증 |
|---|---|---|---|---|---|---|---|
| 1 해외 바이어의 신뢰 | PARTIAL. Footer 회사명·연락처, `/buying-guide`, `/terms`, `/privacy`; OrderPrint 허위 정보 제거를 fixture 검증 | 약관·개인정보는 한국어 검토 초안, 등기주소 등 미확정; FAQ 약속의 근거 없음 | 가입·선결제 신뢰, 분쟁 설명력 부족 | 법인 사실·공급 범위·개별 조건 확정 | 승인된 회사정보 source, 문서 버전·공개 상태 | P1 | 법인 자료 대조, 현지어 법률 검토, 공개 UI 대조 |
| 2 신규 가입 가능 | PARTIAL. Register 4단계, Supabase signup/resend; 신청 lifecycle PGlite VERIFIED | 실제 메일 delivery·redirect·운영 설정 미검증 | 신규 수요가 거래로 연결되지 않을 위험 | 단계별 이탈·메일 오류 관측 | 가입 시작·이메일 대기·신청 상태 구분, outbox 오류 처리 유지 | P1 검증 | 테스트 프로젝트에서 이메일 링크·재개·중복 신청 E2E |
| 3 사업자 인증의 합리성 | PARTIAL. 국가별 등록번호 형식·전화·증빙, 보완요청 | PH는 전용 business country 없이 OTHER; 업종별 대체서류·개인사업자 처리 미정 | 적격 바이어 이탈·수동 문의 증가 | 검증 강도와 가입 비용 비교 | ISO 국가와 식별번호 유형을 분리, 기존 OTHER 호환 | P2 | TW/KR/PH/SG 실제 허용 서식·대체서류 운영 검토 |
| 4 인증 이유 설명 | PARTIAL. buying guide, pending의 승인 후 혜택·진행단계 | 증빙 필수 이유·검토 SLA·최소수집 근거 운영 확인 필요 | 증빙 제출 단계 이탈 | 도매 접근 목적과 보안·처리 범위 명료화 | 기존 가입문구를 승인된 정책과 연결 | P2 | 신규 바이어 이해도·단계별 전환 측정 |
| 5 상품 발견 | PARTIAL. ProductList, brand routes, JAN/검색 taxonomy 코드 | 실제 6,000 SKU 정확도·국가별 탐색 성공 미측정 | 정확 상품·포장 선택 실패 | JAN·상품명·용량·브랜드 검색을 유지·측정 | 검색 결과와 상품 품질 검수 연계 | P1 검증 | 대표 오탈자·다국어·JAN task success, 제로결과율 |
| 6 구매 판단 정보 | PARTIAL. 설명·이미지·JAN·set, 일부 buyer facts | 구조화 성분·원산지·중량·기한·수입자료가 Product 모델에 없음 | 문의 반복·오주문·통관 지연 | 필수정보는 검증된 자료로만 보완 | 유형별 필수 필드·출처·검수시각·UNKNOWN | P1 | 전체 SKU 필수정보 검사 및 원문 대조 |
| 7 가격·단위 이해 | PARTIAL. set 가격/개당 환산/개수 표시; cart quote 검증 VERIFIED | display 통화·JPY 결제와 별도 배송비 혼동; 일반 SKU MOQ 독립모델 없음 | 예상원가·주문량 오해 | 단가·세트가·총개수·청구통화 분리 | server quote를 단일 금액 근거로 유지 | P1 | 수량·환율·옵션별 화면과 저장 주문 대조 |
| 8 국가별 구매 가능 | MISSING. country 주소선택은 있으나 SKU×국가 규제 판정 없음 | 배송지 선택이 판매·수입 허용처럼 보일 수 있음 | 결제 후 수입 불허·환불 비용 | 규제 확인 대기와 주문 가능 구별 | destination eligibility·증빙·검토 담당자·만료 | P1 | 국가·상품유형별 허용/보류/금지 matrix |
| 9 MOQ와 case pack 구분 | PARTIAL. `unitsPerSet`, SMILY case/test 옵션은 있음 | 모든 SKU의 MOQ·case multiple·재주문단위가 독립적으로 표현되지 않음 | 포장입수를 최소주문으로 잘못 안내 | 확인된 상품별 규칙만 적용 | `moq_units`, `order_multiple_units` 도입 후보; 기존 set 보존 | P1 | MOQ 미달·비배수·혼합옵션·예외 SKU SQL 테스트 |
| 10 재고 미확정 대응 | PARTIAL. active/inactive·숫자 stock, 주문시 stock 잠금 | 물리재고·공급처재고·예약·미확인·납기 구별 없음 | 확정 불가능한 상품의 결제·납기 분쟁 | `SUPPLY_CONFIRMATION_REQUIRED`를 별도 검토 | availability source/time·ATP·backorder 정책 모델 | P1 | 공급처 취소·과주문·부분입고·장기미결제 시뮬레이션 |
| 11 대량 견적 | PARTIAL. support quote topic·상품 context, 관리자 금액 초안 | 금액 초안은 바이어 발송되지 않음; revision/수락/만료/주문 전환 없음 | 대량거래가 채팅·수작업에 머묾 | RFQ부터 확정 조건까지 단계 관리 | quote header/lines/revision/acceptance/order linkage | P1 | 요청→수정→수락→중복수락→주문 스냅샷 |
| 12 주문 이후 상태 | PARTIAL. account 필터·tracking·print, admin 상태전이 | 부분출하·조달확인·통관지연 상태는 구분 안 됨 | 주문별 진척 문의·수동 조율 증가 | 구매·결제·조달·출하 상태를 별도 관리 | 이벤트 timeline과 buyer 공개 범위 | P2 | 소유권·상태전이·이벤트 중복·시각 timezone |
| 13 실제 배송비·납기 | PARTIAL. 배송문의·tracking; `_price_order` 배송비 0 | 운송계약·요율·중량·차원·확정 납기 데이터 부재 | landed cost를 모른 채 주문·결제 | 결제 전 수동확정 운임부터 구축 | `shipping_quote_status`, quote amount/currency/valid_until | P1 | 미확정 배송비 주문 승인·결제 gate 검증 |
| 14 무역조건·수입 책임 | PARTIAL. 서버 DAP 고정, duties 안내 | Incoterms version/named place, IOR/EOR, 보험·반송 책임 미정 | 비용·위험 이전 분쟁 | 주문별 계약 검토 후 조건 확정 | 규칙/판/지정장소/책임과 증빙 스냅샷 | P1 | 포워더·통관사·법률가 검토, TRADE-003 |
| 15 결제 복구 | PARTIAL. 재시도·idempotency·capture 검증·webhook·송금대사 코드; helper/PGlite 일부 VERIFIED | SEC-006/007 실제 SQL 로컬 재현: 부분환불을 전액환불로 처리, 취소행을 재고예약 없이 paid 전환 | 환불액·주문·예약재고 불일치, 재청구/출고 판단 오류 | 부분환불 원장·불확실 캡처 reconciliation 설계 먼저 | provider refund ID·누적액·통화·원자상태전이·cancelled guard | P1 미해결 | 결함 fixture 회귀+PayPal sandbox·장애삽입·webhook 재전송 |
| 16 관리자 주문처리 | PARTIAL. review·입금대사·출하 tracking·status CAS·event 로그 | 공식 견적·출하서류·부분출하/환불 작업창 미완 | 업무별 외부 문서·수동 추적 | 주문 단위 체크리스트와 책임자 | 기존 admin queue에 규제·운임·문서 상태 연결 | P1 | 운영자 staging dry run, 일반회원 API 거부 |
| 17 주문량 증가 | PARTIAL. pagination·queue·SLA 지표·상태 충돌 방지 | 실제 인력·처리시간·메일 backlog·업무한도 미측정 | 주문 누락·첫응답 지연 | 처리시간을 먼저 계측 | 담당자·SLA·aging·예외 queue·작업 이벤트 | P2 | 실제 유입량·업무시간 기반 용량 실험 |
| 18 공급처 증가 | PARTIAL. suppliers·product_supply·purchase_orders, `settlement.ts` 입고월 집계·AdminSupply CSV | supplier stock/리드타임·계약버전·다중 source 선택 미완, 정산은 실제 이체/회계검증 아님 | 공급오류·원가 재협의·발주 중복 | 공급처별 확인 책임·유효기간 | 공급처별 availability·cost validity·PO lifecycle | P1/P2 | 같은 SKU 복수공급처·공급취소·원가변경·정산대사 테스트 |
| 19 반복구매 | PARTIAL. wishlist·주문검색·PO번호 | 별도 reorder·saved buying list·과거 조건 재검증 미구현 | 재구매 입력 반복·영업비 증가 | 확정 SKU 재구매 먼저 pilot | 과거 주문→현재 quote로 복제, 과거가격 재사용 금지 | P2 | 단종·변경 set·수량·가격변경·국가변경 재구매 |
| 20 문의→거래 | PARTIAL. guest/member support, receipt 기반 conversion·담당배정·초안 | quote/order와 전환 attribution이 연결되지 않음 | Qualified lead·RFQ 매출 기여 측정 불가 | 문의 context와 영업 진척 연결 | inquiry_id→quote_id→order_id, 영업상태 이벤트 | P1/P2 | 중복접수·게스트→회원 인계·발주전환·접근권한 |

## 사업 구조 자체에 대한 15가지 검토

아래는 운영정책 변경이 아닌 가설과 의사결정 자료다. 매출·기존 고객 비중을 모르므로 “반드시 전환율이 오른다”는 식으로 단정하지 않는다.

| # / 검토 | 현재 증거와 판단 | 제안·조건 | 의사결정에 필요한 자료·측정 |
|---|---|---|---|
| 1 모든 바이어 가입 요구 | 공개 탐색·비회원 문의 가능, 가격·주문은 승인 필요 | 현재 public→문의/가입의 두 진입점 유지·평가 | 방문→유효문의→신청 cohort, 스팸 비용 |
| 2 전가격 비공개 | 서버 승인 gate 필요, 공개 reference와 wholesale 분리 | 무조건 공개로 바꾸지 않음; 가격체계·구매단위 설명으로 가치 전달 | 가격문의 품질·영업 응답시간·이탈 인터뷰 |
| 3 즉시 주문+RFQ | 즉시주문 구현, RFQ는 초안 | 공급·운임·규제 확정 주문만 direct 후보, 나머지 RFQ를 검토 | 실제 공급보유 비율·목적국별 운임 분산 |
| 4 장바구니 적합성 | 세트·수량·cart persistence 있음 | 구매목록을 견적의 입력으로 재사용; cart를 계약확정과 동일시하지 않음 | 대량 line 수·조정 빈도·복수 담당자 협업 |
| 5 6,000 상품 모두 판매 표시 | active와 stock 수치만으로 판단, 검수 pipeline 별도 | 전상품 활성화 금지; 확인완료/문의필요 구별 우선 | 전체 SKU 공급확인 시각·취소율·초안노출 |
| 6 공급가능/확인필요 분리 | 명시 availability model 없음 | 장부재고와 공급처 availability를 분리해야 함 | 확인주기·공급처 응답시간·보유재고 기준 |
| 7 국가별 판매 운영 | 국가별 배송지와 규제판정은 별개 | 국가×제품유형 검토를 SKU 예외로 확장 | 현지 IOR·라벨·성분·운송 적합성 자료 |
| 8 대량 영업 | 문의담당·내부메모 존재 | 금액만 아닌 margin/freight/validity 검토 후 견적 | 주문금액 분포·협상회수·응대 원가 |
| 9 WhatsApp/Email 연결 | 외부링크·플랫폼 문의 공존 | 수동으로 외부대화 핵심조건을 문의번호에 남기는 pilot | 고객동의·접근범위·유입채널·회신시간 |
| 10 신규 vs 반복구매 | attribution·wishlist·주문이력 존재 | 우선순위는 매출 cohort 확인 후 결정; reorder는 작은 pilot 후보 | 신규/기존 순매출·재주문 간격·CS 비용 |
| 11 저수익 방지 | source cost·공급처 원가 있음, 실물류비 불명 | 사전 margin review에 운임·결제·반품·환손익 포함 | 원가스냅샷, 운임·금융수수료 실적 |
| 12 인력 처리능력 | queue·담당배정 있지만 인력 미확인 | “운영 가능”을 주문 수만으로 판단하지 않음 | 업무별 소요시간×빈도, SLA 준수, 병목 aging |
| 13 SKU 확대 vs 안정성 | 상품검수·공급정보 부족이 거래조건에 직접 영향 | 품질·공급확인·첫거래 성공률을 확대와 함께 gate | qualified lead/SKU, 공급취소율, 재문의율 |
| 14 국가 표준화 | 공통 auth/quote/order 가능, 현지규정은 다름 | 공통 주문모델+국가별 규정·서류 extension | 국가별 필수항목·언어·보관·허가 유형 |
| 15 증가시 첫 병목 | 운임·규제·공급확인·견적전환이 수동/미완 | 우선 후보는 확정견적 전 검토 queue; 실측 필요 | 각 단계 대기시간·재작업·담당자 과부하 |

## KPI와 개인정보

`server/traffic-attribution.mjs`가 허용하는 이벤트는 현재 `page_view`, `product_gate`, `registration_started`, `application_submitted`, `inquiry_submitted` **5개**다. Consent·DNT/GPC·관리자/봇 제외·public path allowlist가 있고, `api/traffic.ts`는 신청·문의의 저장 증거를 확인한다. 브라우저 opt-in 표본은 전체 방문자의 실제 전환율과 같지 않다. `product_gate` 역시 “승인회원이 가격을 봤다”는 이벤트와 같지 않다.

`admin_executive_summary`와 ExecutiveOverview는 결제완료·취소제외 주문 기준 거래액·객단가·회원·국가·일별 집계 코드가 있다. 이 문서에 실제 집계값을 가져오지 않았으며, 결제완료 주문합은 회계 매출·순매출·정산완료와 자동으로 같지 않다.

| KPI | 명확히 정의할 분모·분자 / 데이터 | 현재·추가 필요 |
|---|---|---|
| Qualified Buyer Leads | 중복 제거된 문의/신청 중 영업 담당자가 적격 판정한 건 | 문의·신청 있음; qualification reason/status/시각 없음 |
| Registration Completion | signup 완료/가입 시작과 사업신청 완료/시작을 각각 분리 | 시작·application 이벤트 있음; 이메일 확인·계정완료 개별 이벤트 필요 |
| Approval Rate | 같은 신청 cohort 중 approved / 유효 제출 | 회원상태 있음; 거절·보완·심사시간 및 재신청 버전 분모 정의 |
| First Order Conversion | 승인 cohort 중 첫 유효 결제회원 / 승인회원 | orders/member join, test/admin/취소·환불 제외 기준 필요 |
| RFQ→Order | 수락 또는 제출 RFQ cohort 중 linked order | 완전 RFQ 모델·order linkage MISSING |
| AOV | 정의된 기간의 순주문 JPY / 유효 주문 수 | paid order 집계 있음; 부분환불·세금·배송비 포함 기준 필요 |
| Repeat Purchase Rate | eligible cohort 중 두 번째 유효결제회원 비율 | member별 결제일로 산정 가능; 관찰기간·취소 처리 정의 |
| GMV | 유효 거래 상품가 합, 거래통화와 JPY snapshot 분리 | paid total 존재; 환불/배송/세금과 정의 분리 필요 |
| Gross Margin | 순상품매출−주문시 원가−합의된 포함 물류/결제 비용 | 현재 공급원가는 과거 주문 원가스냅샷을 보장하지 않음; 회계 검토 필요 |
| CAC | 동일 cohort 유효 신규고객 / 동기간 배분 acquisition cost | 광고비 source·고객 attribution join MISSING |
| Revenue by Country | 회사국가와 배송국가를 구분한 유효 주문 snapshot | ship_to_country 있음; IOR·청구·고객국가 혼동 방지 |

추가 이벤트 후보는 `registration_completed`, `business_account_approved`, `wholesale_price_viewed`, `add_to_cart`, `quotation_requested`, `checkout_started`, `order_created`, `payment_completed`, `repeat_order_created`다. **구현되었다고 보지 않는다.** 결제·승인·주문 이벤트는 서버 확정 행에서 outbox와 고유 event key를 사용하고 브라우저 버튼 클릭을 성과로 세지 않는다. 분석에는 금액·원가·회사명·이메일·등록번호·주소·증빙·문의본문·결제토큰을 보내지 않는다. 운영자 집계는 RBAC와 필요기간·삭제·내보내기 범위를 검토한다. 마케팅 동의와 주문이행 알림, 서비스 필수 로그를 구분한다.

## 업무 이슈

공통 근거 경로는 저장소 기준이다. 기술·보안 이슈는 해당 감사 문서와 함께 평가한다.

| ID | 심각도·분류 / 영향 페이지·API | 근거·원인·사업 영향 | 제안 / 난이도·의존성 | 검증 / 상태 |
|---|---|---|---|---|
| BIZ-001 | P1 Workflow / support, admin inquiry | `BuyerSupportInbox.tsx` 견적은 비발송 초안, `buyer_support_action` draft만 기록. 수락·개정·주문전환 없음 | versioned quote+acceptance+order relation; 높음, 거래조건·문서 정책 | 두 바이어 격리·중복수락·가격동결 E2E / OPEN·DECISION_REQUIRED |
| BIZ-002 | P1 Supply / product, checkout, supply | Product는 active/inactive·stock만 표현. supplier availability와 물리재고 혼동 가능 | 확인 필요 상태/출처/시각/납기/예약 구분; 높음, 실재고 운영정의 | 공급취소·부분입고·경쟁주문 / OPEN |
| BIZ-003 | P1 Policy / register, terms, privacy | `Legal.tsx`, content/legal은 공개 한국어 draft, 소재지·보관·시행 미확정 | 확정본·번역·버전 동의 정책; 중간, 경영·법률 검토 | 언어별 고지·동의 증거 대조 / DECISION_REQUIRED |
| BIZ-004 | P2 Onboarding / register | BUSINESS_COUNTRIES에 PH 없음, OTHER로 처리되어 목적국 분석·국가별 식별자 확장 한계 | 국가와 식별자 유형 분리; 중간, 서류 정책 | PH 법인/개인사업자/기존 OTHER 호환 / OPEN |
| BIZ-005 | P2 Admin / admin, supply | member `isAdmin` 단일권한·pending/approved/rejected. 운영/영업/지원/정지 상태 독립모델 없음 | 역할 분리·상태/이력·최소권한; 중간~높음, 운영 역할 정의 | 역할별 거부·승인권한·정지 중 session / OPEN |
| BIZ-006 | P2 Retention / account, wishlist | 이력·찜은 있으나 reorder가 없음 | 현재 공급·가격을 다시 검증하는 재주문 pilot; 중간 | 단종·변경가격·다른 목적국 / OPEN |
| BIZ-007 | P2 Analytics / admin, traffic | 5개 이벤트와 paid dashboard만으로 RFQ 매출·순이익·CAC 전환을 계산할 수 없음 | 거래관계 ID·회계정의·server event; 중간, 개인정보·회계 검토 | 중복/환불/표본편향 및 PII payload 검사 / OPEN |
| BIZ-008 | P1 Quantity / product, quote_order | 일반 MOQ·주문배수·case pack의 독립 필드/검증이 없음 | 확인된 최소수량/배수만 도입, 계약 추정 금지; 중간 | 상품별 MOQ·옵션혼합·서버우회 / OPEN·DECISION_REQUIRED |

## 이번 검증과 한계

13개 파일을 지정한 Node 테스트 **78/78 PASS**: member-application, member-account, registration-phone, account-orders, cart-quote, cart-sync, checkout-payment-integrity, destination-tax-schema, local-support, buyer-support-production, inquiry-conversion, traffic-analytics, wholesale-content. [원본 로그](evidence/business-tests.txt). 일부는 소스 구조 검증, 일부는 helper 실행/PGlite·mock handler 검증이다. 실제 공급·허가·고객알림·PayPal 결제 성공을 증명하지 않는다.

새로운 `tests/order-print.browser.mjs` **3/3 PASS**: 완전히 가상인 Supabase origin과 fixture만 사용하여 해외세액 0·국내 기록세액·실제 due timestamp·서로 다른 청구통화·조회 실패/재시도·접근불가 결과·390/1440px·print media를 검증했다. [로그](evidence/order-print-browser.txt). 주문 생성이나 실제 서버 IDOR 검증은 수행하지 않았다.

추가 `tests/cart-dialog.browser.mjs` **4/4 PASS**: 390/1440px의 빈/상품 cart에서 modal 이름·초기focus·Tab/ShiftTab·Escape·닫기·opener복귀·scroll lock 및 기존 quote payload/금액을 검사했다. `CartDrawer.tsx`의 기존 거래로직을 유지하고 설치된 Radix Dialog primitive를 적용했다. [로그](evidence/cart-dialog-browser.txt). 이 78개와 브라우저 테스트 수를 통합 unit suite에 중복 가산하지 않는다.

우선 실행 단위는 ① SEC-006/007의 환불·결제·재고 불일치 해결과 회귀검증 ② 미확정 공급·운임·규제 주문의 계약/결제 시점 합의 ③ 국가별 제한과 견적 수락 모델 ④ 실물류·원가와 KPI 연결이다. 운영 deploy, DB migration, 고객알림, 실제 결제, 약관 변경은 이번 업무 감사에서 실행하지 않았다.
