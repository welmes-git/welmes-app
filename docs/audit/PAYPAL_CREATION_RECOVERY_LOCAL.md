# PayPal 주문 생성 응답 유실 복구

2026-10-25 JST. SEC-007과 원문09·11·19의 남은 로컬 복구 경계를 보완했다. 운영 DB·제공자·실제 고객 상태는 변경하지 않았다. 현재 환경은 LIVE 결제 설정이며 격리 DB/테스트 수신자는 확인되지 않아 실제 외부 쓰기 시험을 실행하지 않았다. [값을 숨긴 환경 점검](evidence/2026-10-25/environment-preflight.json).

## 발견한 공백

기존 API는 provider 생성 요청의 응답을 잃거나 binding 저장이 실패하면 “provider가 주문을 만들지 않았다”고 간주해 예약 취소를 시도했다. 또한 브라우저는 provider ID를 받은 뒤에만 탭의 sessionStorage에 저장했다. 응답 이전 새로고침에서는 주문 참조를 복구할 수 없었다. 기존 ID가 있는 재시도에서도 provider 생성 POST를 반복하는 경로가 있었다.

이는 실결제 장애를 발생시킨 실험이 아니라 코드/격리 SQL/가짜 HTTP 응답으로 확인한 상태전이 문제다.

## 새 동작

- 브라우저는 요청 **전** 회원별 localStorage에 요청키와 상품ID/옵션ID/수량의 서명을 남긴다. 결제 secret·JWT·가격·배송지·문의 본문은 이 복구 레코드에 저장하지 않는다. 기존 sessionStorage 형식도 읽는다.
- 생성 실패/응답 유실 후에는 같은 참조의 확인 화면을 제공한다. 다른 계정의 키를 사용하지 않으며, 다른 탭의 저장 변경을 수신한다. 이것을 모든 브라우저/분산탭의 전역 잠금이라고 주장하지 않는다.
- 서버 `recover`는 Auth 사용자→본인 member_id→본인 주문/요청키 순서로 조회한다. provider의 주문 리소스에서는 GET만 사용한다(OAuth token POST는 별도 인증 요청이다). 다른 회원의 주문은 복구되지 않는다.
- provider가 이미 COMPLETED이면 GET 검증으로 정산하며 재capture POST를 하지 않는다. APPROVED이면 바이어가 확인 버튼을 누른 뒤 기존 주문의 capture를 진행한다. CREATED/PAYER_ACTION_REQUIRED는 SDK에서 **기존 provider ID**의 승인을 이어간다. 조회만으로 생성·승인·capture하지 않는다.
- provider ID 저장 전 실패한 주문은 `resume_create`에서 기존 DB 금액과 동일 요청 참조로 재개한다. 새 WELMES 주문이나 새 가격을 만들지 않는다. 프런트에서 전달한 금액·배송지로 기존 주문을 바꾸지 않는다.
- `20261114_paypal_creation_recovery.sql`은 행 잠금, 정규화한 요청의 SHA-256, 최초 시작시각과 생성 미결 상태를 저장한다. 같은 키의 다른 payload는 거절하고, hash가 없는 과거 reused 주문은 임의 결합하지 않는다. 유실된 결과에 대해 원래 시작으로부터6시간 이후·시각 미확인/미래이면 자동 provider 재생성을 차단한다. 이는 provider 보관기간 상향을 가정하지 않는 보수적 제한이다.
- binding이 저장되면 생성 미결 flag를 해제한다. capture는 별도의 미결 flag·금액 검증을 사용한다. 생성 결과가 아직 불확실한 상태에서는 예약 취소·해제를 차단한다. 실제 provider 실패/종료·정책에 따른 정리는 담당자 대사 대상이다.
- PayPal 생성이 미결이면 은행송금으로 같은 checkout을 오인 확정하지 않는다. 완료시에도 현재 cart의 상품/수량이 원래 서명과 다르면 새 cart를 지우지 않는다. 계정이 바뀐 뒤 도착한 완료 응답도 현재 cart를 지우지 않는다.

## 검증

실제SQL의 hash 충돌·최초 deadline 보존·지연 재생성 차단·미결 취소 차단·binding후flag해제·서비스 권한을 검사했다. API의 응답 유실→예약보존→같은키 재개→기존binding 재사용·타인거절·DB미적용차단, 브라우저의ID없는복구·기존결제재확인·새cart보존을 실행했다. [결제 회귀](evidence/2026-10-25/paypal-recovery.log) · [최신SQL/설치](evidence/2026-10-25/recovery-schema-final.log) · [브라우저](evidence/2026-10-25/checkout-browser.log). 마지막 전체 집계는 [진행표](PROGRESS_2026-10-25.md)를 기준으로 한다.

## 한계와 적용

실제 SDK popup·PayPal Sandbox·서명·지연·다중기기/탭 경합·Auth/Storage의 운영 검증은 남는다. 브라우저 저장 불가·지워진 저장소·hash가 없는 과거 주문·기한이 지난 미결 건은 기존 주문 이력과 관리자/제공자 대사가 필요하다. 요청키를 알 수 없는 거래를 자동 추정해 재생성하거나 일괄 취소하지 않는다. 정지 이전 결제·환불의 정산 기록을 새로운 구매 권한과 구분한다.

신규 create API는 recovery version RPC가 없는 DB에서 주문 생성 전에503으로 차단한다. 20261105와14의 함수/trigger/grants·기존 binding을 clone에서 검토하고 API/프런트와 호환 릴리스해야 한다. 이전 위험한 생성 실패 취소 동작으로 rollback하지 않는다. 운영 적용은 별도 검토·승인 대상이다.
