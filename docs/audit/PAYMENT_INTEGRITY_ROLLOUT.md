# 결제·권한 교정 구현 및 배포 절차

작성일: 2026-10-19 JST. 이 문서는 로컬 구현을 설명한다. 운영 DB 적용, 배포, 실제 결제·환불·고객 메일은 실행하지 않았다. 저장소에 이미 미래 날짜 migration이 있어 새 파일도 마지막 기존 파일 뒤의 순번을 사용했다. 파일명은 적용 날짜를 증명하지 않는다.

## 구현

`20261105_payment_integrity.sql`을 기존 migration 뒤에 적용하면 다음이 제공된다.

- `apply_paypal_webhook_event`: event id 잠금, 주문 잠금, 환불/분쟁 원장, 상태변경, outcome이 한 transaction으로 commit된다. 실패하면 mutation과 event claim 모두 rollback되므로 provider가 재전송할 수 있다. 과거에 claim만 남은 event도 재처리한다.
- `paypal_refunds`: provider refund id, capture id, 원금액, 통화, 상태와 provider 갱신 시점을 보관한다. 동일 환불의 다른 event도 중복 합산하지 않는다. 미완료 환불은 누적 완료액에 포함하지 않는다. 통화 불일치, 금액 변경, 누적 초과, missing capture link/status는 rollback한다.
- 부분환불은 `payment_status=paid`와 기존 주문/재고를 보존하고 `refunded_amount` 및 `payment_review_required`를 설정한다. 출고는 DB trigger가 차단한다. 검증된 완료 환불 누계가 원래 paid_amount와 같을 때에만 기존 전액환불 정책을 적용한다. 기존 pending/processing 예약은 한 번 복원하고 취소한다. 출고된 주문은 배송이력·재고를 보존한다.
- `paypal_disputes`: dispute id별 provider update_time(없으면 event create_time)을 비교한다. 오래된 event는 최신 상태를 덮지 않는다. 같은 시각의 종결 결과 충돌, 종결 후 새 open, 결과불명 resolved는 hold를 설정한다. 복수 분쟁 중 open/lost가 남으면 다른 분쟁의 won으로 해제되지 않는다. timestamp 자체가 없으면 자동 추정하지 않고 retry한다.
- `bind_paypal_order` 및 `begin_paypal_capture`: 주문과 provider order를 연결하고 capture 시작 전에 DB 행 잠금으로 취소 여부를 확인한다. provider 응답 유실·5xx·인증 장애는 미결로 처리하여 재고 예약을 유지한다. GET 재조회로 완료 결제를 복구하며 retry는 동일 `PayPal-Request-Id`를 사용한다. 최초 capture 이후 6시간을 넘으면 추가 capture POST를 자동 재실행하지 않는다.
- `PAYMENT.CAPTURE.COMPLETED` webhook도 저장된 provider order id로 찾아 결제를 확정한다. 이미 취소/환불된 주문의 완료 event는 자동 복구하지 않고 대사를 요구한다. REFUNDED와 REVERSED/DENIED는 구별한다. 후자는 확인/출고 hold를 남기며 환불 원장이나 재고를 임의 변경하지 않는다.
- `guard_payment_integrity`는 취소 주문 paid 변경, capture 미결 중 취소 및 재고 복원, 분쟁/검토 hold의 처리·출고·완료 전환을 차단한다. 기존 cancelled+paid 충돌과 식별 원장이 없는 기존 분쟁도 검토 대상으로 보존한다.
- 주문 세트 snapshot의 sourcePrice는 새/기존 행 모두 제거된다. 판매가·상품 원본 공급가는 유지한다.

`20261106_legacy_communication_permissions.sql`은 legacy unread RPC를 로그인한 방 소유자/관리자로 제한한다. legacy 메시지는 caller sender id와 실제 관리자 role을 검증한다. 회원은 다른 회원에게 안내를 생성할 수 없고, 받은 안내의 read만 변경할 수 있다. 관리자/서버의 실제 안내 생성은 유지한다.

## 관리자 증빙 대사

`POST /api/paypal?action=reconcile`에 관리자 Bearer JWT와 `{ "orderId": "...", "reason": "확인 사유" }`를 보낸다. 서버가 DB의 `is_admin()`과 Auth user를 확인하고 저장된 provider order id로 **GET만** 실행한다. 브라우저에서 전달한 금액·capture id·provider order id는 사용하지 않는다. `COMPLETED`, custom_id, 금액, 통화가 기존 주문과 모두 일치해야 service-role RPC가 hold를 해제하고 결제를 확정하며 `payment_reconciliation_events`에 담당자·사유·provider 검증 증빙을 원자 기록한다. 로그는 브라우저에서 직접 읽거나 쓸 수 없다.

취소/전액환불/부분환불, 미결·패소·결과불명 분쟁, 식별 원장이 없는 기존 분쟁은 이 대사 기능으로 자동 해제할 수 없다. 해당 건의 재고 재확보, 실제 반환수량, 환불·분쟁 결과는 사업자의 확인 자료가 필요하다. 임의 주문복원이나 임의 환불은 구현하지 않았다.

## 적용 순서와 호환성

1. 운영과 분리된 DB clone을 만들고 백업한다. `payment_reference`가 중복된 paypal 주문, provider order binding 누락, 기존 cancelled+paid, claim만 남은 webhook, open/lost/resolved 분쟁, 과거 refund의 실제 누적액을 조사한다. 중복 reference가 있으면 unique index 생성이 실패한다. 임의 합치기나 삭제로 우회하지 않는다.
2. clone에서 baseline/bootstrap/기존 migration 다음에 신규 migration을 적용한다. 현재 프로젝트의 함수·trigger·grant와 비교한다. 기존 snapshot의 sourcePrice 정리 건수, 세금·판매가·재고·회계 기록을 확인한다.
3. 결제/출고 트래픽을 조정한 변경 시간에 **DB를 먼저** 적용하고 API/프런트엔드를 함께 배포한다. 새 API는 version RPC가 없으면 주문 예약 이전에 `503 PAYMENT_SETUP_REQUIRED`를 반환한다. capture도 begin RPC가 없으면 provider를 호출하지 않는다. webhook은 atomic RPC가 없으면 503으로 provider retry를 유지한다. 위험한 기존 환불/분쟁 RPC로 fallback하지 않는다.
4. migration 후 구 API의 `refund_order`/`flag_order_dispute`는 fail closed한다. 구 capture API의 `fail_order_payment`도 PayPal 예약 hold로 전환되어 그 뒤의 cancel이 차단된다. 다만 이미 실행 중인 구 capture 요청이나 binding 없는 과거 checkout은 자동 신규 결제로 전환하지 않는다. 변경 창에서 중지/대사가 필요하다.
5. frontend는 HTTP202 `PAYMENT_PENDING`을 결제 성공으로 처리하지 않아야 한다. 주문번호와 cart를 보존하고 확인중 상태를 표시한다. 관리자 목록은 review/open/lost 주문을 출고대기에서 제외하며 DB trigger 거절을 그대로 보여준다.
6. test 계정으로 실제 Sandbox create → approve → capture → provider GET → webhook 전달, timeout 후 복구, 권한 차단과 서로 다른 회원 IDOR를 확인한다. 실제 Sandbox/운영 환경 검증은 이번에 실행하지 않았다.
7. 배포 후 503 재시도, unmatched reference, refund currency/amount mismatch, hold, webhook null outcome을 관측한다. provider 보관기간을 넘어선 event는 PayPal 이벤트 조회/운영 증빙 대사 대상으로 취급한다.

DB rollback으로 과거의 위험한 RPC를 복원하면 안 된다. 코드 rollback이 필요하면 결제 기능을 유지보수 상태로 두고 원장과 hold trigger를 유지한다.

## 로컬 검증과 한계

`tests/payment-integrity-atomic.test.mjs`는 checked-in SQL을 PGlite에서 실행한다. 1/100 JPY 부분환불, 누적 전액환불, 중복 refund id, 미결→완료, 통화/초과/신원 충돌, event outcome 저장 실패 rollback, 미완료 legacy claim 복구, 분쟁 순서 역전, capture/cancel 충돌과 관리자 대사 증빙을 검증한다. `tests/paypal-capture-transport.test.mjs`는 응답 유실→GET 복구, unknown 예약 보존, 오래된 retry의 재capture 차단, DB 미적용 fail closed, 관리자 접근제어를 검증한다. webhook 본문/서명 검증 회귀와 기존 checkout/RLS 테스트도 실행했다.

PGlite는 로컬 PostgreSQL 실행 증거이며 운영 Supabase Auth/Storage, 실제 PayPal 서명, provider 지연, 분산 DB 동시성 부하, 실제 운영 데이터와 grant 일치를 증명하지 않는다. transport의 외부 HTTP는 stub이다. 자동 정기 provider 대사 스케줄은 설정하지 않았다. 완료 webhook과 사용자 재시도, 관리자 증빙 대사 경로를 제공한다.

## 공식 자료 대조

- PayPal은 데이터 변경 요청의 `PayPal-Request-Id` 사용을 권장한다. [Making API requests](https://developer.paypal.com/api/make-api-requests)
- Orders API 문서의 capture idempotency 보관 기본 6시간에 따라 자동 capture 재시도를 제한했다. 계정별 상향 보관기간을 가정하지 않았다. [Orders API use cases](https://developer.paypal.com/api/rest/integration/orders-api/api-use-cases/advanced/)
- provider order의 현재 상태는 GET으로 읽는다. [Show order details](https://developer.paypal.com/api/orders/v2)
- 환불 API는 전액/부분환불을 구별하며 refund 응답에는 별도 id·status·amount와 capture up link가 있다. [Refund captured payment](https://developer.paypal.com/api/payments/v2/captures-refund)
- webhook 서명 검증은 원문 JSON을 그대로 보낸다. [Integrate webhooks](https://developer.paypal.com/api/rest/webhooks/rest/)
- 분쟁은 독립된 dispute id와 상세 조회 리소스를 가진다. timestamp/terminal 충돌은 provider의 총순서 보장을 추정하지 않고 대사를 요구하도록 구현했다. [Disputes API](https://developer.paypal.com/api/customer-disputes/v1)
