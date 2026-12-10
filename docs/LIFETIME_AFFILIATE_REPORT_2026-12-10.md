# WELMES Lifetime Affiliate — 구현·검증 보고서

2026-12-10 · 최종 운영 공개 판정: **NO GO**

핵심 통합 구현, 실제 SQL 통합, 독립 PostgreSQL 동시성, 로컬 브라우저와 Supabase Staging 롤백 금융 검증을 수행했다. 운영 DB는 읽기 전용으로 조사했으며 변경·배포·기능 공개·실제 결제·환불·송금·고객 알림을 실행하지 않았다. Staging의 신규 스키마와 합성 금융 기록도 커밋하지 않았다. 실제 hosted Auth 이메일/OAuth와 새 기능을 배포한 Sandbox 전체 브라우저 경로, 운영 정책·법률·개인정보 승인이 남아 있으므로 운영 공개를 승인할 수 없다.

## 1. 실제 기존 구현 상태

소스와 최종 설치 SQL을 직접 조사했다. 기존 계정은 `affiliate_accounts`이며 고객·주문 주체는 `members` / `orders.member_id`다. `affiliate_links`의 `/r/:code`가 상품으로 이동하고, 별도 동의 후 서명된 HttpOnly 쿠키와 `affiliate_click_events`를 연결한다. 상품 구매 귀속은 24시간 내 마지막 유효 클릭 하나를 주문에 고정하고 링크 상품에 일치하는 주문 라인만 적립한다.

수수료는 실제 서버 주문 스냅샷의 세전 도매 상품단가 × 구매수량이며 `floor(net_minor × bps / 10000)`로 JPY 정수를 계산한다. 배송비·세금·관세는 이 상품 기준에 포함하지 않는다. 현재 엔진에 없는 별도 쿠폰 배분·환율·마진 정책을 새로 만들지 않았다. 가격에 이미 반영된 할인은 주문 가격 스냅샷을 따른다.

검증된 PayPal/은행 입금 → 기존 적립 원장 → 배송 증빙·분할 배송·반품 보류 → 월 마감 → 예약·독립 승인·지급 증빙·불명확 결과 대사가 연결되어 있다. 환불은 상품별 독립 승인 후 목표 수수료와 기존 누적 원장의 차이를 새 Adjustment로 적는다. 기존 기준선 8개 테스트와 118개 마이그레이션 설치를 먼저 통과시켰다.

## 2. 발견한 차이와 문제

- 1%라는 확정 사업 정책과 달리 기존 DB 기본값·Staging 상품 규칙·화면·테스트에는 2% 및 1~3% 파일럿이 남아 있었다. 최초 Lifetime 활성화 때 향후 상품 정책을 100bps로 전환하고 감사 기록을 남긴다. 이미 고정된 주문 요율과 원장은 변경하지 않는다.
- 운영과 Staging의 기존 핵심 함수 해시는 같지만 상태는 다르다. 운영은 계정·링크·원장 0건, 모든 Affiliate 플래그 false, 반품 보류 NULL이다. Staging은 Affiliate 2개, 링크 3개, 귀속 10개, 원장 20건, 실제 지급 원장 0건이며 기존 상품 규칙은 200bps다.
- 운영에는 Supabase migration ledger가 없었다. 전체 migrations 재실행을 금지하고 정확한 기존 릴리스와 신규 변경의 해시를 별도로 대조해야 한다.
- 양 환경 모두 Organization/Business Account 관계가 없다. 사업자별 직원·권한 이전 모델이 지원되는 것으로 가정하지 않았다.
- Supabase의 pgcrypto는 `extensions`, 로컬 설치는 `public`에 존재할 수 있다. 신규 함수도 설치 시 실제 스키마로 고정했다.
- 기존 UI는 일반 초대 링크를 상품 링크처럼 재활성화할 수 없었다. 링크 유형에 따른 검증을 추가했다.
- 기존 법률 문서는 시행일·운영 정보·국외 처리·보관 기간이 미확정인 한국어 초안이다. 기존 보고서의 GO 문구를 법률 승인으로 사용하지 않았다.

## 3. 최종 아키텍처

```mermaid
flowchart LR
  P[기존 상품 링크 /r/code] --> T[동의와 서명 쿠키]
  I[WELMES 초대 /r/code] --> T
  T --> C[서버 검증 최초 유효 추천 후보]
  C --> S[불투명 가입 증표 → 신규 Auth INSERT]
  S --> R[인증 완료 → 영구 회원 추천]
  R --> O[서버 주문 시 상품 우선 · 추천 보완]
  T --> O
  O --> L[상품 라인당 하나의 불변 귀속]
  L --> F[기존 수수료 · 원장 · 배송 · 환불]
  F --> M[기존 JPY 월 마감 · 지급 · 대사]
```

하나의 Affiliate 계정·원장·잔액·지급 계좌·정산 경로를 사용한다. 추천 관계는 금융 이벤트가 아니며 가입 보상도 발생시키지 않는다.

## 4. 기존 인프라 재사용

계정/참여 승인, 상품 검색·규칙·링크, 쿠키 서명·동의 철회, 실제 주문 가격·재고·멱등성, 결제 검증, 수수료 정수 계산, append-only 원장, 배송·환불 검토, 월 마감·예약·독립 승인·지급·불명확 결과 대사, 위험 플래그, 감사 로그, 기존 대시보드와 관리자 UI를 재사용했다. 새로운 금융 엔진·지갑·출금 시스템·가입 폼·랜딩 페이지는 만들지 않았다.

## 5. 신규 구현

최초 추천 후보, 서버 가입 증표, 신규 Auth 가입 시점의 후보 결합, 이메일 확인 후 관계 확정과 워커 재시도, 영구 회원 추천, 일반 초대 링크, 상품 우선·평생 추천 보완 귀속, 중복 적립 방지 제약, 고정 1% 활성화 경계, 집계·유입·월별·링크별 기여, 직접 추천 보상, 개인정보 제한, 기존 위험 검토 연계를 추가했다.

## 6. 기존 상품 링크

기존 `/r/:code`와 코드·토큰 형식은 유지한다. 상품의 마지막 클릭 정책을 바꾸지 않고 별도의 불변 최초 추천 후보를 기록한다. 상품·홈·다른 페이지·장바구니를 탐색한 뒤 가입해도 서명 쿠키를 서버가 확인한다. 과거 클릭을 신규 영구 추천 데이터로 backfill하지 않는다.

## 7. 일반 초대 링크

같은 `affiliate_links`에 `invitation` 유형을 추가하고 파트너당 하나의 링크를 발급한다. `/r/:code`가 기존 홈 `/`으로 연결된다. 서버가 활성 파트너, 승인 정책, Lifetime 약관 수락, 신규 링크/획득 플래그를 검증한다. 비활성화·재활성화도 기존 링크 제어를 사용한다. 별도 회원 추천 계정은 없다.

## 8. 영구 관계

`affiliate_member_referrals.member_id`는 UNIQUE이며 추천인·고정 100bps·정책 버전·유입·최초 상품·가입/확정 시점을 저장한다. **만료 열이나 미구매 기간 종료 로직이 없다.** UPDATE/DELETE는 불변 트리거로 거절한다. 일반 관리자에게 추천인 재배정·삭제 API를 제공하지 않는다.

인증 전에는 서버 난수 증표의 해시를 최초 후보에 결합한다. 신규 Auth INSERT가 없던 기존 계정은 claim을 만들 수 없으므로 로그인·OAuth 재시도로 소급 귀속되지 않는다. 증표와 claim의 행 잠금·UNIQUE로 중복 요청을 처리한다. 후보 만료 전 가입에 결합했다면 이메일 확인이 나중에 이뤄져도 계약 확정에서 후보의 시간 만료를 다시 적용하지 않는다. 워커는 미확정 인증 완료 claim을 재처리한다.

현재 주문 주체는 회원 계정이다. 기존 사업 국가·번호가 같은 다중 계정이나 Affiliate 자신의 사업자와 일치하면 사람의 검토와 기존 파트너 지급 보류를 요구한다. IP·주소만으로 자동 거절하지 않는다. 조직별 단일 계약·직원 이관 기능을 새로 구현한 것으로 간주하면 안 된다. 동일 사업자의 복수 계정 승인/이관 운영 기준을 공개 전에 확정해야 한다.

## 9. 귀속 우선순위

유효한 기존 상품 귀속 → 일치하지 않은 나머지 적격 라인에 영구 직접 추천 → 귀속 없음 순이다. 주문당 상품 귀속 하나를 선택하는 기존 범위는 유지한다. 하나의 복수 상품 주문에 상품 귀속과 Lifetime 보완 귀속이 함께 있을 수 있지만 경제적 상품 라인은 겹치지 않는다. 같은 Affiliate가 양쪽 원인이어도 한 라인에 하나만 적립한다. 상품 클릭으로 기존 영구 추천인을 바꾸지 않는다.

## 10. 중복 방지 근거

`affiliate_order_lines(order_item_id)` UNIQUE가 유형과 무관한 경제적 단위를 보호한다. 원장에는 라인당 accrual 하나, confirmation 하나를 강제하는 partial UNIQUE를 추가했다. 기존 이벤트/원장 idempotency key와 주문 재시도 잠금을 유지한다. `affiliate_order_attributions(order_id, commission_type)`가 유형별 스냅샷 하나를 보장하며 라인-주문 및 원장-파트너 일치도 DB 트리거가 검사한다. 기존 Adjustment/Reversal은 별도 append 이벤트로 계속 허용한다.

## 11. 마이그레이션

| 파일 | 내용 |
| --- | --- |
| `20270114_affiliate_lifetime_acquisition.sql` | 꺼진 획득/초대 플래그, 최초 후보·증표·신규 claim·영구 관계, RLS/권한, 초대, Auth 결합/재시도, pgcrypto 위치, 링크 제어 |
| `20270115_affiliate_lifetime_commission.sql` | 귀속 유형·추천 FK, 라인/원장 UNIQUE, 주문 래퍼, 기존 엔진 재사용, 스냅샷 검증 |
| `20270116_affiliate_lifetime_reporting.sql` | 개인정보 제한 집계, 유형별 이력, 월·링크·Affiliate별 실적, 원장 중복 집계 방지 |
| `20270117_affiliate_lifetime_rate_boundary.sql` | 최초 활성화의 향후 1% 정책 전환·감사·경계 보호, 직접 추천 고정, 사업자 검토, 안정적인 파트너 잠금 순서 |

기존 테이블을 삭제·재생성하지 않는다. 기존 주문·수수료를 재계산하거나 과거 가입자를 이전하지 않는다. 기존 one-order UNIQUE는 두 귀속 헤더를 지원하도록 교체하고 더 강한 경제적 라인 UNIQUE를 추가한다. 동일 SQL의 무단 재실행 대신 migration ledger/릴리스 해시와 선행 조건을 확인한다. 실패/재적용을 강행하지 말고 전체 트랜잭션을 롤백해야 한다.

## 12. 원장·정산 통합

새 유형도 기존 `affiliate_order_lines.direct_rate_bps=100`을 소비한다. 별도 원장 유형으로 금액을 한 번 더 더하지 않는다. confirmation·payout은 추가 수익이 아니라 상태/정산 이벤트다. 로컬과 hosted Staging에서 ¥200,000 적격 상품 → ¥2,000 적립·배송 확정·월 마감·가상 지급 → ¥50,000 부분 환불 → −¥500 Adjustment → 지급 ¥2,000 보존·잔액 −¥500을 확인했다. Staging은 전부 롤백, 실제 자금 이동은 없다.

## 13. 보안·Fraud

클라이언트가 추천인 ID/요율을 지정하지 않는다. 가입 API는 정확한 Origin과 서명 쿠키를 검사하고, OAuth용 완료 API는 서버 `getUser`로 확인한 신원만 사용한다. 난수 증표는 일회 결합하고 동일 touch 발급은 20개로 제한한다. bot/preview/prefetch는 추적하지 않는다. 원시 claim·touch·증표는 일반 사용자/서비스 역할에 직접 공개하지 않고 필요한 서버 RPC만 허용한다. 파트너에게 raw 회원 관계, 연락처, 구매 상품 목록을 공개하지 않는다. 신규 추천 생성 권한은 서비스 전용이며 기존 계정의 강제 소급 귀속·다단계 수수료가 거절된다.

## 14. 기존 Regression

전체 회귀 최종 확장 실행은 **701 PASS / 0 FAIL / 2 SKIP**였다. 선택적 실제 DB 테스트 2개 중 이번 Lifetime 독립 세션 테스트는 별도 전용 실행에서 PASS했다. 다른 기존 지원 DB 선택 테스트는 미실행이다. 샌드박스에서 로컬 지원 서버 테스트가 Node native assertion으로 실패했으나 동일 안전 러너를 localhost 실행 권한으로 재실행해 14개 모두 통과했고 전체 회귀도 재실행했다. 소스 변경으로 이 실패를 숨기지 않았다.

기존 Affiliate 사용자/관리자 브라우저 3개, 가입 브라우저 4개, 최종 SSR/HTTP 13개가 통과했다. SSR의 과거 3% 문구 기대값을 새 1% 설명으로 갱신했다. lint, API·앱 TypeScript, production build, migration 순서 검사도 통과했다. 122개 전체 SQL 설치와 기존 결제·배송·부분 환불·지급 후 환불·정산·권한 통합 테스트가 통과했다.

## 15. 실제 브라우저 검증 범위

격리 Chromium과 실제 체크인 SQL을 연결해 기존 파트너 로그인·초대 복사, 상품 링크 동의·쿠키, 다른 상품/홈 탐색 후 가입, 인증 후 관계, 새 브라우저에서 다른 상품 체크아웃, 다른 Affiliate 상품 우선과 Lifetime 보완, 쿠키 삭제 후 직접 구매, 파트너 익명 집계를 확인했다. 모바일 390px와 데스크톱 1440px 화면을 저장·검토했다.

이 로컬 서버는 Supabase Auth 전송과 세션만 합성한다. 주문·추천·원장·RLS 조회는 실제 SQL이다. 메일은 로컬에서 억제했고 외부 네트워크를 차단했다. 실제 hosted 이메일 수신/OAuth 제공자/PayPal Sandbox 결제까지 하나의 브라우저로 검증한 결과로 해석하지 않는다. 기존 Chrome 확장 환경은 제공되지 않았고 시도한 `@openai/cua` import는 `Module not found`였다. 기존 로그인 프로필은 건드리지 않았다.

## 16. 장기 지속성

로컬 안전 테스트 데이터로 가입·확정 시각을 5년·10년 전으로 설정한 뒤 별도 주문을 생성했고, 쿠키와 획득 플래그 없이 100bps 스냅샷을 확인했다. hosted Staging에서는 10년 전 관계의 실제 주문·배송·수수료를 검증했다. 이는 시간 만료 조건 부재의 검증이며 향후 10년간의 서비스 가동 보장은 아니다.

## 17. Supabase Staging

정확한 격리 ref `zkzxrpfmoskwhitkaudu`에서 신규 SQL을 단일 트랜잭션으로 적용하고 합성 Auth 사용자·파트너·상품·정책을 생성해 상품/초대 가입, 우선순위, 직접 재구매, 배송, 확정, JPY 월별 정산·독립 승인·가상 지급과 지급 후 환불을 확인했다. **모든 합성 승인·테이블·주문·금융 이벤트는 ROLLBACK**했다. 기존 계정·링크·원장 건수/합계, 설정, 핵심 함수 해시가 이전과 일치하는 후속 읽기를 확인했다. Staging에 새 기능을 영구 설치하거나 공개 배포한 것은 아니다.

## 18. Unit Economics

Affiliate 고객 획득·구매 전환·반복 구매, 유입별 가입 수, 적격 구매액, 월별 매출, 상품/Lifetime 비용, 링크별 장기 기여, 관측 구매액/추천 회원, 관측 수수료/획득 회원, 수수료/귀속 적격 매출을 집계한다. 획득비용 지표는 관측 제휴 수수료만 포함하며 광고·운영비 전체 CAC나 미래 CLV 예측이 아니다. 기준이 다른 전체 매출·회계 순매출로 표기하지 않는다.

검증된 원가·공헌이익의 불변 스냅샷은 없으므로 gross profit 및 contribution margin은 미확정으로 둔다. 제공자 원가나 과거 공급 가격을 실제 주문 원가로 추정하지 않았다. 1% 매출 수수료는 매출총이익률 5%일 때 총이익의 20%, 2%일 때 50%, 1%일 때 100%를 소진한다. 1% 미만이면 다른 비용 전에도 손실 가능성이 있다. 가격 변경이나 새 저마진 제외 조건을 도입하지 않았다. 확정된 원가·물류·결제비용 수집과 대량/특가 주문 분석이 후속 과제다.

## 19. 화면

기존 Partners 안에 Share & Earn(상품/초대), Lifetime Referrals, 유입·구매·반복·월별·링크별 실적, 유형 필터와 주문/원장 근거를 추가했다. 기존 잔액·지급 화면을 사용한다. Lifetime 이력에서 상품 ID를 숨긴다. 관리자에는 관계·Affiliate별 지표·전환·반복·비용과 기존 위험/감사/보류/정산 기능을 연결했다. 새 패널은 en/ja/ko와 기존 영어 fallback을 사용한다. 전체 기존 Affiliate 화면이 13개 언어로 완전 번역됐다고 보고하지 않는다.

## 20. 약관·개인정보

Partners 설명과 기존 한국어 약관/개인정보 초안에 Lifetime 의미, 1%, 성립·적격 산정, 상품 우선·중복 제한, 환불/차지백, 직접 추천, 광고 표시, 추적·영구 관계, 개인정보 제한과 기존 권리 보호를 추가했다. 시행본·법률 판단으로 표시하지 않았다.

일본 APPI와 적용 거래국 규정, 국외 처리·수탁, trace/claim 삭제 주기, 영구 계약·회계 기록 보존 근거, 동의 철회와 이미 성립한 계약의 관계, 계정 삭제/탈퇴, 사망·법인 승계·자격 종료, 정책/프로그램/회사 종료와 기존 권리, 세무·원천징수·송금 국가·광고 표시·우선 언어에 전문가 승인이 필요하다. 현재 관계 FK는 임의 삭제를 막으므로 삭제 요청은 익명화/계약 권리 보존 절차를 확정한 뒤 처리해야 한다.

## 21. Feature Flag·활성화

`lifetime_acquisition_enabled`와 `invitation_links_enabled`는 기본 false다. 승인된 Lifetime 정책과 `lifetime-1` 수락이 신규 획득을 막는다. 최초 활성화 RPC가 향후 상품 요율을 100bps로 맞추고 신규 주문의 고정 요율 경계를 감사한다. 이후 요율·직접 단계·경계를 설정만으로 소급 변경할 수 없다. 자세한 절차는 [운영 전환 Runbook](LIFETIME_AFFILIATE_RUNBOOK.md)에 기록했다.

## 22. 롤백·복구

신규 획득과 새 링크 제공을 중단하고 관계·주문 스냅샷·원장·정산은 보존한다. 상품 귀속 플래그나 신규 가입 플래그를 끄더라도 기존 Lifetime 주문 스냅샷은 DB에서 계속 처리한다. 지급은 기존 보류/정산 플래그로 통제하고 위험 검토·재처리 근거를 남긴다. 기존 raw 주문 함수를 다시 공개하거나 신규 DB 스키마를 삭제하는 다운 마이그레이션은 사용하지 않는다. 원장 재작성·운영 DB 전체 복원은 일반 코드 롤백 방법이 아니다.

## 23. 남은 위험·미완료와 NO GO 조건

1. 실제 hosted Auth 이메일 확인과 OAuth 가입을 새 배포에서 검증해야 한다. 현재 소스에 기존 OAuth 제공자 UI가 없으며, 추가한 완료 어댑터를 제공자 설정 검증으로 간주하지 않는다.
2. 새 버전의 hosted 브라우저 → 결제 Sandbox → 배송 → Dashboard → 정산 전체 흐름과 제공자 webhook 재전송을 수행하지 않았다. 기존 보고서의 provider 결과는 이번 버전의 PASS가 아니다.
3. Staging은 롤백 리허설이다. 영구 설치/배포·실제 스케줄 워커·재시도 관측·경보·대표 데이터량 성능 검증이 남아 있다.
4. 사업자 다중 직원/동일 업체의 기준, 정당한 정정·이의제기, 개인정보 삭제/보존과 기존 계약 권리 보호 절차가 필요하다.
5. 원가/마진 실증, 국제 세무·광고·지급·계약·보관 정책과 시행본·필요 번역 승인이 없다.
6. 시작 작업 트리는 광범위한 기존 미커밋 수정과 이전 릴리스 의존 파일을 포함한다. 현재 `main`은 `1902ea7`이고 배포 문서의 `f40ac796...` 객체는 로컬에 없다. 운영 후보 소스·이전 수정과의 병합/출처 대조 없이는 배포하지 않는다.

## 24. 주요 파일·증거

- DB: [획득 기반](../supabase/migrations/20270114_affiliate_lifetime_acquisition.sql), [수수료 통합](../supabase/migrations/20270115_affiliate_lifetime_commission.sql), [보고서](../supabase/migrations/20270116_affiliate_lifetime_reporting.sql), [요율·보안 경계](../supabase/migrations/20270117_affiliate_lifetime_rate_boundary.sql)
- 서버/가입: [affiliate-signup API](../api/affiliate-signup.ts), [서버 처리](../server/affiliate-signup.mjs), [기존 링크](../server/affiliate-click.mjs), [가입 연결](../src/lib/db.ts), [인증 callback](../src/App.tsx)
- 화면: [통합 Partners](../src/pages/Partners.tsx), [Lifetime UI](../src/components/LifetimeAffiliate.tsx), [관리자](../src/components/admin/AffiliateCenter.tsx), [관리자 지표](../src/components/admin/LifetimeAffiliateReport.tsx)
- 테스트: [실제 SQL](../tests/affiliate-lifetime.test.mjs), [독립 PostgreSQL](../tests/affiliate-lifetime-postgres.test.mjs), [SQL 연결 브라우저](../tests/affiliate-lifetime.browser.mjs), [API 경계](../tests/affiliate-signup.test.mjs)
- 증거: [Staging 금융](../output/lifetime-affiliate-20261210/staging-golden-rehearsal.json), [Staging 보존](../output/lifetime-affiliate-20261210/staging-rollback-preservation.json), [브라우저 결과](../output/lifetime-affiliate-20261210/browser/result.json), [전체 회귀](../output/lifetime-affiliate-20261210/regression-unsandboxed.log), [PostgreSQL](../output/lifetime-affiliate-20261210/postgres-final.log), [마이그레이션 해시](../output/lifetime-affiliate-20261210/migration-manifest.json)
- 화면 증거: [데스크톱 공유](../output/lifetime-affiliate-20261210/browser/share-desktop.png), [추천 모바일](../output/lifetime-affiliate-20261210/browser/referrals-mobile.png)

## 25. Git 이력

검토 브랜치: `codex/lifetime-affiliate-20261210`. 기준점 `f1a3488`은 시작 당시의 기존 작업과 선행 의존 파일을 보존한 로컬 스냅샷이다. 이번 금융 기반 커밋은 `b5a30e5`, 화면·약관·보고서 커밋은 `31e560b`이다. 비교 범위는 `f1a3488..31e560b`다.

로컬 검토용 커밋과 브랜치, 기존 작업/인덱스 보존 검증은 [Git 기록](../output/lifetime-affiliate-20261210/git-commits.json)에 기록한다. 기존 변경을 스냅샷한 기준점과 이번 기능 커밋을 구분한다. 원격 push·main 전환·merge·배포를 수행하지 않는다.

## 26. 운영자의 최종 승인 사항

정확한 릴리스 소스·해시, 마이그레이션 적용 계획/백업/복구, 실제 hosted/Sandbox 최종 기술 수락, 사업자 중복·정정·부정행위 검토 담당자, 개인정보 처리/삭제/보관, 기존 평생 권리의 보호·종료·계약 변경·승계, 국가·세무·광고·지급·반품 보류 정책, 시행 약관·필요 번역, 파일럿 대상·한도·담당자·관측·중단 조건을 승인해야 한다. **운영 DB 변경, 운영 배포, 실제 자금 및 고객 알림, 실제 기능 공개는 별도 명시적 승인 전 실행하지 않는다.**
