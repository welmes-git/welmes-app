# WELMES B2B Commerce

일본 상품의 해외 사업자 도매 플랫폼. React/TypeScript/Vite, Vercel API·SSR, Supabase Auth/PostgreSQL/RLS, PayPal 및 은행송금 흐름을 사용한다. 감사 기준일은 2026-10-19 JST이다.

## 로컬 실행

Node 24 이상과 npm을 사용한다(이번 검증은 Node 26.7.0). `npm ci` 후 `.env.example`를 참고해 **로컬 또는 테스트 프로젝트** 연결을 설정하고 `npm run dev`를 실행한다. 기본 주소는 http://127.0.0.1:3000 이다. Service role/결제 secret/메일 key는 `VITE_*` 변수에 넣지 않는다.

로컬 UI도 연결 설정에 따라 외부 Auth/DB/메일을 호출할 수 있다. 실고객·운영 상품을 테스트 fixture로 사용하지 않는다. 기존 `supabase_schema.sql` 하나만 실행해 최신 시스템을 설치하면 안 된다. 전체 migration 이력과 운영 schema는 별도 검증이 필요하다.

## 검증

```bash
npm run verify                 # lint, 전체 API 타입검사, build, unit/PGlite, SSR HTTP
npx playwright install chromium
npm run test:browser:audit      # mock 기반 가입/복구/계정/브랜드/동의/주문서
npm run audit:requirements     # 원문 전체 행과 보고서 연결 검사
npm run audit:products -- --output docs/audit/evidence/product-data.json
node scripts/audit-public-runtime.mjs  # build 후: 로컬 SSR/28개 공개 화면·lab 측정
npm audit --omit=dev
```

분석 동의 SSR의 조건부 검사까지 포함한 이번 최종 실행은 `VITE_TRAFFIC_ANALYTICS_ENABLED=1 TRAFFIC_ANALYTICS_ENABLED=1 npm run verify` 후 `TEST_TRAFFIC_SSR_ENABLED=1 TRAFFIC_ANALYTICS_ENABLED=1 npm run test:browser:audit`이다. 기본 build에서는 해당 enabled-SSR 검사 1개가 조건부 skip될 수 있다. 최신 suite는 결제 복구·13언어 chunk/fallback·390/1440px RFQ/서류 SQL 브라우저 여정도 포함한다.

`tests/full-schema-install.test.mjs`는 Supabase Auth/Storage 플랫폼을 모사한 새 PGlite에 기본 schema→`supabase/bootstrap/commerce-relations.sql`→모든 migration을 설치하고 거래·권한·전체 dump/restore를 검사한다. 실제 Supabase 운영 복원과 구분한다. 운영 적용 순서·호환성은 [적용 계획](docs/audit/LOCAL_MIGRATION_ROLLOUT.md)을 참고한다.

운영 카탈로그를 다시 읽어야 할 때만 `node scripts/audit-live-products-readonly.mjs --execute`를 사용한다. 소유자 로그인 1회, 최대30요청·16MiB, 원시 가격/인증값 저장 없이 집계·문제ID만 로컬에 남기는 읽기 전용 도구다. 기본 검증/CI에서는 이 명령을 실행하지 않는다.

전체 검증보다 특정 변경에 필요한 테스트를 먼저 실행한다. `.github/workflows/verify.yml`은 가상 Supabase 설정으로 실행하도록 준비되어 있으며 배포 단계는 없다. 실제 Sandbox 결제·메일 배달·운영 RLS는 별도 확인 대상이다.

`npm run build`는 client/SSR/catalog bundle 및 SEO 산출물을 만든다. `npm run preview:ssr`는 기본적으로 fixture 상품을 제공한다. **실제 운영 카탈로그 검증 결과와 혼동하지 않는다.** `SSR_LIVE_CATALOG=1`은 별도 test DB 연결을 확인한 뒤에만 사용한다. `verify:payments`, import/reprice/translation/production audit 스크립트는 외부 호출이나 쓰기를 할 수 있으므로 코드와 대상 환경을 확인하고 실행한다.

## 감사 결과

[종합 진단](docs/audit/EXECUTIVE_SUMMARY.md) · [기술](docs/audit/TECHNICAL_AUDIT.md) · [보안](docs/audit/SECURITY_AUDIT.md) · [상품 전수검사](docs/audit/PRODUCT_DATA_AUDIT.md) · [배포 준비](docs/audit/PRODUCTION_READINESS.md)

운영 배포/DB 변경/실제 결제/고객 알림은 이번 작업 범위에 포함하지 않았다. 로컬 수정 완료와 운영 적용 완료를 구분하며, 미확인 사실과 사업자 결정이 필요한 정책은 각 감사 문서에 기록한다.

## 2026-10-25 후속 검증

[원문 27절별 진행표](docs/audit/PROGRESS_2026-10-25.md)에 현재 구현과 미완료 범위를 구분했다. 신규 migration12~14는 계정 정지/복원, 관리자 읽기 전용 `/admin/operations`, PayPal 생성 응답 유실 복구를 제공한다. 코드·DB/API 호환성과 실제 Auth/Storage/Sandbox·담당자 대사는 [적용 계획](docs/audit/LOCAL_MIGRATION_ROLLOUT.md)을 검토해야 한다. 운영에 적용하지 않았다.

공유 build 산출물을 사용하는 성능 측정과 browser suite는 build를 동시에 실행하지 않는다. 오늘 locale/browser 출력 분리는 `WELMES_BROWSER_AUDIT_OUTPUT_DIR=docs/audit/evidence/2026-10-25`, 성능의 별도 출력은 `node scripts/audit-locale-loading.mjs after docs/audit/evidence/2026-10-25`로 지정할 수 있다. 기존 before 증거를 덮어쓰지 않는다.
