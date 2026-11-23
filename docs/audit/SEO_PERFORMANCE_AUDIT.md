# WELMES SEO·성능 감사

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


## 2026-10-25 최신 판정

후속동일조건초기JS는1,315,138→1,044,671B(-20.57%),gzip추정17.57%감소했다. slowhomeLCP는4,464→4,508ms로개선을입증못했다. 새SSR/route복구와상세한계는PERFORMANCE_DEPENDENCY_FOLLOWUP.md에기록했다. [27개절별 진행표](PROGRESS_2026-10-25.md). 아래의10/19수치·발견상태는당시기록이며현재미완료판정은오늘진행표와등록부를기준으로한다.

2026-10-19 JST. 운영 사이트의 익명 공개 URL 13개를 순차 GET으로 읽고, 로컬 built SSR fixture와 Chromium으로 검사했다. 가입·검색 화면의 200 응답과 실제 가입/결제 성공을 동일시하지 않는다. 운영 크롤링·인덱스 제출·페이지 자동게시·유료 측정·부하테스트는 하지 않았다.

## SEO 구조와 검색 유입

| 항목 | 실제 확인 | 해석·공백 |
|---|---|---|
| 공개 Home/Brands/Guide/Wholesale SSR | runtime와 entry-server, SSR HTTP tests, 운영 공개 HTML | 검색엔진과 JS 없는 방문자에게 본문 제공. 운영 전수 URL 성공을 보증하지 않음 |
| 상품 canonical/legacy | fixture 정상 URL200·잘못된slug/legacy301·없는상품404/noindex | ID가 정본이며 slug 이동 보존. 실제 5,990 상세 URL HTTP 전수검사는 미실시 |
| robots/index | robots와 sitemap-index 운영200, 13언어 sitemap 코드 | account/admin/checkout 제외. sitemap 등록·Google 처리 여부는 미확인 |
| hreflang | 실제 URL locale SSR·canonical·language sitemap·동시언어 tests | 언어별 제품 readiness를 적용. 자동번역 존재와 제품 사실의 사람검증은 별개 |
| JSON-LD | Product/Organization/Breadcrumb/FAQ/WebSite 생성, 상품 offers 비공개 유지 tests | 가격 노출을 위해 가짜 Offer를 만들지 않았다. Organization 법인자료 진위·Rich Results 실제 승인 미확인 |
| ProductList/Search | `/products?search=Biore` 운영 HTML 2,905 bytes, h1=0, noindex | **SEO-001/P2**: client 검색/필터 UX는 존재. 의도된 내부검색 noindex일 수 있으므로 전면 index 전환 금지. 검증된 B2B category/brand landing을 유입점으로 사용 |
| support/terms/privacy | 운영 서버는 SPA shell/noindex, 브라우저 본문 존재 | **SEO-004/P2**: FAQ·회사/정책의 신뢰정보를 JS 없이 확인하는 경험 공백. 승인된 콘텐츠 확정 뒤 필요한 부분만 SSR. 한국어 draft를 먼저 대량 index하지 않음 |
| Pagination/filters | brand page canonical page·noindex filters tests | 상품목록을 무제한 SEO URL로 확장하지 않음. 색인 품질·중복 억제 전략과 구분 |
| 이미지 | 기존 ProductImage variants·lazy loading·hero preload·local media | snapshot 이미지 형식·로컬 파일존재만 검사. 전체 원격 이미지 가용성/동일제품 여부는 미검증 |
| 유입→거래 | B2B wholesale intent·상품 context 문의·신청 이벤트 | 실제 qualified lead/RFQ/order 기여·GSC 유입성과는 조회하지 않음 |

`server/data/product-seo-manifest.json.gz`는 2026-10-19T05:27:06Z 생성, 5,990개 product record를 포함한다. 언어 readiness 선언 수는 ja5963/en5117/zh5652/zh-TW5652/ko5696/vi4758/th4667/id4641/fil5036/es22/fr22/de22/ru22다. **실제 Google 색인 수·언어 품질 합격 수·당일 재고/가격 수가 아니다.** 공개 catalog snapshot은 10월12일 자료이며 hash 기반 source cache와 별도로 검사했다. readiness/slug를 이후 갱신한 manifest와 과거 제품 내용·가용성을 혼동하지 않았다.

언어 대체 URL은 상호 참조와 자기 URL을 정확히 연결해야 한다. [Google 다국어 공식 문서](https://developers.google.com/search/docs/specialty/international/localized-versions)를 기준으로 URL·언어·canonical·대체값을 함께 검증한다(검토 2026-10-19). sitemap 하나의 한도는 50MB(비압축) 또는 50,000 URL이므로 100,000 SKU에서는 언어 내부에서도 분할이 필요하다. 제출은 색인 보장이 아니다. [Google sitemap 공식 문서](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

## 측정 방법과 해석

- 운영: [production-public-http.json](evidence/production-public-http.json), 순차 13 GET, 개별 1회, 실행 호스트 관점. 위치/통신사/실제 일본·대만·한국·필리핀·싱가포르 망은 확인하지 않았다. TTFB는 fetch 시작→headers 완료의 경과값으로 DNS/TLS/연결재사용이 섞인다. 사용자 RUM p75나 DB query latency가 아니다.
- 로컬 SSR: 동일 fixture 4경로에 각 5회 순차 조회. 첫 홈 요청은 renderer module cold load, 뒤 warm 4개의 중앙값을 비교. 나머지 경로는 이미 모듈이 로드되어 있으므로 각각 cold-start 수치라고 부르지 않는다. 표본이 적어 latency 개선율을 일반화하지 않는다.
- 브라우저: desktop1440×900, mobile390×844의 13경로, 추가 slow mobile 2경로. 모든 외부 Supabase 호출은 mock, 다른 외부 origin은 차단한다. 실제 결제/메일/DB 요청은 하지 않는다. 공개 검색→상품상세 클릭은 desktop/mobile에서 수행한다.
- slow 설정: CDP latency150ms, down200,000B/s(1.6Mbps), up93,750B/s(0.75Mbps), CPU4배 slowdown. 요청된 합성 프로필이며 실제 지역/망 측정이 아니다. 로컬 서버·route interception의 동작 때문에 header TTFB를 실제150ms RTT로 해석할 수 없다.
- LCP는 networkidle 관찰 시점 후보, `clsObserved`는 최근 입력과 무관한 layout-shift의 단순 누적이다. 표준 CLS session-window 계산·장기세션·p75를 구현한 값은 아니다. INP는 대표 사용자 상호작용·field population을 측정하지 않았으므로 **NOT_MEASURED**다. 외부 폰트·CDN이 차단되어 있어 실서비스 폰트 로딩/CLS를 보증하지 않는다.
- field CWV는 실제 사용자 방문분포와 lab 측정을 구분해야 한다. 좋은 기준은 LCP≤2.5초/INP≤200ms/CLS≤0.1의 p75이며 이 감사가 그 field 통과를 인증하지 않는다. [Google web.dev Web Vitals](https://web.dev/articles/vitals).

## 측정값과 변경 전후 비교

<!--metrics-start-->
최종 로컬 측정 시각: 2026-10-19T07:33:15.950Z (UTC). fixture·장치·표본의 제한을 위와 같이 적용한다.

| 항목 | 변경 전 | 변경 후 | 판단 |
|---|---:|---:|---|
| 전체 JS 합계(lazy 포함) | 4,079,044 B | 3,895,340 B | 183,704 B 감소 (4.50%); 초기 전송량과 다름 |
| index JS raw | 831,491 B | 769,796 B | 생산 inspector 제거·호환 dependency patch |
| index JS gzip | 248,392 B | 240,310 B | 단일 chunk 비교; 전체 초기 체인 아님 |

| 로컬 SSR 경로 | 전 warm 중앙값(ms) | 후 warm 중앙값(ms) |
|---|---:|---:|
| / | 21.79 | 22.50 |
| /brands | 9.02 | 10.06 |
| /buying-guide | 7.19 | 6.97 |
| 상품 fixture | 9.08 | 8.61 |

홈의 모듈 첫 요청은 273.46→271.20ms다. 작은 표본·동시 개발 부하가 섞여 있으므로 인과적 개선율/SLA로 일반화하지 않는다.

| 최종 browser 관찰 | LCP 후보(ms) | layout-shift 누적 | DOMContentLoaded(ms) |
|---|---:|---:|---:|
| desktop Home | 288 | 0.000271 | 107.8 |
| mobile Home | 96 | 0.000000 | 107 |
| slow-mobile Home | 5,192 | 0.000000 | 13,992 |
| slow-mobile 상품 fixture | 4,196 | 0.001825 | 10,445.7 |

느린 mobile은 여전히 약4초대 LCP 후보로 개선이 필요하다. before의 원래 감사에는 browser LCP를 기록하지 않았으므로 최초 코드 대비 LCP 전후 개선을 주장하지 않는다. 중간 dependency patch 관찰은 별도 JSON으로 보존했지만 단일 lab 실행 차이를 성과로 판정하지 않는다. INP·표준 field CWV는 미측정이다.
<!--metrics-end-->

production API `/api/catalog?kind=page&limit=1&offset=0`는 200/total5990/응답1,432bytes/header840.1ms였다. Home은1,207.4ms/123,448bytes, brands517.0ms/103,321bytes, guide518.8ms/27,917bytes다. 모두 단일 관측값이며 비교 국가/회선/배포 전후의 유의한 변화로 제시하지 않는다. 공개 HTML/API에서 검사한 private price key 이름은 발견되지 않았다. 모든 가능한 비밀 필드나 인증별 endpoint 검사를 대체하지 않는다.

## 실제 최적화와 남은 과제

Vite inspector는 개발 시 JSX에 `code-path`를 주입한다. 기존 설정은 생산 client build에도 이를 주입했으나 SSR build에는 넣지 않았다. 이번에 `command === 'serve'`로 한정해 생산 JS의 반복된 내부 파일 경로 속성을 제거했다. 디자인·가격·번역·구매 흐름과 개발 inspect 기능을 유지했다. dependency security patch와 함께 build/unit/SSR/브라우저 회귀를 검사했다. 전후 전체 JS 합계에는 lazy Admin·OpenCC chunk도 포함되므로 첫 방문 다운로드 절감과 동일하지 않다.

**SEO-002/P2 / PARTIAL:** 13언어 eager locale chunk는 언어별 동적 chunk로 분리해 로컬 검증을 완료했다. English fallback은 eager로 유지하고 zh-TW→zh→en 계층, 요청별 SSR 언어 격리, hydration과 언어 chunk 실패 시 English 복구를 확인했다. 다만 저속 mobile LCP 후보와 초기 main JS의 크기는 여전히 개선 대상이다. OpenCC 약1.1MB는 zh-TW에서만 dynamic import하며 Admin도 lazy다. 이 로컬 결과를 실제 국가망·field CWV 통과나 매출 증가로 해석하지 않는다.

**SEO-003/P2:** 실제 국가별망·field INP/CWV, 운영 query plan·cache HIT율·API p95/오류율·서버 resource·전체 이미지 HTTP 검증은 공백이다. 적은 비용의 운영 RUM/기존 GSC·서버 log부터 기준값을 마련하고 PII/가격/회사 식별정보를 분석 payload에 넣지 않는다. 대형 인프라/검색SaaS를 지금 도입할 근거는 없다.

실험 단위는 검색유입 자체보다 organic→상품→business application→qualified enquiry/RFQ→첫 주문을 기준으로 한다. 현재 traffic 이벤트는5개뿐이고 매출·결제·RFQ 수락과 연결되지 않아 order conversion·gross margin·CAC의 정확한 성과를 이 감사에서 제시할 수 없다. 이벤트/원장 확장은 [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md)의 개인정보·회계 정의에 따른다.

## 재실행

```bash
npm run build
node scripts/audit-public-runtime.mjs
node --test tests/ssr-http.http.mjs
```

이 스크립트는 기본 fixture preview를 자체 생성·종료하며 외부 호출을 전달하지 않는다. 측정값은 해당 실행의 장치·부하·build를 반영한다. before 자료를 덮어쓰지 말고 변경 단위를 기록하여 비교한다. 운영 URL 자동 제출·규제문구 게시·bulk SEO publication은 수행하지 않았다.


## 언어 chunk 추가 분리와 전후 실측 (2026-10-19)

앞선 표는 최초 감사 단계의 기록이다. 아래는 **그 뒤 locale 분리 작업의 새 기준값과 결과**이며 양쪽 build의 파일명·SHA256·크기를 별도로 저장했다. 그 사이 footer·404·공급확인 등 UX 코드도 포함되므로 main chunk 전체 변화를 locale 단독의 인과 효과로 주장하지 않는다.

`src/i18n.ts`는 English fallback만 정적으로 가져오고 나머지는 설치된 i18next의 backend 인터페이스로 언어별 dynamic import한다. Vite의 기존 모든 locale→한 chunk 규칙을 언어별 chunk 규칙으로 바꿨다. SSR은 서버 전용 13언어 resources와 요청별 독립 i18next instance를 사용한다. client는 초기 언어 로딩 후 mount하여 번역 전 화면과 hydration 차이를 막는다. 첫 언어 chunk가 실패하면 English로 새로 render하고, 같은 실패언어를 초기 preference effect가 다시 덮어쓰지 않는다. URL을 강제로 바꾸지 않고 복구하며 reload로 언어 다운로드를 다시 시도할 수 있다.

| HTML entry+modulepreload JS 합계 | 분리 전 | 분리 후 | 관찰 |
|---|---:|---:|---|
| raw bytes | 1,826,987 B | 1,319,240 B | 507,747 B 감소 (27.79%) |
| 개별 gzip 크기 합계 | 572,930 B | 408,660 B | 164,270 B 감소 (28.67%) |

위 합계는 HTML의 초기 정적 dependency 집합이다. KO 등의 요청언어 chunk는 비동기 추가 전송이며 아래 browser JS 합계에 포함한다. gzip은 실제 서비스의 compression 측정이 아닌 개별 build 파일의 gzip 추정치다. 로컬 preview는 raw 전송했으므로 전송시간을 gzip 크기로 환산하지 않는다.

| 단일 cold-context lab 관찰 | 전 JS raw | 후 JS raw | 전 LCP 후보 | 후 LCP 후보 | 전/후 DOMContentLoaded |
|---|---:|---:|---:|---:|---:|
| desktop / | 1,826,987 B | 1,319,240 B | 500ms | 520ms | 522.3/549.2ms |
| desktop /ko/buying-guide | 1,826,987 B | 1,369,240 B | 88ms | 80ms | 104.7/93.2ms |
| slow-mobile / | 1,826,987 B | 1,319,240 B | 5,324ms | 4,464ms | 13,885.6/11,522.3ms |
| slow-mobile /ko/buying-guide | 1,826,987 B | 1,369,240 B | 4,124ms | 3,644ms | 10,270.0/7,731.2ms |

각 profile/경로는 1회 관찰이며 shared host의 개발 부하가 섞인다. 이후 값을 포함해 low-speed 목표를 달성했다고 판정하지 않는다. 필드 INP·표준 CLS session window·국가별 회선·실제 Supabase latency는 NOT_MEASURED다. 외부 폰트/네트워크 요청은 차단했고 동일 fixture·동일 느린환경 설정(150ms, down1.6Mbps/up0.75Mbps, CPU4배)을 사용했다.

브라우저 13언어에서 English와 해당 언어만 다운로드하고, zh-TW는 기존 언어 계층상 zh도 요청함을 확인했다. 모두 JS/hydration 오류가 없었다. KO chunk를 의도적으로 차단한 경우 English 본문으로 복구했고 빈 화면·hydration 오류가 없었다. private login form의 기존 `await i18n.changeLanguage()` API와 입력 보존은 기존 browser 회귀로 확인한다. SSR 동시 12언어 요청과 다음 English 요청은 HTML lang·canonical뿐 아니라 해당 언어 footer 본문을 검사했다.

증거: [bundle 기준값](evidence/locale-bundles-before.json), [bundle 결과](evidence/locale-bundles-after.json), [browser 기준값](evidence/locale-performance-before.json), [browser 결과](evidence/locale-performance-after.json), [19개 언어·navigation·fallback·공급 browser 회귀](evidence/locale-loading-browser.log), [언어별 실제 chunk 요청](evidence/locale-loading-browser.json), [SSR 최종 회귀](evidence/ux-locale-ssr-final.log). 재현은 `npm run build`, `node scripts/audit-locale-loading.mjs after`, `node --test tests/locale-loading.browser.mjs tests/ssr-http.http.mjs` 순서로 수행한다. 기준값 before JSON은 덮어쓰지 않는다. 운영 배포·cache hit율·GSC 수집상태는 이 코드 변경으로 검증한 것이 아니다.

최종 전체회귀 후 같은 최종 build를 다시 측정했다. 초기 raw절감 27.79%, gzip 추정절감 28.67%. 마지막 slow-home LCP 후보는 4464ms로 남으며 목표를 달성했다고 판정하지 않는다. [마지막실행](evidence/continuation/performance-final.log).

## 2026-10-26 합성 SKU 규모의 대체 검색

기존5,990행에1만/3만/10만의 반복 합성 행을 추가해 실제 build의 대체 검색/페이지/facet을 측정했다. 관련도 점수를 요청 안에서1회 계산하도록 개선하고 기존결과32조건정확일치를검증했다. 10만행 검색 중앙값17.9→14.6초,6천행0.893→0.887초로 관찰됐으며6천규모의유의한개선이나10만처리목표달성으로보고하지않는다. 원격DB/실사용/국가망의성능이아니다. [범위·측정·한계](CATALOG_SCALE_LOCAL.md).
