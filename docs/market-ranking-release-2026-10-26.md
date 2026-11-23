# WELMES 국가별 랭킹 운영 배포 결과

2026-10-26 사용자의 배포 요청에 따라 기존 Supabase와 Vercel 프로젝트에 반영했다.

- 운영 페이지: https://www.welmes.business/ko/products?sort=popular&country=JP&days=30
- 새 배포: `dpl_FBBJxbD34A9H4iCX38cxLLNi7TkF`
- 배포 주소: https://welmes-p3viclio3-welmes0001-8815s-projects.vercel.app
- 직전 운영 배포: `dpl_9i4yDi4KqpcXKPJobeyhsJCphyTA`
- 운영 반영 상태: **DB 적용·첫 집계·도메인 전환 및 운영 검증 완료**

## 반영 범위

현재 운영 배포의 원본 539개 파일을 Vercel 소스 SHA-1과 대조했다. 모든 파일이 일치하는 별도 배포 디렉터리를 만든 뒤 랭킹 컴포넌트·조회 훅·응답 계약·상품 목록 연결·13개 번역·SSR zod 패키징·브라우저 감사 스크립트만 반영했다. 작업 트리에 있던 다른 변경사항은 배포 대상으로 간주하지 않았다.

`--prod --skip-domain`으로 운영 환경 빌드를 먼저 완료하고 보호된 배포 URL의 HTTP 200을 확인했다. DB 적용과 익명 랭킹 API의 정상 응답을 확인한 다음 운영 도메인을 새 배포로 전환했다. 실제 운영 HTML의 JS entry가 준비한 배포와 일치함을 확인했다.

## DB 및 집계

- `20261119_market_rankings.sql`을 단일 트랜잭션으로 적용하고 첫 실제 집계를 실행했다.
- 기존 orders 13행, order_items 13행의 원문 JSON 해시 및 건수가 변경되지 않았음을 트랜잭션 안에서 비교했다. 고객·주문·상품의 업데이트나 임의 랭킹 데이터 삽입은 하지 않았다.
- Global 및 15개 시장, 실제 활성 상품 카테고리 17개가 API에서 반환된다.
- 첫 집계 생성: 2026-10-26 19:52 JST / 주문 마감: 2026-10-26 10:00 UTC.
- 시간별 작업 `welmes-market-rankings`, 매시 17분, active=true를 확인했다. 첫 실행은 수동으로 정상 완료했다. 아직 도래하지 않은 이후 스케줄의 성공을 미리 확인한 것으로 표현하지 않는다.
- 신규 테이블 직접 조회는 익명 HTTP 401로 거절되고, 익명/회원의 재집계 함수 실행 권한은 false다.

## 운영 점검 결과

- 국가 변경: 일본 → 대만, 선택 표시·결과 제목·URL 변경 확인. 한국어 UI 유지.
- 카테고리 Skincare + 최근 7일: 실제 DB 목록과 URL 및 선택 상태 확인.
- 한국어 → 영어 전환: 대만·Skincare·7일 조건 유지 확인. 영어 → 한국어 복원 시에도 유지.
- 실제 운영 페이지 새로고침: 국가·카테고리·기간 유지 확인.
- 실제 운영 브라우저 error 로그 0건.
- Global/JP/TW/SG RPC 4건 모두 HTTP 200, 요청한 국가/기간과 응답이 일치한다. 관측 요청 시간 44~154ms이며 단일 점검값이다.
- 영어/한국어/번체중문 랭킹 URL, 기존 검색 URL, 공개 상품 API 모두 HTTP 200.
- 공개 상품 API는 5,991개 상품을 보고하고 한 번에 1개만 요청해 받았다. 비회원 응답의 도매가격·가격 옵션 키 누출 없음.
- 잘못된 국가 ZZ는 HTTP 400 / SQLSTATE 22023으로 거절.
- 국가 메뉴의 사이드 레이아웃과 숨긴 스크롤바가 운영 번들에 반영됐다.

배포 전: lint·API 타입 검사·production build 성공, 단위/SQL/회귀 624개 통과, 랭킹 브라우저+SSR HTTP 20개 통과. 모바일 390px 및 데스크톱 1440px UI 검증은 로컬 격리 브라우저 테스트에 포함된다. 실제 운영 브라우저 확인은 현재 데스크톱 세션으로 수행했다.

## 현재 순위가 비어 있는 이유

운영 데이터의 최근 30일 결제 완료 주문은 0건이다. 따라서 Global과 국가별 랭킹 모두 `insufficient`를 반환하며, 화면에는 **“아직 구매 데이터가 충분하지 않습니다”**가 표시된다. 로드 오류와 구분되는 정상 상태다. 주문/바이어 표본 기준이 충족되면 이후 실제 집계에서 순위가 공개된다. 실제 운영에서 양수 표본의 순위 노출은 아직 검증할 데이터가 없으며, 해당 계산과 노출 계약은 격리 DB·브라우저 테스트로 검증했다.

## 근거 및 복구

- [집계 보고](ranking-release/database-release.json)
- [원본 소스 검증 및 반영 목록](ranking-release/source-manifest.json)
- [운영 HTTP/API·권한](ranking-release/production-http.json)
- [운영 배포 artifact 일치](ranking-release/production-artifact.json)
- [배포 집계](ranking-release/deployment-summary.json)

필요하면 직전 Vercel 배포로 도메인을 되돌릴 수 있다. 신규 랭킹 테이블/함수는 구버전이 사용하지 않는 추가 스키마이므로, 앱 복구를 위해 기존 판매 자료를 삭제하거나 덮어쓰지 않는다. 집계에 문제가 발생하면 신뢰된 운영자가 해당 cron만 중지하고 수정 후 재집계할 수 있다.

실제 주문·결제·환불·고객 알림을 생성하는 검증은 하지 않았다.
