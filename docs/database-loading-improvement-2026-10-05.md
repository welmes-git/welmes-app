# 웹사이트 로딩과 DB 성능 점검 — 2026-10-05

운영 사이트와 Supabase 실행계획/통계를 확인하고 SSR 조회량 축소 및 권한 검사 최적화를 적용했다. 측정은 사용자 PC에서 진행했다. 네트워크 전송 지연도 관찰돼 HTTP 전체 시간과 DB/SSR 자체 처리 시간을 구분한다.

## 확인된 사실

- 변경 전 메인은 두 번 모두 약 10.6초 후 HTTP 503, 구매 가이드는 약 7.1초 후 503을 반환했다. 첫 메인 DNS/연결/TLS는 약 0.2초였다. 상품 목록 초기 HTML은 0.65초, 포스터 이미지는 0.86초였다.
- 익명 상품 API의 ID 한 개 조회는 약 7.2~7.7초였고, facet 열 1,000행 조회는 9.5초 후 `57014 / canceling statement due to statement timeout`으로 실패했다.
- 상품 5,990개. `products_pkey`, `products_created_at_id_idx`, `products_popular_page_idx` 등 정렬 인덱스가 이미 존재하며 마지막 자동 분석은 2026-10-05 00:24 UTC였다. 실행계획은 기본키 인덱스 스캔을 사용했다.
- ID 한 개 EXPLAIN은 실행 0.266ms였지만 계획 작성 3,255.942ms였다. 12개 공개 facet 행의 EXPLAIN은 계획 1,579.685ms, 실행 1,355.896ms였으며 shared read=0, shared hit=11이었다. 따라서 인덱스 누락만으로 현재 지연을 설명할 수 없다.
- 활동 상태 표본은 DB 연결 약 17개, 활성 쿼리 0~2개 수준이었다. 측정 당시 대기 잠금 0, 누적 deadlock 0. 디스크 사용 약 514MB/2.077GB(24.7%), 여유 약 1.56GB. 연결/잠금/디스크 용량 포화는 표본에서 확인되지 않았다. 과거 순간 부하가 없었다는 뜻은 아니다.
- 누적 통계에는 약 85.5GB의 temporary bytes가 있었지만 누적 기간을 확정할 수 없어 현재 I/O 포화의 증거로 쓰지 않는다. 관리자 상품 조회의 누적 평균 실행시간은 쿼리 형태에 따라 약 613~1,665ms였다. 누적 상품 목록 RPC 통계는 이전 함수 버전도 포함한다.
- 기존 `is_admin()`은 VOLATILE이었다. 관리자 상품 view의 실행계획에 행마다 `Filter: is_admin()`이 있었고, members 테이블의 누적 scan 수가 매우 높았다. 읽기 전용 권한 검사에 필요 없는 반복 평가다.
- 점검 중 PostgREST가 `Could not query the database for the schema cache. Retrying.` 오류를 반환했으며 운영 health API에서 DB/REST/Auth 모두 UNHEALTHY, DB는 `Failed to connect to database`였다.
- CPU/메모리 metrics API는 500, timeout 또는 연결 실패로 회수하지 못했다. CPU 부족·메모리 부족·호스팅 측 장애 중 무엇인지 확정할 수 없다. 무료/기본 자원 상태에서 서비스 불안정 가능성은 남지만 유료 자원 변경은 하지 않았다.

## 적용한 개선

1. SSR 홈의 전체 상품 1,000행씩 순차 조회를 없애고 익명 `catalog_facets` 한 번과 `catalog_list(recent,12)`, `catalog_list(newest,12)` 두 번을 병렬 호출한다. 브랜드 디렉터리/가이드는 집계만, 브랜드 상세는 요청 페이지 카드만 읽는다. 기존 sitemap 전체 열거 경로는 별도 유지한다.
2. 공개 결과는 60초 캐시, 장애 시 최대 1시간의 마지막 성공 결과를 사용한다. 같은 요청을 합치고 캐시 개수를 256개로 제한한다. 공개 mapper는 가격/세트 정보를 제거하며 등록 일자를 보존한다.
3. SSR 상품 API 대기는 요청 전체에 공유되는 3초 AbortSignal을 사용한다. 홈의 부분 성공은 유지한다. 실패한 상품 페이지는 SSR snapshot에 넣지 않아 클라이언트가 조회·재시도하도록 한다. facets 실패도 정상 빈 목록으로 취급하지 않는다.
4. 홈/디렉터리/구매 가이드는 DB 장애 시 기본 화면을 HTTP 200/no-store로 표시한다. 브랜드 상세는 데이터 장애를 잘못된 404로 바꾸지 않고 503을 유지한다. SSR 응답에 Server-Timing을 추가한다.
5. `20261029_admin_authorization_statement_cache.sql`로 `is_admin()`을 STABLE로 변경했다. 본문, owner, security definer, search_path, grants는 유지한다. 운영에서 provolatile=s를 확인했다. 이는 SQL 문장 내 권한 검사 반복을 줄이며 로그인 신원을 요청 사이에 캐시하지 않는다.
6. DB/REST/Auth UNHEALTHY 확인 후 Supabase restart API를 호출했다. HTTP 성공의 빈 응답으로 기존 관리 도우미가 JSON parse 오류를 냈지만 프로젝트 상태 RESTARTING으로 요청 수락을 확인했다. 재시작 요청은 중복 전송하지 않았다. 도우미를 빈 성공 응답도 처리하도록 보완했다.

## 검증과 배포

- 빌드 및 lint 통과.
- 공개 캐시/동시 요청/권한 정보 제거/장애/부분 성공 회귀 검사와 관리자 읽기·쓰기 권한 및 One-Time Filter 검사 총 6건 통과.
- 기존 SSR HTTP 11건 통과. 검사는 운영 소스와 동일한 브랜드 canonical 경로(`/brands/ビオレ`)에 맞춰 오래된 두 기대값을 수정했다. 수정 전 운영 renderer와 수정 후 renderer의 정상 fixture snapshot/HTML은 홈·브랜드 디렉터리·브랜드 상세·가이드에서 완전히 동일함을 비교했다.
- 추가로 실행한 `public-page-seo.test.mjs`는 기존 extensionless TypeScript import 때문에 시작하지 못했다. 이 문제를 성능 변경에 포함하지 않았다.
- 변경 전 Vercel 업로드 소스의 SHA-1과 로컬 소스를 비교했다. 그 당시 backend 변경 3개 외 나머지 기존 업로드 source는 일치했다. 이후 이번 fallback 상태 처리를 위한 hook/context 변경만 추가했다.
- 운영 배포: https://welmes-m3ap41w6w-welmes0001-8815s-projects.vercel.app (dpl_84Q3YJyPaFMqRmjyiiHcZVGxeZDc, READY), https://www.welmes.business 별칭 연결 완료.
- 재시작 중 새 메인은 HTTP 200/no-store, `server-timing: catalogue;dur=3071.6`, facetsUnavailable=true와 pages=[]를 반환했다. 이때 사용자 네트워크의 다운로드가 15초 제한에 걸렸으므로 이를 페이지 정상 완전 로딩 시간으로 보고하지 않는다.

## 복구 후 확인

재시작 후 DB/REST/Auth 모두 ACTIVE_HEALTHY 확인. 공개 facet 12행의 동일 EXPLAIN은 계획 21.883ms, 실행 7.601ms로 복구됐다(변경 전 계획 1,579.685ms, 실행 1,355.896ms). 관리자 1,000개 ID 조회는 One-Time Filter: is_admin()을 사용하며 계획 16.435ms, 실행 23.086ms였다. 변경 전 1,000개 관리자 조회는 시간 초과했지만 동일한 자원 상태에서 비교한 벤치마크가 아니므로 회복 전체를 STABLE 변경만의 효과로 주장하지 않는다.

복구 후 metrics API도 HTTP 200이었다. 실제 RAM 408.39MiB, 첫 스냅샷 available 154.63MiB / swap 사용 307.23MiB. 약 236초 간격의 다음 스냅샷은 available 149.95MiB / swap 사용 199.23MiB, swap-in +24,797 pages, swap-out +15,598 pages였다. 이 구간 CPU busy 약 1.28%, iowait 약 3.20%, load1 0.12. 현재 CPU 포화는 관찰되지 않지만 작은 메모리와 실제 스왑 이동은 확인됐다. 초기 장애 시점의 CPU/RAM 시계열은 회수하지 못했기 때문에 장애 원인을 OOM 또는 CPU 부족 하나로 확정하지 않는다. 로그 API에서 해당 범위의 FATAL/OOM 검색 결과는 빈 목록이었으며, 커널 OOM이 없었다는 증거로 해석하지 않는다.

운영 메인 페이지는 200, 다운로드 완료 1.084초(TTFB 0.769초, CDN HIT)로 확인했다. SSR bootstrap은 total=5,990, 추천/신상품 각각 12개, facetsUnavailable=false였고 가격/세트 필드는 없었다. 이 응답의 생성 당시 catalogue Server-Timing은 1,055.4ms였다. CDN MISS 새 메인 요청은 HTTP 200/2.624초, Server-Timing 87.2ms, 상품 24개였다. 구매 가이드는 200/0.754초(서버 16.1ms), 브랜드 디렉터리는 200/0.760초(서버 45.4ms), 한국어 메인은 200/0.801초(서버 19.3ms, 상품 24개)였다. 모두 total=5,990이며 장애 fallback이 아닌 정상 snapshot이었다. 이 MISS 측정은 CDN 캐시를 통하지 않았으나 함수 내 공개 데이터 캐시는 사용할 수 있다. 결과는 output/performance-2026-10-05/site-after.json에 보관했다.

사용자는 현재 Wi-Fi가 느릴 수 있다고 답했다. 실제 점검 중 사이트의 DNS 20초 timeout, TCP 연결 timeout, Supabase API 연결 timeout이 관찰됐다. 따라서 일부 사용자 PC HTTP 실패는 현재 네트워크 영향이며 DB 내부 EXPLAIN/운영 health/정상 HTML 결과와 구분한다.

## 복구/롤백

권한 함수 변경만 되돌릴 경우 `alter function public.is_admin() volatile;`로 원래 평가 방식으로 복구할 수 있다. 웹사이트 변경은 이전 운영 배포 dpl_74GK1NnSKqX1bssbSoGuCzRzh7aQ로 되돌릴 수 있으나 DB 장애 시 페이지 전체 503 동작도 돌아온다. 재시작은 데이터 삭제나 스키마 초기화를 하지 않았다.

참고한 운영 API 문서: [Supabase health](https://supabase.com/docs/reference/api/v1-get-services-health), [metrics](https://supabase.com/docs/guides/observability/metrics), [로그 SQL](https://supabase.com/docs/guides/observability/advanced-log-filtering), [재시작](https://supabase.com/docs/reference/api/v1-restart-a-project).
