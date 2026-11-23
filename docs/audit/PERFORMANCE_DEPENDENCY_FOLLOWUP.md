# 의존성·초기 JavaScript 후속 개선

기준일: **2026-10-25 (Asia/Tokyo)**. 원문17/18절, TECH-004/007과 SEO-002의 로컬 후속 작업이다. 운영배포·DB변경·실결제·고객통지 없이 기존 작업 트리를 보존했다. 10/19의 성능 before/after JSON은 덮어쓰지 않고 별도 [20261025 증거](evidence/20261025/performance-dependency-summary.json)를 남겼다. 실서비스 트래픽·국가별망·field CWV 검증은 아니다.

## 의존성 재점검과 수정

과거7개 advisory는 과거 조회 시점의 결과다. 10/25의 변경 전 실제 `npm audit`는 **4개(high1·moderate3)**였다. 직접 production 의존성 Zod4.3.5에 새 high advisory가 잡혔고, 나머지는 parser와 Tailwind의 파생 경로였다. 과거 결과를 현재 취약점 수로 재사용하지 않았다.

- `zod`를4.6.7로 갱신했다. [제공자 advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)는4.6.6을 수정버전으로 명시한다. 이 앱에서 실제 공격이 발생했다는 뜻은 아니다.
- Tailwind는**3.4.19를 유지**했다. `postcss-selector-parser`만6.1.4→7.1.6으로 exact override했다. npm이 제시하는 Tailwind4 강제전환은 하지 않았다. **parser 자체는 transitive major 변경**이므로 단순 same-major patch라고 부르지 않는다.
- [parser advisory](https://github.com/advisories/GHSA-rj75-hqrm-r3gf)는7.1.6의 수정과, 공격자 제공 selector를 동기 파싱할 때의 도달조건을 설명한다. 이 프로젝트는 신뢰한 저장소 CSS의 빌드 도구로 사용한다. [7.0 release](https://github.com/postcss/postcss-selector-parser/releases/tag/v7.0.0)의 순회 중 삽입 동작 변경을 고려하여 현재 전체 소스를 고정한 CSS 차등 검증을 했다.

현재 소스 corpus와 index.css를 고정해 동일 Tailwind/PostCSS/Autoprefixer로 parser 교체 전후 컴파일했다. 출력은 양쪽**159,232bytes**, SHA-256 `1fd0300874fe7213a2bc8bd9f505229cdbc19edfef1889f2ba261e2d0e569030`로 byte 동일했다. 이는 검증한 현재 selector corpus의 동작 보존이지 미래 모든 CSS의 호환성 보장은 아니다. full corpus는 로컬 임시파일로만 사용하고 입력 hash·출력 CSS·결과를 증거로 남겼다.

최종 **전체 advisory0, production advisory0**. [전](evidence/20261025/dependency-before.json), [후](evidence/20261025/dependency-after.json), [production후](evidence/20261025/dependency-production-after.json), [CSS비교](evidence/20261025/css-compatibility.json). lockfile과 override를 함께 리뷰해야 하며 advisory0을 소스 전체 보안 인증으로 해석하지 않는다.

## 공개 경로 분리와 SSR 보존

`src/context/PublicRouteComponents.ts`의 browser 기본값은 ProductDetail·SmilyProductDetail·Brands·BrandShop·BuyingGuide·Wholesale 여섯 경로의 dynamic import다. `App`은 이 context에서 경로 구현을 가져온다. `entry-server.tsx`는 같은 여섯 구현을 eager import해 Provider로 주입한다. 따라서 `renderToString`은 완전한 본문을 유지하며 브라우저는 선택하지 않은 상품상세/NMN/SMILY/브랜드 코드까지 홈에서 다운로드하지 않는다. 브라우저 target이나 top-level await는 변경하지 않았다.

client route chunk 실패에는 국소 ErrorBoundary를 추가했다. header/footer와 언어를 보존한 오류·전체 재조회·상품/홈 복귀를 제공한다. 390/1440px에서 BuyingGuide chunk를 실제 차단하고 재조회로 복구했다. 정상 SSR/locale hydration과 초기 home에서 불필요 경로 요청이 없음을 검사했다.

| HTML entry + modulepreload 초기 집합 | 변경 전 | 변경 후 | 감소 |
|---|---:|---:|---:|
| raw JS | 1,315,138B | 1,044,671B | 20.57% |
| 개별 gzip 크기 합계 추정 | 407,274B | 335,710B | 17.57% |

이 수치는 lazy 전체 합계·실제 gzip transport가 아니다. 선택된 경로와 locale의 추가 chunk는 별도 요청된다. 동시 작업 중 관리자/결제 코드도 바뀌었으므로 main 크기 차이를 분리 변경 하나의 순수 인과 효과로 해석하지 않는다. 양쪽 build 파일명·hash·초기 집합은 [before](evidence/20261025/locale-bundles-before.json)/[after](evidence/20261025/locale-bundles-after.json)에 있다.

## 실험실 관찰과 한계

150ms latency, down1.6Mbps/up0.75Mbps, CPU4배의 단일 cold-context 관찰이다. 외부 요청은 차단했고 로컬 SSR fixture를 썼다.

| 경로·환경 | LCP 후보 전→후 | DOMContentLoaded 전→후 |
|---|---:|---:|
| desktop / | 440 → 312ms | 456.9 → 328.9ms |
| desktop /ko/buying-guide | 84 → 84ms | 97.2 → 93.3ms |
| slow-mobile / | 4,464 → 4,508ms | 11,462.7 → 8,714.6ms |
| slow-mobile /ko/buying-guide | 3,912 → 3,592ms | 7,733.2 → 6,328.1ms |

**slow-home LCP는 개선을 입증하지 못했다.** 4초대로 남으며 목표 통과를 선언하지 않는다. KO guide와 DOMContentLoaded의 관찰 차이 역시 반복 표본·실제 국가망·field INP/표준CLS p75를 대신하지 않는다. 바이트 감소와 LCP는 별도 평가한다. [측정 전](evidence/20261025/locale-performance-before.json)·[후](evidence/20261025/locale-performance-after.json).

## 검증과 실패 기록

- TypeScript `tsc -b`, 변경 TypeScript lint: PASS.
- client/SSR/catalog build: PASS. 초기 전체빌드는 동시 편집 중 suspended 색상 map과 Checkout UUID 추론 타입에서 중단됐으나 root가 수정했다. 이후 전체타입검사와 빌드산출물·HTTP 검증이 통과했다.
- SSR/배포패키징/카탈로그24개: PASS. 공개 HTML h1·동시 언어 격리·private캐시·runtime의존성·미디어 중복 검사를 유지했다.
- locale19+브랜드8+cart5+신규 public route3 = **35/35 browser PASS**, 실패·skip0. 실제 계정/메일/PayPal 성공을 뜻하지 않는다.
- 최초 browser34/35의 브랜드 실패는 heading이 보인 직후 RPC 요청 완료 전에 배열을 검사하던 race였다. 원문 브랜드 조건을 유지하고 실제 catalog 응답을 기다리도록 바꾼 뒤 통과했다. [최초실패](evidence/20261025/performance-browser-first-attempt.log)를 보존했다.

[브라우저](evidence/20261025/performance-browser-tests.log) · [SSR](evidence/20261025/performance-ssr-tests.log) · [타입](evidence/20261025/typecheck-final.log) · [lint](evidence/20261025/performance-lint.log).

재실행은 `npm run build` 후 `node scripts/audit-locale-loading.mjs after docs/audit/evidence/20261025`다. `tests/locale-loading.browser.mjs`의 최신 JSON/스크린샷 출력은 `WELMES_BROWSER_AUDIT_OUTPUT_DIR`로 분리할 수 있다. 기존 before 파일은 다시 측정해 덮어쓰지 않는다. 새 public route3검사는 기존 `test:browser:audit`에 추가했다. 운영 적용·실측 field 성능·운영 백업/비밀/권한 검증은 root의 별도 출시 gate로 남는다.
