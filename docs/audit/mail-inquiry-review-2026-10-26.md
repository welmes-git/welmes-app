# 문의 메일 운영 점검 — 2026-10-26

운영 Supabase DB/함수 정의/스케줄러 및 현재 작업 트리를 읽기 전용으로 점검했다. 실제 문의 생성, 메일 발송, 운영 데이터 수정은 수행하지 않았다.

## 확인 결과

- 문의 발송 큐 66건: receipt 28, staff 32, reply 6. 모두 sent이며 attempts=1. 대기/실패 건 없음.
- 10월 25일 생성 문의에서 동일 작성자·동일 첫 메시지가 서로 다른 문의로 반복 저장됐다. 대표 그룹은 11개, 7개, 4개, 3개이며 각 그룹의 client_key가 모두 다르다. 본문/이메일 원문은 보고서에 기록하지 않았다.
- 동일 owner/client_key 중복 저장은 0건이다. 운영 RPC는 advisory transaction lock과 unique(owner,client_key)로 동일 키 재시도를 보호한다.
- 메일 claim은 FOR UPDATE SKIP LOCKED를 사용한다. 로컬 worker는 큐 ID 기반 Resend Idempotency-Key를 사용한다. 운영 worker 본문 자체는 이번 점검에서 대조하지 않았다.
- 회원/문의 메일 cron은 매분 활성 상태다. 최근 3회씩 cron 실행 성공, 최근 10분 net HTTP 응답 20건 모두 200이었다. HTTP 응답 집계는 net 전체 집계이며 특정 worker에 한정하지 않았다.
- 운영 /support 응답 HTTP 200. 브라우저에서 실제 전송하는 검증은 수행하지 않았다.

## 남아 있는 재발 가능성

src/components/support/BuyerSupport.tsx의 중복 방지 키는 useRef(crypto.randomUUID())로 컴포넌트 수명에만 유지된다. 초안은 localStorage에 저장되지만 키는 저장되지 않는다. 문의창을 닫았다 다시 열거나 새로고침한 뒤 같은 초안을 재전송하면 다른 키가 생길 수 있다. 서버에는 다른 키로 제출한 동일 내용의 새 문의를 판별하는 방어가 없다.

운영 데이터는 서로 다른 키의 반복 제출을 확정하지만, 과거 클릭/네트워크 로그가 없으므로 반복 클릭, 응답 유실 후 재시도, 페이지 재진입 중 어떤 경로가 실제 원인이었는지는 확정할 수 없다. 현재 DB 상태만으로 최근 배포가 문제를 해결했다고 판단할 수 없다.

## 권장 보강

1. 초안과 전송 키/전송 상태를 함께 저장하고, 응답 유실·새로고침·창 재진입에도 같은 제출에는 같은 키를 유지한다.
2. 같은 프레임의 연속 제출은 동기 ref 잠금으로 차단한다.
3. 서버에서 인증된 작성자/게스트 세션과 메시지·문의 맥락·첨부를 기준으로 짧은 시간 내 새 문의의 중복을 판별한다. 의도적인 새 문의와 구분할 정책/시간 범위가 필요하다.
4. 회귀 검증: 응답 유실 후 재시도, 창 닫기/다시 열기, 새로고침, 동시 탭, 동일 요청 병렬 제출. 실제 메일 발송 없이 검증한다.

## 검증

node --test tests/buyer-support-mail.test.mjs tests/buyer-support-production.test.mjs tests/inquiry-conversion.test.mjs tests/member-mail-worker.test.mjs tests/member-mail-delivery.test.mjs tests/member-lifecycle-mail.test.mjs tests/member-information-mail.test.mjs

19 tests passed, 0 failed. 이 테스트는 로컬 소스 및 격리된 DB/mock 환경의 검증이며 운영 브라우저 흐름의 완전한 검증을 의미하지 않는다.

## 修正 / 수정 구현

- BuyerSupport.tsx: 동기 ref로 같은 프레임의 연속 submit을 차단하고, 전송 서명과 요청 키를 localStorage에 보존한다. 새로고침 후 같은 초안 재전송에도 키를 유지한다. 성공 시 초안 정리도 즉시 저장한다. 사용자가 다른 대화를 선택하면 대기 요청 키를 초기화한다.
- 20261026_buyer_support_dedup.sql: 작성자별 초기 문의 잠금과 10분의 동일 요청 판별을 추가한다. 다른 키로 재전송해도 기존 메시지를 반환하고 별도 메일을 생성하지 않는다. 재시도 키 별칭은 10분 이후에도 동일 메시지를 반환한다. 다른 작성자/내용/맥락과 명시적인 후속 메시지는 독립적으로 처리한다. 기존 설치 함수의 다른 변경을 보존하며, 재적용 가능하다.
- 로컬 검증: TypeScript 빌드 및 해당 컴포넌트 ESLint 통과. 메일/문의 관련 테스트 20개 통과 후 마이그레이션 재적용 테스트를 추가하여 DB 테스트 8개 재통과. 기존 브라우저 테스트 8개 통과, 추가 응답 유실/새로고침/동시 submit/내용 변경 테스트 1개 통과. 초기 추가 테스트의 form 선택자 충돌을 고친 후 재실행했다.
- 운영 DB 마이그레이션 및 웹 배포는 아직 적용하지 않았다. 현재 작업 트리에는 다른 작업의 광범위한 미배포 변경이 있으므로 전체 작업 트리를 배포하지 않았다. 적용 순서는 DB 마이그레이션 후 해당 프런트엔드 변경 배포다.

## 운영 배포 완료

2026-10-26 운영 DB 마이그레이션 적용 및 Vercel 도메인 전환 완료. 배포 ID: dpl_9i4yDi4KqpcXKPJobeyhsJCphyTA. 이전 운영 소스 539개 중 수정 컴포넌트 1개만 차이가 있음을 확인하고 별도 디렉터리에서 배포했다. 운영 DB에 대한 동일 문의/다른 키 검증은 롤백했으며 실제 테스트 메일을 발송하지 않았다. 운영 브라우저에서 POST 전송을 네트워크 차단한 상태로 연속 submit 차단과 새로고침 후 동일 키 유지를 검증했다. 운영 페이지와 API는 HTTP 200, 비로그인 관리자 접근은 403, 브라우저 런타임 오류는 0건이다. 증거: [배포 집계](evidence/mail-release-2026-10-26/deployment-summary.json).
