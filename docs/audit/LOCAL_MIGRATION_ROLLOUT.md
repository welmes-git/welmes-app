# 새 거래 기능의 적용·복구 계획

**배포 후 갱신:** 이후 사용자의 배포 요청으로2026-10-26 운영 앱과 신규DB migration14개를 반영했다. 새 배포본 도메인 전환·기존13주문 금액/상태 보존·익명 권한 거절·운영 브라우저 smoke를 확인했다. [배포 결과와 남은 검증](RELEASE_2026-10-26.md)을 최신 상태로 사용한다. 아래의 미배포 표현은 배포 요청 이전 감사 기록이다.


2026-10-19. 이 문서는 검토용이다. 운영 DB와 배포는 변경하지 않았다. 기존 운영의 migration 이력·권한·함수 정의가 로컬과 일치한다는 증거가 없으므로 실행 명령을 일괄 적용하지 않는다.

| 순서 | 신규 파일 | 실제 변경 / 주의점 |
|---|---|---|
| 1 | 20261105_payment_integrity.sql | 환불·분쟁·대사 원장, 원자 웹훅, provider 바인딩·capture 예약, 주문 비용 snapshot 제거·출고 gate. 기존 취소/paid 및 분쟁 행은 보류될 수 있으므로 영향행 dry run·담당자 대사가 필요 |
| 2 | 20261106_legacy_communication_permissions.sql | 지원 메시지 발신·unread RPC·알림의 권한 축소. 기존 관리자/수신자 시나리오 대조 필요 |
| 3 | 20261107_commercial_rfq.sql | 본인 RFQ, 버전·발행·수락·만료, 조건 증빙과 고정 견적→은행 대기 주문 전환. 실제 합의 없는 자동 승인·실결제 없음 |
| 4 | 20261108_atomic_receiving.sql | 원자·부분·중복 방지 입고와 공급 예외 확인. 기존 수동 입고 자료/정산 기준 대조 필요 |
| 5 | 20261109_member_country_identifiers.sql | 국가 식별자 저장 범위 확장. 국가별 거래·배송·규제 허용으로 해석 금지 |
| 6 | 20261110_trade_documents.sql | 수락 견적 원본으로 서류 초안/증빙 확인/불변 발행. 확인되지 않은 값은 발행 차단 |
| 7 | 20261111_commerce_relations.sql | 현재 클라이언트가 사용하는 cart_items/reviews 명시 스키마와 본인·승인 RLS. 기존 동명 테이블 구조 먼저 대조 |

## 2026-10-25 추가 적용 단위

위11까지의 SQL 뒤에 다음3개를 별도 검토한다. 운영에는 적용하지 않았다.

| 순서 | 파일 | 변경·위험/복구 경계 |
|---|---|---|
| 12 | 20261112_member_suspension.sql | suspended/이전상태·revision·사유·감사·서버차단. 기존 status constraint/trigger/승인메일정의와 현재권한을 비교. 관리자 정지 금지. 실제Auth revoke는 아님 |
| 13 | 20261113_operations_health.sql | 관리자 SELECT 집계. 누락자료는 UNAVAILABLE, 개인/가격/secret 비반환. 자동 재시도·해제·알림 없음 |
| 14 | 20261114_paypal_creation_recovery.sql | 생성 시작/hash/최초시각·미결 취소차단·binding확정후생성flag해제. API/프런트 create version과 동시 호환검토. 과거hash없는주문/기한지난미결은담당자대사 |

68개 migration의 전체 격리 설치·복원과 신규health호출을 검증했다. 실제 운영과 동일한 clone/백업 복원을 뜻하지 않는다. [계정](ACCOUNT_CONTROLS_LOCAL.md), [운영확인](OPERATIONS_HEALTH_LOCAL.md), [결제생성복구](PAYPAL_CREATION_RECOVERY_LOCAL.md). 새원장과감사를삭제하거나정지회원이전상태를추정하는 rollback을하지않는다. 실제Auth/메일/제공자/기존운영함수와상태를대조한다.

파일의 실제 이름과 최신 SQL을 배포 리뷰 때 다시 확인한다. 미래 날짜의 파일명은 적용 사실을 뜻하지 않는다. 각 파일은 기존 소스를 보존하는 추가 migration이다. `docs/audit/proposals/security-hardening.sql`의 관련 보호는 20261105에 승격되었으므로 제안 파일을 별도로 중복 실행하지 않는다.

신규 서버 API와 결제 SQL은 한 릴리스 단위로 다룬다. 새 결제 RPC가 없는 DB에서는 API가 503으로 차단된다. SQL만 적용하거나 API만 먼저 바꾸면 결제가 중단될 수 있다. 기존 웹훅 처리 경로로 위험하게 fallback하지 않는다.

신규 설치는 Supabase 기본 Auth/Storage/roles/extensions 준비 후 `supabase_schema.sql` → `supabase/bootstrap/commerce-relations.sql` → 적용 대상 migration 순서다. 오래된 demo 계정 차단 SQL은 정상 관리자 존재를 요구한다. 로컬 테스트의 가짜 관리자를 운영에 복사하지 않는다. 기존 운영에는 bootstrap을 무조건 실행하지 않고 동명 테이블·constraint·policy를 비교한다. 실제 Supabase와 격리 PGlite의 플랫폼 차이를 점검한다.

배포 전 비식별 clone에서 실제 운영 함수·grants·스키마를 복원하고 대상 행수, trigger 실행시간, 잠금, 주문/세금/통화/예약 보존을 검증한다. 실제 Sandbox 거래·서명·웹훅 재전송·환불·메일 test 수신자·Storage·JWT 회수를 확인한 뒤 동일 artifact를 staging에서 확인한다.

롤백은 이전 앱 artifact로 되돌릴 수 있으나 새 결제 원장을 삭제하지 않는다. 새 함수/trigger의 권한과 호환성을 비교해 clone에서 검증한 forward fix를 적용한다. 구버전의 부분환불 전액복원, unknown capture 재고 해제, 원가 노출로 되돌아가는 DB rollback은 허용하지 않는다. 보류 주문은 담당자가 제공자 거래와 대사하고, 취소·부분환불·미확정 분쟁은 자동 해제하지 않는다. 운영자와 승인 기록 없이 재고를 재할당하거나 환불을 생성하지 않는다.

## 2026-10-26 후속 적용 단위15~18

| 파일 | 변경과 적용 시 확인할 점 |
|---|---|
| 20261115_supply_evidence.sql | 추가 공급 관찰·복수 offer·구매 규칙·불변 개정/철회·초안 견적 연결. 기존stock/가격/PO 공급자 자동이관 없음. 상품·옵션 ID/단위·공급중단·원가 권한/중복/대량자료/잠금 검토 |
| 20261116_fulfilment_ledger.sql | 패키지/배송/반품 원장·구매 단위 한도·물리 증빙·CAS/멱등. 최신 웹훅 함수의 **전액환불 예약 반환**을 출하 차감 방식으로 보강하므로05 실제 함수 정의를 비교하고 다르면 중단. 부분출하 주문/이전수기tracking·환불/분쟁·원주문 동결을 함께 대사 |
| 20261117_commerce_measurement.sql | 관리자 읽기 전용 기간/코호트·통화/목적국별 금액·오류진단과2개 index. 운영 큰 테이블의 index 생성 잠금/시간·조회비용/권한을 clone에서 측정. 숫자를 회계/수익성으로 승인하지 않음 |
| 20261118_product_review.sql | 상품 원본 지문·facts/목적국 검토·불변 견적 연결·주문 snapshot·출하 재확인. 16이 런타임에 helper를 조회하므로16까지 먼저 적용하면 bound review 없는 과거 범위로 동작.18과 UI를 함께 검증한 릴리스로 취급 |

전체72 migration을 baseline/bootstrap부터 격리 PostgreSQL에 실제 설치하고, 같은 DB의 신청/승인→공급/구매/상품 검토 연결→견적 발행/수락→입금→부분/전체 출하→서류, 별도 결제/환불→전체dump복원/replay를 검사했다. 추가로 부분출하 후 전액환불의 미출하 예약분만1회 반환, 반품 실입고의 자동 재고/환불 변경 없음도 검사한다. 실제 다중 세션·플랫폼·백업/기존 수기 자료 복원과 동일하지 않다.

검토된 운영 백업·격리clone·실제Sandbox/수신자·담당자 인수 후 원문이 요구한 별도 운영 적용 승인을 받는다. 새 원장/증빙/수락/반품/환불을 DROP하거나 과거 shipped 주문에 수량을 추정 backfill하지 않는다. 앱 rollback은 이전 artifact와새 DB 열/트리거 호환성을 먼저 확인하고, 이미 부분출하한 주문을 구버전 수기 출하로 처리하지 않는다. 신기능 진입을 제한하고 기록을 보존한 forward fix를 우선 검토한다.16 후05의 예전 전량 재고반환 함수를 복원하는 rollback은 금지한다. 제공자 재전송·운영 기록을 계속 보존한다.
