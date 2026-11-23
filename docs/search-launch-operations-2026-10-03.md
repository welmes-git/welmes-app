# WELMES 검색 공개 운영 — 2026-10-03

## 이번 작업의 범위

운영 사이트 기술 점검, Search Console 실제 색인 상태 조회, 우선순위 URL의 수동 색인 요청, 처리 이력과 재점검 도구를 준비했다. 요청 접수와 Google의 실제 색인 완료는 별개다. 전체 마케팅 캠페인이나 상품 공급 승인을 완료했다는 의미는 아니다.

## 실제 점검 결과

- 언어 11개(EN/JA/ZH/KO/ES/FR/DE/VI/TH/ID/RU), 사이트맵별 152개, 고유 URL 총 1,672개.
- 전체 1,672개를 익명 HTTP로 조회: 모두 200, 리디렉션·canonical 불일치·noindex·H1 누락 없음. title/canonical/12개 hreflang 및 언어별 HTML lang 152개씩 확인.
- Google URL Inspection API로 언어별 메인/브랜드 목록/SMILY METHOD/구매 가이드 44개 조회: 영문 메인 1개 `Submitted and indexed`, 나머지 43개 `URL is unknown to Google`.
- 이 API는 Google에 저장된 색인 상태를 조회한다. 실제 URL 테스트나 색인 요청을 실행하는 API가 아니다.
- 루트 사이트맵과 EN 자식 사이트맵은 `isPending: true`, 오류·경고 0. 처리 전 오류 0은 처리 성공을 의미하지 않는다. 루트 사이트맵이 나머지 10개 언어를 참조한다.
- 전체 상품 5,968개, 활성 229개. 활성 상품 중 승인 영문명과 고정 slug를 함께 갖춘 상품 0개. 상품 상세 URL은 아직 사이트맵에 포함되지 않는다. 1,672는 언어별 랜딩 페이지 수이며 상품 수가 아니다.
- `/products`, `/register`, `/admin`은 현재 `noindex,follow`. 관리자·가입 및 필터형 상품 목록을 개별 색인 요청 대상에서 제외했다.

## 운영 절차

1. 공개 준비: 공급 가능 여부·바이어 가격·원문 대비 번역 정확성은 관리자 `매출 성장 · SEO`에서 검수한다. 검수를 통과한 상품만 기존 승인 RPC로 공개한다. 이번 작업은 공급·가격·승인 상태를 변경하지 않았다.
2. 배포 확인: 공개 URL은 200, 자기 canonical, index 허용, 서버 렌더링 본문, 실제 언어와 hreflang을 확인한다. 비공개 정보와 도매 가격이 익명 HTML에 노출되지 않아야 한다.
3. 검색 발견: 새 상품은 공개 조건을 충족한 언어의 사이트맵에 자동 반영된다. 관련 브랜드·상품 페이지에서 실제 링크로 연결한다. 사이트맵을 매번 삭제하거나 재제출하지 않는다.
4. 개별 요청: 신규·중요 URL을 우선 요청한다. 접수된 URL을 반복 제출하지 않는다. Google 오류나 할당량 제한은 별도 기록하고 재시도한다. 불특정 전체 URL을 수동 제출하는 방식은 사용하지 않는다.
5. 측정: 기존 운영 Search Console 자동 수집(7/30/90일, 일일 cron)을 유지한다. Google 데이터는 Pacific Time·확정 데이터 지연을 고려한다. 국가·페이지·검색어·기기별 노출/클릭을 확인하고 사이트의 가입·승인·문의·결제 흐름과 함께 평가한다. 서로 다른 집계 방식의 클릭과 방문 수가 동일하다고 가정하지 않는다.
6. 재검토 권장: 공개 후 7일은 기술 오류와 발견 상태, 14일은 노출·클릭·가입, 28일은 주문 전환과 상품 확대를 평가한다. 이는 운영 기준이며 새로운 정기 알림이나 예약 작업을 생성한 것은 아니다.

## 도구와 증빙

- 실행: `node scripts/audit-search-launch.mjs` (프로젝트 app 디렉터리).
- 읽기 전용 서비스 계정만 사용하며 키는 홈 디렉터리의 외부 보안 경로에서 읽는다. 토큰·키를 출력하거나 보고서에 저장하지 않는다.
- HTTP 병렬 4개, 각 요청 제한 시간 30초. Google 색인 조회는 주요 44개만 실행해 전체 사이트 무차별 조회를 피한다.
- `output/seo/search-launch-audit.json`: 실제 HTTP 및 Google API 결과.
- `output/seo/indexing-review-queue.json`: 미색인 주요 URL 목록. 요청 접수 후에도 실제 색인 전까지 이 목록에 남을 수 있다.
- `output/seo/indexing-request-log.json`: 브라우저 요청 접수·오류 이력 및 스크린샷 파일명.
- `output/seo/catalog-publication-counts.json`: 운영 DB의 공개 조건 집계.
- 스크립트 문법 및 ESLint 확인 완료. 프런트엔드 수정·새 배포는 이번 작업에 필요하지 않았다.

공식 기준: [Google 재크롤링 안내](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl), [URL Inspection API](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect).

## 최종 개별 요청 결과

접수 완료 9개. 최초 오류가 있었던 브랜드 목록과 태국어 메인도 한 차례 재시도 후 접수됐다. 접수 후 Google의 색인 완료를 확인한 것으로 해석하면 안 된다.

- https://www.welmes.business/brands/smily-method
- https://www.welmes.business/buying-guide
- https://www.welmes.business/brands
- https://www.welmes.business/ja
- https://www.welmes.business/ko
- https://www.welmes.business/zh
- https://www.welmes.business/vi
- https://www.welmes.business/th
- https://www.welmes.business/id

ES/FR/DE/RU와 나머지 언어별 브랜드·가이드 URL은 기술 점검 및 API 검사 완료, 사이트맵 발견 대상으로 유지했다. 이번 개별 수동 요청 목록에는 포함되지 않는다.

상품 검색 공개 준비를 위해 활성 상품 중 기술 조건을 통과한 57개를 `output/seo/product-review-candidates.json`에 저장했다. 관리자 공급·콘텐츠 검수 전에는 승인하지 않는다.
