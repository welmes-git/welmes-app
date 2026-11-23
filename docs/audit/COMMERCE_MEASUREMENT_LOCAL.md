# 거래 지표 — 로컬 구현과 검증 근거

상태: **로컬 구현 완료. 실제 운영의 사업 성과를 인증한 것은 아니다.** 운영 DB 조회·migration 적용, 외부 분석 전송, 고객 메시지, 실제 결제, 제공자 호출 또는 배포를 수행하지 않았다.

관리자 화면 `/admin/commerce-metrics`는 `20261117_commerce_measurement.sql`의 읽기 전용 RPC `admin_commerce_measurement(p_days,p_until)`를 호출한다. 익명 사용자에게는 실행 권한이 없으며, 인증 사용자도 DB의 `is_admin()` 검사를 통과해야 한다. 화면은 로그인·관리자 상태를 확인하고 결과를 현재 계정과 선택 기간에 연결한다. 오래된 응답은 버리고, 조회 실패나 응답 계약 오류가 있으면 이전 수치를 지운다. 화면과 RPC 모두 주문 생성, 입금 기록, 환불 재시도, 분쟁 해제를 수행하지 않는다.

## 기간·모집단·단위

- `p_days`는 7, 30, 90, 365만 지원한다. 기본 `p_until`은 DB 트랜잭션의 `now()`다. null, 무한대 등 유한하지 않은 값, 미래 상한은 거절한다. 과거 상한은 기록의 코호트 선정에만 사용하며 **과거 상태를 재구성하는 기능은 아니다.**
- 구간은 UTC의 정확한 `[p_until - p_days × 24 hours, p_until)`다. 시작은 포함하고 끝은 제외한다. RPC는 UTC를 설정하므로 호출자 시간대나 일광절약시간이 구간 길이를 바꾸지 않는다.
- `observedAt`은 DB 트랜잭션의 관찰 시각이다. 상태와 저장된 누적 금액은 조회 당시의 현재 상태이며 과거 `p_until`의 이벤트 재생 스냅샷이 아니다.
- 건수는 아래에서 정의한 DB 행 또는 중복 제거한 ID 기준이다. 페이지 열람 이벤트나 회원 행만으로 고유한 사람 또는 적격 바이어를 인증하지 않는다. 가져오거나 이관한 기록에 따라 코호트 해석이 달라질 수 있다.
- 금액은 PostgreSQL의 정확한 numeric 값을 십진 **문자열**로 반환한다. 브라우저는 부동소수점 수치로 변환하지 않고 표시한다. 통화별로 따로 집계하며 환율이나 통화 간 합계를 계산하지 않는다. 통화의 대문자 3자 검사는 형식 검사이며, 제공자 정산이나 법정통화 등재의 확인이 아니다.

## 관리자에게 반환하는 지표 정의

별도 명시하지 않은 건수에는 비율의 분모가 없다. 비율의 분모가 0이면 JSON null을 반환하고 측정 불가로 표시하며, 전환율 0%로 표시하지 않는다.

| 응답 필드 | 모집단·시각·중복 제거 기준 |
| --- | --- |
| `membership.memberRowsCreated` | `created_at`이 선택 구간에 있는 비관리자 회원 행. 회원 PK 기준이다. |
| `membership.latestApplicationsSubmitted` | 현재 저장된 최신 `submitted_at`이 구간에 있는 비관리자 회원 행. 재신청은 이 필드를 덮어쓰므로 제출 이벤트 건수나 최초 신청 코호트와 다르다. |
| `membership.currentApprovedOfCreatedCohort` | 위 회원 생성 코호트 중 현재 `approved` 상태인 수다. |
| `membership.currentSuspendedOfCreatedCohort` | 같은 코호트 중 현재 `suspended` 상태인 수다. |
| `membership.currentApprovalShareOfCreatedCohort` | 현재 승인 수 ÷ `memberRowsCreated`. 소수점 6자리로 반올림한다. 현재 상태의 비중이며 **과거 심사·승인 전환율이 아니다.** |
| `rfq.requestedCohort` | `created_at`이 구간에 있는 RFQ 행. 고유 RFQ PK 기준이며 현재 상태를 모두 포함한다. |
| `rfq.currentlyAcceptedOfCohort` | RFQ 코호트 중 현재 `accepted`로 표시된 수다. 이 상태만으로 주문 전환을 인정하지 않는다. |
| `rfq.linkedOrderRfqOfCohort` | 실제 `orders.rfq_quotation_id → commercial_quotations.id → commercial_rfqs.id` 연결이 있고 주문과 RFQ의 회원 ID가 같으며, 주문 `created_at`이 RFQ 생성부터 `observedAt`까지인 코호트 RFQ 수다. 여러 주문이나 견적 개정이 연결돼도 RFQ는 한 번만 센다. 대기·취소 주문도 관찰된 주문 연결에는 포함하며 결제·이행은 별도다. |
| `rfq.linkedOrderShareOfRfqCohort` | 연결된 RFQ 수 ÷ `requestedCohort`. 분모는 요청 생성 시각으로 선정하지만, 분자는 선택한 `p_until` 이후를 포함해 `observedAt`까지의 연결을 관찰한다. |
| `rfq.issuedRevisionsInPeriod` | `issued_at`이 구간에 있는 견적 개정 행 수다. 고유 RFQ나 요청 건수가 아니다. |
| `rfq.acceptedRevisionsInPeriod` | `accepted_at`이 구간에 있는 견적 개정 행 수다. 주문 또는 결제된 매출 건수가 아니다. |
| `orders.createdInPeriod` | `created_at`이 구간에 있는 주문 행. 미결제·대기·취소를 포함하며 고유 주문 ID 기준이다. |
| `orders.capturedInPeriod` | 아래 정의한 유효한 저장 입금 기록 중 `paid_at`이 구간에 있는 수다. |
| `orders.distinctRecordedPayers` | 구간 안의 유효 입금 기록에 있는 중복 제거한 non-null 회원 ID 수다. 회원 참조가 없는 주문도 입금 건수에는 포함하지만 입금 회원 수에는 포함하지 않는다. |
| `orders.firstRecordedPayersInPeriod` | `observedAt`까지의 이용 가능한 전체 이력에서 첫 유효 입금이 구간에 있는 고유 회원 수다. `paid_at`, 동률이면 주문 ID로 순서를 정한다. |
| `orders.repeatRecordedPayersInPeriod` | 구간에 순번 2 이상인 입금 기록이 하나라도 있는 고유 회원 수다. 한 회원의 첫 입금과 후속 입금이 모두 구간에 있으면 두 지표에 모두 포함될 수 있으므로 서로 배타적인 전환율로 해석하지 않는다. |
| `orders.repeatRecordedCaptureOrders` | 회원이 non-null이고 전체 이력의 순번이 2 이상인 구간 내 입금 행 수다. 취소·환불은 기존 입금 기록을 지우거나 순서를 다시 정하지 않는다. 이관·누락 이력이 있으면 ‘최초 기록’과 실제 최초 구매가 다를 수 있다. |
| `orders.currentlyUnreversedOrders` | 입금 코호트 중 현재 `paid`, 주문 미취소, 비교 가능한 기록 환불액 0, 명시적 검토 플래그 false이며 `open`·`lost`·`resolved` 분쟁 표시가 없는 수다. 제한된 저장 상태 필터이며 이행된 구매, 이익, 회수 가능한 현금의 증명이 아니다. |

**유효한 저장 입금**은 `payment_status`가 `paid` 또는 `refunded`이고, `paid_at`이 null이 아닌 유한한 시각으로 `paid_at ≤ observedAt`이며, `paid_amount`가 유한한 양수이고 `paid_currency`가 대문자 3자인 기록이다. 일부 금액 필드가 채워져 있어도 미결제·대기·실패 상태는 제외한다. 입금 증거가 없을 때 `orders.date`, `created_at`, 청구액, 환율, 클라이언트 이벤트를 대신 쓰지 않는다. 유효한 입금 기록이 있으면 관리자 계정, 취소 주문, 전액·부분 환불도 관찰에 포함한다. 이 기록만으로 제공자 정산이나 은행 입금을 독립적으로 증명하지 않는다.

## 금액·환불·국가·분쟁 처리

`captureCurrencyCountry`는 선택한 입금 코호트를 **저장된 입금 통화와 동결 배송국가**로 묶는다.

| 필드 | 정의 |
| --- | --- |
| `capturedOrders` / `distinctPayers` | 해당 통화·국가 그룹의 주문 수 / 중복 제거한 non-null 입금 회원 수다. 그룹별 고유 회원 수를 더해 전체 고유 바이어 수로 해석하지 않는다. |
| `recordedCaptureAmount` | 유효한 저장 입금액의 합이다. 취소·환불·검토·분쟁 입금을 포함한다. 총입금 관찰값이며 **GMV나 회계 매출이 아니다.** |
| `comparableRecordedRefundAmount` | 비교 가능한 행에 한해 현재 누적 `orders.refunded_amount`를 합한다. 선택 기간에 실제 지급된 환불액이 아니다. |
| `retainedOnKnownRows` | 비교 가능한 행의 `paid_amount - refunded_amount` 합이다. 미확인 행의 입금과 환불은 이 차액에서 모두 제외한다. 화면의 총입금에서 확인된 환불 합계를 뺀 값과 다를 수 있다. 회계 순매출·정산 현금·이익·마진이 아니다. |
| `unknownRefundStateOrders` | 누적 환불을 안전하게 비교할 수 없는 입금 행 수다. 미확인 환불을 0으로 처리하지 않는다. |
| `cancelledOrdersWithCapture` | 현재 취소 상태인 입금 주문 수다. 취소는 과거의 저장 입금을 없애지 않는다. |
| `reviewOrders` | 현재 `payment_review_required = true`인 입금 주문 수다. |
| `unresolvedDisputeOrders` | `open`, `lost`, `resolved`로 표시된 입금 주문 수다. 기존 도메인의 `resolved`는 결과 확인이 필요하므로 검토 필요 표시를 유지한다. won/closed는 여기서 세지 않는다. 분쟁 결과가 금액 합계를 변경하지 않는다. |

비교 가능한 환불은 null이 아닌 유한한 0 이상의 금액으로 입금액을 넘지 않으며, 양수일 때 입금과 같은 통화여야 한다. 전액 `refunded`인 결제는 전액 및 일치하는 통화가 기록돼야 한다. PayPal 행은 누적 환불액이 유효한 완료 환불 원장의 합과 일치해야 하며, 완료 행에 누락·잘못된 금액이나 통화 불일치가 없어야 한다. 잘못된 완료 행을 합계 0으로 소거하지 않는다. 대기·실패·취소 환불은 완료 환불이 아니다. 대사된 금액이 없는 레거시 전액환불 상태는 미확인으로 남긴다. 잘못된 데이터를 0이나 원입금액으로 보정하지 않는다.

국가는 `orders.ship_to_country`를 우선하고, 없으면 동결된 `orders.shipping_address.countryCode`를 사용하며 대문자 2자 형식을 인정한다. 유효한 두 값이 서로 다르면 `CONFLICT`, 둘 다 없으면 `UNKNOWN`이다. 현재 회원 국가로 대체하지 않는다. 국가 코드 형식은 실제 배송·거주·과세 관할의 독립적 확인이 아니다. API는 그룹화한 국가 코드만 반환하며 주소·이름·이메일·주문/회원 ID·개별 품목 가격·고객별 목록을 반환하지 않는다.

`refundRecordsByProviderUpdate`는 별도 계열이다. 유효한 양수 금액·통화가 있고 `provider_updated_at`이 선택 구간 안인 **현재 COMPLETED 상태의 고유 환불 ID**를 해당 환불 통화로 묶는다. 주문 입금일이나 환불 `created_at`을 대체 시각으로 쓰지 않으며, 실제 은행 반영일의 증거가 아니다. 현재 기록이 바뀌면 관찰 구간도 바뀔 수 있으므로 불변의 과거 환불 현금흐름이라고 주장하지 않는다.

`pendingRefundRecordsAsOfObservation`은 선택 일수와 무관하다. 유한한 `created_at ≤ observedAt`이고 유효한 양수 금액·통화를 가진 현재 `PENDING` 환불을 통화와 동결 주문 국가로 묶는다. `pendingRecords`는 고유 환불 ID 수, `recordedRequestedAmount`는 저장된 요청 금액의 합이다. 이는 대기 **요청 원장**이며 확정 환불채무나 제공자 정산잔액이 아니다. 완료 환불에 더하거나 입금에서 차감하지 않는다. 생성 시각의 null·미래·무한대 및 잘못된 금액은 금액 집계 대신 품질 진단에 반영한다. 반복 조회로 환불을 생성하거나 중복시키지 않는다.

## 방문 표본과 미확인 사업 KPI

기존 방문 수집의 opt-in·DNT·GPC 경로를 유지했다. 이 거래 기록 집계에는 새 클라이언트 퍼널 이벤트를 추가하지 않았으며, 거래 근거는 서버 저장 행에서 읽는다. 전체 퍼널의 모든 단계를 수집·귀속하는 기능까지 완료했다는 뜻은 아니다. RPC는 기존 `traffic_events.occurred_at`의 선택 구간을 선택적으로 읽고 `page_view`, `product_gate`, `registration_started`, `application_submitted`, `inquiry_submitted`의 이벤트 수와 `page_view`의 고유 `session_id` 수를 반환한다. 세션은 수집기 세션의 고유성일 뿐 고유한 사람이나 전체 방문자 모수가 아니다. product-gate 이벤트는 실제 가격 열람을 증명하지 않는다. 테이블이나 필수 열이 없으면 방문 0건 대신 측정 불가를 반환한다.

다음 항목은 `notMeasurable`에서 **NOT_MEASURABLE**로 명시하고 화면에서 필요한 근거를 설명한다.

| 키 | 남은 근거·정의 |
| --- | --- |
| `qualified_buyer_leads` | 적격 판정 규칙과 그 판정의 기록·증빙. |
| `historical_business_approval_rate` | 불변 신청/심사 이벤트, 승인 시각, 적격 분모의 정의. |
| `visitor_to_order_conversion` | 완전하고 정의된 방문 분모, 적법한 귀속 방식, 거래 연결. opt-in 표본은 전체 방문자가 아니다. |
| `accounting_net_revenue` | 수익 인식 정책, 취소·반품·세금·운임·수수료와 실제 회계 대사. 저장된 입금 합계는 매출이 아니다. |
| `gross_margin` | 확인된 구매원가·물류·수수료·환율·비용 배분 기준. 확인되지 않은 로컬 공급 offer는 실현 원가를 인증하지 않는다. |
| `customer_acquisition_cost` | 실제 지출, 귀속 기간·방법, 획득 고객의 정의. |
| `payment_provider_settlement_balance` | 실제 제공자·은행 대사. |
| `true_repeat_purchase_rate` | 이행된 구매의 정의와 환불·반품·코호트 정책. 두 번째 입금 기록만으로는 부족하다. |

## 데이터 품질 진단 범위

`quality`는 건수 집계이며 자동 정정이나 재무 건전성 점수가 아니다. 코호트 진단은 선택한 입금 코호트를 사용한다. 나머지는 관찰 시점의 저장 행을 검사하며 여러 진단에 중복 포함될 수 있다.

| 필드 | 범위와 처리 |
| --- | --- |
| `memberRowsWithoutCreatedAt`, `memberRowsCreatedInFuture` | 관리자를 포함한 전체 회원 행. 시각이 없으면 날짜 기준 회원 코호트에 포함할 수 없다. |
| `ordersWithoutCreatedAt`, `ordersCreatedInFuture` | 전체 주문 행. 시각이 없으면 주문 생성/RFQ 연결 건수에서 제외하지만, 별도로 유효한 입금 시각이 있으면 입금 관찰에는 포함될 수 있다. |
| `captureStateWithoutPaidAt`, `captureStateWithInvalidPaidAt`, `captureStateWithFuturePaidAt` | 전체 `paid`/`refunded` 주문의 null·무한대·미래 입금 시각. 양의 무한대는 미래에도 포함될 수 있으므로 진단 건수를 단순 합산하지 않는다. 해당 행은 입금 코호트에서 제외한다. |
| `captureStateWithInvalidAmountOrCurrency` | 입금 상태 행 중 금액 누락·무한대·0/음수 또는 통화 누락·형식 오류. 입금 집계와 순번 계산에서 제외한다. |
| `captureChargeDifferenceRecords` | 선택 입금 코호트 중 입금액/통화가 저장 청구액/통화와 다른 행. 검토 관찰이며 자동 거절이 아니다. 실제 은행 수수료 등이 차이를 설명할 수 있다. |
| `completedRefundCurrencyMismatch` | 완료 환불 통화가 원주문 입금 통화와 다른 전체 행. 해당 PayPal 입금을 확인된 환불 0으로 취급할 수 없다. |
| `capturedOrdersWithoutMember`, `capturedOrdersWithUnknownCountry`, `capturedOrdersWithConflictingCountry` | 선택 입금 코호트. null 회원은 고유 입금 회원 수와 순번 지표에서 제외하되 입금 기록에는 남긴다. |
| `completedRefundsWithoutProviderTime`, `completedRefundsWithFutureProviderTime`, `invalidCompletedRefundRecords` | 전체 완료 환불 기록. 제공자 시각 누락·미래는 기간 관찰에서 제외하고, 잘못된 금액·통화는 금액 계열에서 제외한다. 저장 누적 환불 비교는 별도로 정의한 현재 상태 범위다. |
| `pendingRefundsWithUnusableCreatedAt`, `invalidPendingRefundRecords` | 전체 대기 환불 중 생성 시각 null·무한대·미래 또는 잘못된 금액·통화. 대기 금액 요약에서 제외한다. |

## 로컬 검증

fixture는 합성 회원·주문·환불과 가상 Supabase 호스트를 사용하는 격리 PGlite DB다. 외부 브라우저 요청을 차단하며 고정된 대시보드 JSON 대신 실제 migration과 화면을 실행한다.

- `node --test --test-reporter=spec tests/commerce-measurement.test.mjs`: **6개 통과**. 관리자 전용 실행, 일반회원·익명 거절, 행 불변, 반개구간 경계, 시각 누락·오류·미래, 기간 오류, UTC/DST 길이, 통화·큰 십진수 정밀도, 첫/반복 입금 순서, 취소·전액/부분/불일치/중복 환불, 실제 RFQ 연결·중복 개정·타인 주문, 동의 표본·원본 부재, 대기 기록, 잘못되거나 중복된 응답의 계약 거절을 검사했다.
- `npx tsc -b`: null 가능한 로컬 결과 가드를 수정한 뒤 통과했다.
- `node --test --test-reporter=spec tests/commerce-measurement.browser.mjs`: **4개 통과**. 실제 SQL 연결의 1440px/390px, 새로고침, 실패·잘못된 응답에서 이전 수치 제거와 복구, 일반회원 화면/RPC 거절 및 관리자 호출 0회, 원본 순서 불변, 한국어 잔재가 없는 일본어 모바일 문구를 검사했다. `evidence/2026-10-25/`의 `commerce-measurement-1440.png`, `commerce-measurement-390.png`, `commerce-measurement-ja-390.png`에 화면 증거가 있다.
- `src/lib/commerceMetrics.ts` / `src/pages/CommerceMetrics.tsx` 대상 ESLint 통과. 관리자 일본어 번역 검사 **2개 통과**. 기존 언어 설정·컨텍스트·숫자 locale를 유지하고 새 문구만 공용 사전에 좁게 추가했다.

SQL 로그: `evidence/2026-10-25/commerce-measurement-sql.log`. 타입 로그: `evidence/2026-10-25/commerce-measurement-types.log`. 저장소 전체 migration·build·회귀 수치는 상위 종합보고에서 관리하며 이 기능의 하위 검사 수치로 대체하지 않는다.

초기 fixture 실행에서 시간대에 의존하는 단순 날짜 값을 발견해 명시적 UTC로 수정하고 호출자 DST 시간대를 검사했다. 초기 브라우저 실행은 세션 주입 중 의도적으로 언어 리다이렉트되는 한국어 공개 경로를 사용했으며, 이후 안정적인 영어 공개 시작 경로로 수정했다. 이는 로컬 시험 구성의 보정이며 운영 데이터에 대한 주장이 아니다.
