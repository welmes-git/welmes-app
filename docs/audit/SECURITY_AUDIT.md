# WELMES 보안·인증·가격·결제 감사

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


## 2026-10-25 최신 판정

정지직후같은SQL identity의신규거래차단,사유/감사·CAS/권한,생성응답유실/같은키재개·hash/예약보존·binding확정후flag해제,의존성전체/production0건을검증했다. 실제JWT폐기/운영grants/백업·외부Sandbox는미완료다. [27개절별 진행표](PROGRESS_2026-10-25.md). 아래의10/19수치·발견상태는당시기록이며현재미완료판정은오늘진행표와등록부를기준으로한다.

기준일: 2026-10-19 JST. 대상: 현재 작업 트리의 소스, SQL, 기존 테스트와 이번에 추가한 로컬 회귀 테스트. 이미 있던 미커밋 수정은 보존했다. 운영 DB·회원·결제·메일 상태는 변경하지 않았다. 실제 PayPal 결제·환불·웹훅 발송도 수행하지 않았다.

**최신 판정:** SEC-001~007, SEC-010~013의 확인된 코드 결함은 로컬 구현과 회귀 검증을 진행했다. `20261105_payment_integrity.sql`은 환불 원장·atomic webhook·분쟁 순서·capture 예약·대사 증빙·공급가 snapshot 제거·출고 hold를 제공하며 `20261106_legacy_communication_permissions.sql`은 legacy RPC/알림 발신 권한을 제한한다. 두 migration은 운영 미적용이다. 운영 역할·실제 Sandbox E2E·기존 결제 대사는 별도 검증이 필요하므로 상용 배포 완료로 판정하지 않는다. 자세한 적용 순서와 구버전 fail closed 동작은 [결제 구현·배포 문서](PAYMENT_INTEGRITY_ROLLOUT.md)에 명시했다.
SQL 파일의 존재·주석에 적힌 과거 운영 확인 내용은 **이번 감사에서 확인한 운영 적용 증거가 아니다.** 저장소에는 기준일보다 미래 날짜의 migration도 있으므로 파일명으로 배포 상태를 추정하지 않았다. 아래의 SQL 재현은 PGlite의 격리된 로컬 DB에서 수행했다.

## 결과 목록

| ID | 심각도 | 내용 | 확인 범위 | 이번 처리 |
|---|---|---|---|---|
| SEC-001 | P1 | Node raw 웹훅 stream을 읽지 않아 정상 이벤트 거절 | 실제 Node Readable handler 회귀로 재현 | 코드 수정·회귀 통과, 배포 미확인 |
| SEC-002 | P1 | event claim 후 환불 처리 실패가 재전송에서 영구 누락 | 실패 → 재시도 handler 회귀로 재현 | 단일 atomic RPC 구현·실제 SQL rollback/복구 검증(local), 운영 미적용 |
| SEC-003 | P2 | custom_id가 없으면 주문 연결 검증을 생략 | 순수 결제 검증 함수 | 누락·null·빈 값 거절로 수정 |
| SEC-004 | P1 | 주문 세트 스냅샷에 공급가 sourcePrice 포함 | 실제 place_order SQL 로컬 실행 | 신규 migration 구현·회귀 통과, 운영 미적용 |
| SEC-005 | P1 | open/lost 분쟁 주문도 출고 가능 | 실제 admin_update_order SQL 로컬 실행 | 신규 migration 구현·회귀 통과, 운영 미적용 |
| SEC-006 | P1 | 소액 부분 환불도 전액 환불·주문 취소·전량 재고 복원 | 실제 refund_order SQL 로컬 실행 | refund id/금액/통화/완료액 원장 및 부분환불 hold 구현·SQL 검증(local) |
| SEC-007 | P1 | capture 결과 불확실 시 예약 해제, 취소 주문을 다시 paid로 변경 가능 | API 소스 + 실제 mark_order_paid SQL 로컬 실행 | provider GET 복구·capture 예약·취소/paid 차단·대사 증빙 구현(local) |
| SEC-008 | P1 검증 과제 | 운영 승인 가격·RLS·IDOR 전체 역할 검증 증거 없음 | 소스·로컬 역할 행렬만 확인 | 운영 검증 공백 명시 |
| SEC-009 | P2 검증 과제 | 계정 정지와 기존 세션·관리자 권한 회수 경로 불완전 | 소스 확인 | 미수정, 정지 정책·운영 확인 필요 |
| SEC-010 | P2 | legacy unread RPC에 anonymous 임의 room 변경 허용 | SQL 권한·함수 본문 | 소유자/auth gate 및 anon revoke 구현·역할별 SQL 검증(local) |
| SEC-011 | P2 | 일반 회원이 다른 회원에게 알림 생성 가능 | notification INSERT policy | 관리자 INSERT·수신자 read 열만 수정 구현·SQL 검증(local) |
| SEC-012 | P2 | 서명 검증 전 웹훅 본문 무제한 buffering | Node/Web streamed body 회귀·실제 localhost HTTP | 1MiB 제한·조기 413·무읽기 405 수정, 배포 미확인 |
| SEC-013 | P1 | 분쟁 event 처리·outcome의 비원자성과 순서 역전 | 동시 duplicate barrier mock 재현 | atomic 처리·dispute id/time 순서·충돌 hold·중단 복구 SQL 검증(local) |

P0는 이번 범위에서 재현하지 못했다. 이는 P0 부재 보증이 아니다. 의존성 취약점·공개 페이지 데이터·배포 설정은 별도 종합 감사 결과와 함께 판단해야 한다.

## SEC-001 — raw Node 웹훅 수신 실패

- **근거:** `api/paypal-webhook.ts`는 `bodyParser:false`를 설정하면서 Node 경로에서 `req.body`만 읽었다. raw `IncomingMessage`는 stream에 본문을 전달하므로 `req.body`가 없을 때 정상 요청도 `EMPTY_BODY` 400이 되었다. Vercel의 공식 웹훅 예제도 parser 비활성화 시 request에서 raw body를 읽는다. [Vercel 공식 예제](https://vercel.com/docs/webhooks/webhooks-api)
- **재현:** 실제 `Readable.from([Buffer,...])`를 Node handler에 전달하는 새 회귀 테스트에서 변경 전 400, 변경 후 200을 확인했다. 한글 UTF-8 문자의 중간 바이트를 분할하고 JSON 공백·개행도 유지했다.
- **영향:** 환불·reversal·분쟁 이벤트가 DB에 반영되지 않을 수 있다. 실제 Vercel 배포의 handler 호출 형태는 이번에 확인하지 않았다.
- **수정:** `server/webhook.mjs:12`의 `readNodeWebhookBody()`가 stream과 Buffer를 읽고, `api/paypal-webhook.ts:228`에서 사용한다. 서명 실패 시 DB RPC 호출이 없고 GET/HEAD는 405임을 검증했다.
- **검증 한계:** 서명 검증용 PayPal HTTP 응답은 테스트 stub이다. 실제 PayPal 서명·live webhook 등록·운영 delivery 로그는 확인하지 않았다.

## SEC-002 — 처리 전 claim으로 중단된 이벤트 유실

기존 claim → mutation → outcome의 별도 transaction 구조를 제거했다. API는 `apply_paypal_webhook_event` 한 번만 호출한다. event id 및 주문 row lock을 확보하고 provider 원장·주문 변경·outcome이 하나의 transaction으로 commit된다. outcome 저장에 의도적으로 예외를 넣었을 때 refund 원장과 주문 누적액이 함께 rollback되었으며, 기존 claim만 남은 event도 새 RPC로 복구되었다. 신규 RPC가 없는 DB는 webhook 503으로 retry하며 위험한 legacy mutation으로 fallback하지 않는다. 실제 PayPal 재전송·운영 분산 동시성 부하는 미실행이다.

## SEC-003 — 주문 참조 누락 시 fail-open

- **근거:** `server/payments.mjs:201`의 기존 조건은 `expected.orderId && customId && mismatch`였다. 금액·통화·상태가 맞으면 custom_id가 없어도 성공했다.
- **재현:** 동일 금액 COMPLETED capture에서 purchase_unit custom_id를 삭제하거나 null/빈 문자열로 만들었다.
- **수정:** expected.orderId가 존재하면 custom_id도 정확히 일치해야 한다. 기존 정상 capture, 다른 주문, 부족/초과 금액, 잘못된 통화 테스트와 누락 참조 회귀가 통과한다.
- **평가:** 함수 수준의 검증 우회는 확인했다. 현재 create API는 custom_id를 지정하고 provider 응답을 서버에서 받으므로, 공격자가 이 응답을 조작하여 실제 타 주문 결제로 연결할 수 있는 외부 공격 경로까지 입증한 것은 아니다.

## SEC-004 — 주문 스냅샷의 공급가 노출

기존 actual place_order 실행으로 buyer-readable set_option.sourcePrice 노출을 재현했다. 신규 `20261105_payment_integrity.sql`은 trigger로 새/수정 주문 snapshot의 해당 키를 제거하고 기존 snapshot도 정리한다. 판매가·수량·상품 원본 공급가는 유지된다. 기존 실제 place_order SQL 및 신규 SQL 로컬 검증을 통과했다. 운영 미적용이다.

## SEC-005 — 분쟁·환불 검토 주문의 출고

기존 admin_update_order에서 open/lost 주문도 출고할 수 있었다. 신규 table trigger는 open/lost 분쟁 또는 payment_review_required 주문의 processing/shipped/completed 전환을 거절한다. 이미 발송된 주문의 운송장 보정·이력을 지우지 않는다. 기존 분쟁은 식별 원장이 없어 별도 legacy review hold로 보존한다. 운영 migration과 관리자 화면을 함께 적용해야 한다.

## SEC-006 — 부분 환불과 원장

기존 refund_order는 p_amount를 무시하여 100 JPY 중 1 JPY만 환불해도 주문 취소·전량 재고 반환했다. 새 `paypal_refunds`는 refund id별 capture/금액/통화/상태를 저장하며 완료된 환불만 누적한다. 중복 환불 id, 통화 불일치, 원금 초과, 필수정보 누락은 검증한다. 부분환불 시 paid 상태와 재고·배송상태를 유지하고 출고 hold를 설정한다. **완료 누계가 실제 paid_amount와 같을 때만** 기존 전액환불 정책으로 미출고 예약을 한 번 반환한다. 발송 후에는 재고·배송상태를 자동 변경하지 않는다. 부분환불 후 실제 반환품·배송수량 처리는 사업 자료가 필요하며 자동 정책을 만들지 않았다. 통화/refund id가 없는 구 refund_order는 fail closed한다. 로컬 SQL 회귀 통과, 운영 미적용이다.

## SEC-007 — 불확실한 capture와 취소 충돌

`begin_paypal_capture`가 provider order binding과 취소 상태를 행 잠금으로 확인하고 durable capture flag를 기록한다. provider POST 응답 유실은 GET으로 재조회하며 확인되지 않으면 HTTP202 PAYMENT_PENDING으로 예약을 유지한다. 동일 request id로 재시도하며 기본 idempotency 보관시간을 넘으면 추가 capture POST를 자동 실행하지 않는다. COMPLETED webhook도 저장된 provider order를 찾아 복구한다. mark_order_paid와 table trigger는 취소/환불 주문의 paid 전환을 거절한다. 구 서버의 fail_order_payment도 PayPal 예약 hold를 남겨 뒤따르는 취소가 재고를 복원하지 못하게 한다.

금액/custom_id 불일치에서는 무관한 capture를 자동 환불하지 않고 검토 hold를 저장한다. 관리자 reconcile API는 provider GET의 COMPLETED/custom_id/금액/통화를 검증한 뒤 담당자·사유·증빙과 함께 hold 해제/정산을 원자 기록한다. 취소/부분·전액 환불/미결·패소·결과불명/legacy 분쟁은 이 경로로 복구할 수 없다. 실제 재고 재확보·반환·환불 결정은 별도 운영 대사 대상이다. 로컬 SQL/HTTP stub 검증 통과이며 실제 결제는 미실행이다.

## SEC-008 — 운영 가격·인가·IDOR 검증 공백

신규 `tests/security-access-matrix.test.mjs`는 실제 checked-in 회원·주문 RLS와 신청 guard, 공급가 제거 가격 뷰를 사용하고 anon/authenticated DB role로 전환한다. fixture의 grant는 의도한 배포값으로 명시했으며 운영 grant를 조회하여 복제한 것이 아니다.

| 검증 항목 | 소스/로컬 결과 | 이번 운영 검증 |
|---|---|---|
| 비로그인 가격·원본 products 접근 | 원본 테이블 권한 거절; 승인 가격 뷰 권한 거절 | 미실행 |
| pending/rejected 가격 접근 | 승인 가격 뷰 0건 | 미실행 |
| approved A/B 가격 접근 | 가격 허용, sourcePrice 제거 | 미실행 |
| A → B 회원/주문/order_items 조회 | RLS로 조회 불가 | 미실행 |
| 회원 자기 is_admin/status 변경 | FORBIDDEN_MEMBER_STATE | 미실행 |
| 회원 직접 원장 INSERT/total UPDATE | 권한·RLS 거절 | 미실행 |
| 관리자 전체 회원/주문 조회 | 허용 | 미실행 |
| API capture의 타인 orderId | 사용자 client 조회 + orders RLS 구조 확인 | 실제 HTTP 세션 2개로 미실행 |
| 사업자 증빙 타인 경로 다운로드 | private bucket·folder/auth.uid policy 소스 확인 | signed URL·실제 Storage API 미실행 |
| 회원 자격 해제 후 가격/세션/기존 cart | 신규 DB 조회는 상태 gate 존재 | 실제 기존 세션·UI cache·HTTP 미실행 |
| 정지 계정·expired/변조 JWT | 일반 상태 gate와 세션 복원 코드 확인 | 실계정·Auth 설정·토큰 만료 검증 미실행 |
| service-role 함수·비밀키 배포 범위 | settlement RPC revoke/grant SQL 확인 | 운영 grants·배포 환경·빌드 secret scan 미확인 |

운영 검증은 익명 → 신청중 → 승인 A/B → 거절/정지 → 관리자 역할의 테스트 계정, non-sensitive fixture 자료, 실제 REST/API/Storage 응답으로 수행하고 **서버의 거절 응답**을 남겨야 한다. UI에서 버튼이 숨겨졌다는 것만으로 통과 처리하면 안 된다. 이 감사는 운영 테스트 계정을 만들거나 고객 주문·증빙을 읽지 않았다.

## SEC-009 — 계정 정지와 권한 회수의 검증 공백

- `members.status` 및 `Member` 타입에는 pending/approved/rejected만 있고 전용 suspended 상태·정지 사유·복구 흐름이 없다. `is_admin()`은 status와 별개로 is_admin을 판단한다.
- `20260913_disable_leaked_demo_accounts.sql`에는 일부 과거 demo 계정 banned_until과 is_admin=false 처리가 있으나 이번 적용 확인은 없다. 일반 계정 정지 기능이나 기존 JWT 즉시 거절을 입증하지 못한다.
- 승인 회수에는 DB 가격 gate가 있지만 이미 브라우저에 전달된 가격·캐시·현재 cart와 관리자 세션은 별도 시험이 필요하다. 정지 시 주문·대금·지원 기록 접근을 어떻게 유지할지도 정책으로 정해야 한다.
- **상태:** 정책·운영 검증 과제이며 정지/토큰 회수 동작은 미수정·미실행이다.

## SEC-010 / SEC-011 — legacy RPC·알림 권한

`20261106_legacy_communication_permissions.sql`에서 unread RPC는 anon/PUBLIC 실행을 회수하고 로그인한 방 소유자/관리자만 허용한다. 기존 메시지 INSERT/UPDATE도 auth user의 sender id와 실제 관리자 role을 검증한다. 알림은 관리자 발신만 INSERT할 수 있고 수신자의 UPDATE는 read 열로 한정한다. 기존 관리자 안내 생성과 수신자 읽음·삭제 동작을 유지한다. PGlite 역할 전환으로 익명 거절, 타인 room 거절, member→admin 위장 거절, 타인 알림 생성 거절, 실제 관리자 발신 및 본인 read 수정을 실행 검증했다. 운영 grants/테이블 상태와의 일치 여부는 미확인이고 migration은 미적용이다.

## SEC-012 — 서명 검증 전 웹훅 본문 buffering 제한

- **근거:** raw Node stream 복구 이후에도 Node helper는 전체 stream을 Buffer 배열에 모았고, 기존 Web 경로도 request.text()로 전체 본문을 읽었다. 서명 검증 전에 공격자가 전송한 본문을 메모리에 담으며, 24MiB 로컬 stream이 그대로 수용되는 것을 독립 리뷰에서 확인했다. 실제 Vercel platform payload 제한·메모리 소진은 측정하지 않았으므로 운영 P1 장애라고 단정하지 않는다.
- **수정:** `server/webhook.mjs`의 MAX_WEBHOOK_BODY_BYTES를 **1MiB**로 두고 Node/Web 모두 선언된 Content-Length와 실제 읽은 byte 수를 검사한다. chunk를 읽다가 초과하면 즉시 읽기를 멈추고 generic PAYLOAD_TOO_LARGE 413을 반환한다. UTF-8은 chunk 경계에서 깨지지 않도록 byte를 합친 뒤 decode한다. Node의 미지원 method도 본문을 읽기 전에 405를 반환한다. body read 오류에는 raw data·내부 오류를 노출하지 않는 generic INVALID_BODY 400을 반환한다.
- **검증:** declared oversize 무읽기·무외부호출, 길이 미선언 chunked 조기 중단, Web reader cancel, 정확히 1MiB 허용, UTF-8 byte 기준 및 기존 서명/재시도 회귀가 통과했다. 실제 localhost Node HTTP 서버에서도 선언 길이 초과와 chunked 실제 초과 모두 응답 연결이 유지되어 413을 수신했다.
- **범위:** 1MiB는 정상 JSON 이벤트 수신을 위한 보수적인 애플리케이션 한도이며 PayPal provider 최대 payload를 검증한 값은 아니다. 운영 payload 분포 확인·배포 후 413 관측은 미실행이다. 이 변경은 서로 다른 dispute 이벤트의 순서·중복 실행 원자성을 해결하지 않는다.

## SEC-013 — 분쟁 원자 처리·순서와 복구

새 webhook RPC는 event, order, dispute row를 한 transaction에서 처리한다. provider dispute id와 resource update_time(없으면 event create_time)을 기록하고, 오래된 CREATED/UPDATED가 최신 RESOLVED를 덮지 못하게 한다. timestamp가 같고 종결 상태끼리 충돌하거나 종결 후 새 open이 오면 자동 우선순위를 추정하지 않고 hold를 남긴다. timestamp/id가 없으면 503으로 retry한다. 복수 분쟁은 open → lost → resolved → won 순으로 보수 집계하며 결과불명 resolved도 검토 대상으로 남긴다. 기존 dispute 상태에 식별 원장이 없으면 legacy hold로 보존한다.

기존 claim만 남은 event 복구, outcome 저장 실패 시 전체 rollback, RESOLVED 선도착 후 오래된 CREATED, 같은 시각 재전달, 종결 후 새 open 및 별도 분쟁 집계 테스트를 실제 SQL로 실행했다. PGlite는 분산 DB의 병렬 부하 실험이 아니므로 운영 동시성/PayPal 이벤트 대사를 완료했다는 의미는 아니다. 신규 migration 적용 및 실제 Sandbox delivery 확인이 남아 있다.

## 검증과 산출물

- `tests/payment-integrity-atomic.test.mjs`: 실제 신규 SQL 환불/분쟁/예약/대사/rollback 검증.
- `tests/paypal-capture-transport.test.mjs`: capture 응답 유실→GET, unknown 202, retry 제한, 구 DB fail closed, 관리자 reconciliation gate 검증. 외부 HTTP는 stub.
- `tests/communication-permissions.test.mjs`: legacy RPC·메시지·알림 역할별 DB 검증.
- `tests/paypal-webhook-transport.test.mjs`: 기존 raw body/서명 거절/본문 제한 및 새 atomic RPC transport 검증.
- `tests/security-access-matrix.test.mjs`: checked-in RLS 역할 행렬. 운영 DB와 일치 여부는 미확인.
- `evidence/payment-completion-tests.txt`: 이번 결제·기존 보안 묶음 실행 결과. 전체 최종 통합 수치는 종합 보고서 기준.
- `PAYMENT_INTEGRITY_ROLLOUT.md`: 구현·관리자 증빙·호환성·적용 순서·공식 PayPal 자료.
- 과거 `evidence/payment-integrity-edge-cases.json`과 `proposals/security-hardening.sql`은 최초 재현/제안 이력이다. 최신 구현은 신규 migration과 이번 SQL 검증 기준으로 평가해야 한다.

운영 DB 적용, 실제 회원 승인/메일/결제/환불/배포는 실행하지 않았다. SEC-008 운영 역할·Storage·JWT·실제 HTTP와 SEC-009 정지/세션 회수 정책 및 운영 검증은 별도 미완료로 유지한다.

## 2026-10-26 신규 경계 교차 검토와 비밀값 검사

운영 미적용18 RPC에서 action누락/null이 관리자 분기를 건너뛰어 바이어가 검토를 저장할 수 있는 P1을 합성 PostgreSQL로 재현했다. 요청 object/크기/action타입·허용목록과 save직전 관리자검사로 수정하고 바이어·nullable권한·잘못된본문·무한시각을 회귀한다. 번역 원본 변경 뒤 VERIFIED가 유지되던 지문 누락도5개 실제번역필드를 포함하고 변경→NEEDS_REVIEW/값UNKNOWN을 검증했다. [상세](PRODUCT_REVIEW_LOCAL.md), [교차검토 실행](evidence/2026-10-25/product-review-dispatch-security.log). 실제 운영에 적용한 취약점이라는 주장이 아니다.

추가 읽기 전용 검사는 현재 저장소의 reachable163commit에 있는1031개 source/config/document text blob(1MiB이하), 현재text·감사로그·client JS/HTML/CSS(최신 검사 건수는 JSON 참조)를 검사해 설정된 private값과 인식패턴(private key/GitHub/AWS/service-roleJWT)의 일치0개를 기록했다. 원문/snippet/비밀값은 저장하지 않았다. [검사 범위/결과](evidence/2026-10-26/secret-boundaries-local.json). 알지 못하는 과거키/entropy·binary/큰text/도달불가Git객체·제공자유효성은 별도이며 저장소전체가 안전하다는 인증이 아니다. 최종build후다시실행한 수치는 같은 JSON을 기준으로 한다.
