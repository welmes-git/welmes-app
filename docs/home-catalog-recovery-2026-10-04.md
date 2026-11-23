# 메인 상품 조회 복구 — 2026-10-04

운영 브라우저에서 `catalog_list` HTTP 500 및 `canceling statement due to statement timeout`을 확인했다. 메인 상품 0개 표시가 재현됐다. 상품은 5,968개이며 리뷰가 있는 상품은 0개였다. 리뷰가 0인 데이터는 오류의 직접 원인이 아니었다.

기존 실행계획은 전체 상품 composite CTE를 만들고 `row_number` 정렬 및 순위 정렬을 거쳐 12개를 골랐다. 운영 EXPLAIN ANALYZE에서 인기 정렬은 1,505.466ms, temporary read 11,087 blocks / write 11,101 blocks를 기록했다.

`20261014_catalog_read_performance.sql`은 전체 행 CTE와 순위 정렬을 제거했다. 필터별 정확한 개수는 좁은 count로 계산하고, 정렬별 고정 SQL 및 바인딩된 입력으로 ID 페이지를 먼저 선택한다. 선택한 상품만 카드 JSON으로 만든다. 인기 정렬 인덱스를 추가했다. 기존 공개 범위, 가격 열람 조건, 상품 수, RPC 인자/반환 계약과 실행 권한을 보존했다. 운영 DB 적용 후 같은 인기 정렬은 10.526ms, 최근 등록 10.14ms, ID 최신순 7.388ms였고 임시 파일 블록은 0이었다. 이 수치는 당시 DB 측정이며 일반적인 모든 요청의 응답 시간을 보장하지 않는다.

메인은 실제 인기 근거가 없는 ‘주간 베스트’를 모든 11개 언어에서 ‘추천 상품’으로 바꾸고 최근 등록 기준으로 표시한다. 신상품은 기존 ID 최신순으로 표시한다. SSR과 클라이언트의 조회 조건을 일치시켰다.

클라이언트는 timeout/네트워크 등 일시 오류에 1초·2.5초 간격으로 두 번 추가 재시도한다. 페이지 이동 시 대기 타이머를 해제한다. 최종 실패 시 메인 두 영역 모두 안내와 수동 재시도 버튼을 제공한다. 공개 SSR 데이터는 백그라운드 조회 실패 시 유지하며, 로그인한 회원에게 공개 데이터로 가격을 대체하지 않는다.

검증: SQL/PGlite 및 기존 카탈로그 계약 11건, 오류 주입 브라우저 시나리오 3건, lint, build 통과. 익명 실제 RPC의 popular/recent/newest 모두 HTTP 200·12개·total 5,968 및 도매가/세트 옵션 미노출 확인. 기존 운영 함수 정의는 `/tmp/welmes-catalog-list-before.sql`에 보관했다.

운영 배포 완료: https://welmes-cjcknlcx2-welmes0001-8815s-projects.vercel.app (Vercel READY). 실제 한국어 모바일 메인에서 HTTP 200, 추천 상품 제목, 두 영역 합계 24개 카드 및 recent/newest 조회 모두 HTTP 200을 확인했다.
