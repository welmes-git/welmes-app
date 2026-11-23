# WELMES 구현 로드맵

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


## 2026-10-25 최신 판정

계정정지/이전상태복원·운영health·생성응답유실복구·의존성0건/추가route분할을로컬수행했다. 실제Auth회수·clone/Sandbox·운영SLA/공급/규제·승인적용은남는다. [27개절별 진행표](PROGRESS_2026-10-25.md). 아래의10/19수치·발견상태는당시기록이며현재미완료판정은오늘진행표와등록부를기준으로한다.

2026-10-19 JST. 순서는 사업 위험과 의존성을 기준으로 한다. 인력·실거래량·예산 자료가 없으므로 납기·매출효과를 수치로 약속하지 않는다. 난이도는 상대값이다. 모든 작업은 변경 단위별 리뷰·테스트·롤백 경계를 가진다.

| 단계 | 독립 작업·관련 파일 | 난이도 | 의존성·결정 | 검증/완료 조건 | 현재 상태 |
|---|---|---|---|---|---|
| 1 조사 | 소스/route/API/SQL inventory, 공개 HTTP, 상품 snapshot 전수검사 | 중 | 로컬 파일·익명 공개 읽기 | 근거·범위·UNKNOWN·문제 ID를 기록 | COMPLETED(범위 한정) |
| 2a 웹훅 | raw stream·전송 재시도·누락 custom_id, api/paypal-webhook.ts/server/webhook/payments | 중 | 기존 스키마 | Node stream/위조서명/일시DB실패/정상·오류capture 회귀 | COMPLETED_LOCAL, 미배포 |
| 2b DB 보안 | 공급가 snapshot 제거·분쟁 출고 방지, proposals/security-hardening.sql | 중 | clone schema, backfill 영향·원장 보존 검토, 배포 승인 | 최신 place_order/admin RPC로 실제 DB 회귀, 기존 원가/판매가/수량 유지 | PROPOSAL_TESTED_NOT_APPLIED |
| 2c 결제 상태 | SEC-006 부분환불 원장·SEC-007 unknown capture와 취소/지급 충돌 | 높음 | 주문·환불·재고복원 규칙 확정, PayPal test 계정 | 응답 유실/timeout/중복/역순webhook/부분·전액환불/재고경합, 금액대사 | OPEN, 출시 차단 |
| 2d 권한 적용 | 운영 schema/grants 비교, 가상 buyer A/B/admin·정지 토큰/Storage 행렬 | 중 | 격리 test DB·계정, 최소권한 접근 | UI가 아닌 실제 REST/API 거절 응답, supplier/price/PII 무노출 | BLOCKED(운영/환경 증거) |
| 3a 거래 조건 | freight/Incoterms/세금/IOR·EOR/취소·반품 합의, checkout 안내 대조 | 높음 | 사업자·물류사·세무/법률 검토 | 조건버전/지정장소/운임/책임이 견적과 주문에 동일 snapshot | DECISION_REQUIRED |
| 3b Hybrid RFQ | 확정재고·운임은 direct, 미확정은 RFQ, quote header/lines/revision/acceptance | 높음 | 3a·정확한 가용성 정의 | 견적수정/만료/중복수락/바이어격리/금액동결/주문전환 | OPEN, 소규모 수동확정부터 |
| 3c 공급·재고 | supplier offer/availability, 원자 PO 입고·원장, 미매핑/paused 예외큐 | 높음 | DATA-013~016, 창고·조달 운영 확인 | 2인동시입고·부분입고·반송·공급취소·누락supplier·단종 | OPEN |
| 3d 회원 | PH 국가/식별자 유형·등록부 검토, 정지·권한회수·심사/메일 SLA | 중 | 수집 최소화·문서 보관·조직권한 정책 | 기존 OTHER 호환, 실메일 test, 중복신청·재개·토큰만료 | PARTIAL |
| 4 데이터 | JAN229결측/17중복그룹·설명23·brand alias 검수 큐 | 중 | 제조사/공급처 증빙, 사람이 승인 | dry run diff→샘플 확인→승인→범위적용→반복감사 | 진단 COMPLETED, 수정 미실행 |
| 5a 신뢰·법률 | 법인주소·회사정보·약관/개인정보 승인본·FAQ 약속 검증 | 중 | 확인 서류·법률 검토·운영 응대 가능 언어 | 승인된 사실과 공개안내·가입동의 version 일치 | DECISION_REQUIRED |
| 5b UX | cart dialog/focus, SPA 404 복귀, FAQ deep link, 재주문 pilot | 중 | 안정된 주문·가용성·정책 | 키보드/스크린리더·390/1440·주요locale, 가격·단위 오류 없음 | OPEN; 주문서 모바일만 개선 |
| 6a 성능 | 개발용 code-path 생산 제거, client/SSR bundle 비교 | 낮음 | build·SSR 회귀 | 출력 크기·mock mobile 실측 비교, 디자인·locale 유지 | COMPLETED_LOCAL |
| 6b 성장 | 언어별 locale code split, hero/media budget, Search Console·문의 conversion | 중 | 실제 field/CWV·검색전환 기초값 | 동일 장치/망 전후 반복 측정, p75 field와 lab 구분 | OPEN |
| 6c 의존성 | dev Tailwind 관련 advisory 7건 해결계획 | 중~높음 | Tailwind4가 필요한 fix 평가, CSS·print 회귀 | same-major 최소패치 또는 별도 migration, audit+전체시각회귀 | OPEN(운영 의존성0) |
| 7 검증 | verify·browser CI·schema restore·PayPal Sandbox·수출 문서 dry run | 높음 | 앞 단계 gate | PASS/FAIL/BLOCKED/NOT_IMPLEMENTED를 실제 여정 A–O로 기록 | 로컬 일부 PASS, 외부 BLOCKED |
| 8 출시 | immutable artifact·DB별 배포계획·rollback·monitoring 담당자 | 중 | 배포 승인, 2c·3a·환경 gate 충족 | 이전 버전 복구·환불/입금대사·지원 backlog·장애 알림 훈련 | 미배포 |

## 후속 실행으로 완료된 단계

위 표는 최초 발견 당시의 의존성 계획이다. 현행 구현 상태는 다음과 같이 갱신한다.

| 단계 | 현재 로컬 결과 | 남은 외부/운영 조건 |
|---|---|---|
| 2b/2c | 20261105 결제/환불/분쟁/대사·원가/출고보호 구현, 전체SQL·API transport·UI회귀 | 실제Sandbox·운영clone·반품/재출고정책 |
| 2d/7 | 전체65migration설치·거래/RLS·전체dump복원, SQL연결browser E2E | 실제Auth/Storage/Edge·staging·운영grant/restore |
| 3b | RFQ 개정·증빙·발행·만료·수락·JPY은행주문변환 | 실제조건확정·direct자동분기기준 |
| 3c | 원자부분입고·중복/초과/paused/미매핑차단 | 실재고/공급정의·여러offer·취소/부분출하/반품 |
| 3d | PH 포함국가식별저장·기존동의/심사보존 | 등록부진위·정지/회수·실제메일 |
| 무역서류 | 수락원본3종서류·필수증빙/HS/중량·불변발행/권한 | 실제사실·서류적격성·국가/운송사검토 |
| 5b | cart/404/FAQ/현재조건재주문·모바일SQL브라우저 | 승인법률문서·실제현지provider/기기 |
| 6b | locale분할·요청별SSR·fallback·초기JS약28%감소 | 저속LCP·fieldp75·유입→거래/회계KPI |
| 8 | 적용·DB/API호환성·rollback계획작성 | 별도배포승인·운영자실행·관측/대사책임 |

현재 파일·증거·Status는 [등록부](ISSUE_REGISTER.md), [적용계획](LOCAL_MIGRATION_ROLLOUT.md), [최종수용15기준](PRODUCTION_READINESS.md)을 기준으로 한다. 로컬완료를운영배포완료로세지않는다.

## 필요한 사업자 결정

1. 즉시 결제 가능한 상품/목적국/물류 조건의 정확한 기준과 미확정 주문의 RFQ 전환 기준.
2. MOQ·케이스·세트·주문배수의 상품별 정의, 혼합주문·샘플·MOQ 예외 승인권자.
3. 운임 확정 단계·통화·견적 유효기간·Incoterms 판/지정장소, 수입자·수출자 역할, 보험·통관·반송 부담.
4. 부분환불과 이미 취소된 주문의 실결제 확인 시 재고/재조달/환불 처리. 임의 소액허용·손실흡수 정책 생성 금지.
5. 공급처별 확인 주기·SLA·예약 의미·가용성 만료·단종·대체공급 허용. 35% 등 특정 공급가 조건을 전체 공통률로 사용하지 않음.
6. 국가별 필수 증명·국가와 식별자유형·검토권한·보관기한·정지 계정 접근, 약관/동의문서 승인본.
7. 지원 가능 언어·연락채널·응답시간·민감정보 수집 최소화, 공식 회사 이메일/법인정보 공개 범위.
8. gross margin/net revenue/CAC/국가별 매출의 회계 정의·환불·배송비·환차·수수료 포함 기준.

사업 결정·운영 접근·외부 API 검증을 기다리는 항목은 임의 완료 처리하지 않았다. 문서나 SQL 제안을 제공한 것과 실제 플랫폼에서 적용·운영되는 것은 구분한다.

## 2026-10-26 추가 실행 완료 범위

3c의가용성/복수offer/구매조건과부분출하/배송/반품,4의상품facts/원본지문과목적국검토,20절의코호트/거래측정을15~18에추가했다.7은모든72migration과SQL연결UI·오류/권한·전체회귀를최신집계로검증한다.17절은합성1만/3만/10만의대체검색을측정하고관련도중복계산을줄였지만실DB/국가망·10만처리목표를통과판정하지않는다. 남은일은[실행의존성표](REMAINING_ACTIONS_2026-10-26.md)에구체화했다.
