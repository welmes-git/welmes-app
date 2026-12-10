# WELMES 기술 감사

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


## 2026-10-25 최신 판정

10월25일새설치대상은68migration이며 member_access_events·관리자health·PayPal생성복구를추가했다. 공개경로는client지연로딩/server즉시렌더 Provider로분리했고서버HTML본문을유지한다. [27개절별 진행표](PROGRESS_2026-10-25.md). 아래의10/19수치·발견상태는당시기록이며현재미완료판정은오늘진행표와등록부를기준으로한다.

기준일: 2026-10-19 JST. 대상 저장소는 `app/`이며, 상위 WELMES 디렉터리는 Git 저장소가 아니다. `main`에 다수의 기존 수정·미추적 파일이 있는 상태에서 조사했다. 기존 변경을 reset/stash/덮어쓰기하지 않았으며 이번 결과를 전체 `git diff`와 동일시하면 안 된다.

## 검증 범위와 증거

정적 소스, 기본 schema와 전체 추가 migration, 공개 저장본 5,990행, 로컬 Node/PGlite/Chromium, 운영 공개 URL 13개를 조사했다. 운영 카탈로그는 소유자 계정으로 읽기 전용 대조했으며, 운영 grants/RLS/migration 이력·실고객·실결제·배송 계약·창고 재고는 조회하거나 변경하지 않았다. 실행 기록은 [evidence](evidence/), 선언 목록은 [현재 inventory](evidence/continuation/architecture-inventory.json)에 있다. SQL 파일 이름이 미래 날짜여도 운영 적용일을 뜻하지 않는다.

- `VERIFIED`: 명시된 환경의 실행 검증만 통과. 운영 승인·실제 거래 성공을 뜻하지 않는다.
- `PARTIAL`: 기능 소스는 있으나 외부 연동·전체 여정 또는 운영 적용 미검증.
- `MISSING`: 해당 독립 기능/페이지를 확인하지 못함. 다른 화면 안의 기능 존재 여부를 따로 설명한다.
- `BROKEN`: 재현한 오류. `COMPLETED`는 로컬 수정·검증 완료, 배포 완료와 다르다.

## 후속 전체 설치·통합 검증

`tests/full-schema-install.test.mjs`는 실제 pgcrypto/pg_trgm, Supabase 플랫폼 Auth/Storage 모사와 fake 관리자에서 기본 schema → commerce foundation → 모든 migration 순서로 새 DB를 설치한다. business DDL을 제거하지 않고 publication도 생성한다. 기존 cart_items/reviews 누락 DDL은 `supabase/bootstrap/commerce-relations.sql`과 추가 migration20261111로 보완했다. 실제 Supabase Auth/Storage 서비스의 동작·운영 snapshot 복원은 별도다. 최신 실행은 [verify](evidence/continuation/verify.log)에 있다. [적용·복구 계획](LOCAL_MIGRATION_ROLLOUT.md) 없이 새 API와 DB를 따로 배포하지 않는다.

## 현재 아키텍처

| 영역 | 확인 내용 | 한계 |
|---|---|---|
| Frontend | React 19.2, TypeScript 5.9, React Router 7, Vite 7, Tailwind 3, Radix UI | SSR과 SPA가 혼합되어 페이지별 렌더링 수준 다름 |
| 상태·폼 | Zustand `src/store/useStore.ts`, React Hook Form/Zod 일부, i18next 13개 locale | 큰 store/db.ts 및 페이지에 여러 도메인이 결합 |
| Backend | Vercel `api/*.ts` 10개, `server/*.mjs`, Supabase RPC/Edge Functions | 단일 중앙 API 서버/정식 OpenAPI 정의는 없음 |
| Database | Supabase PostgreSQL, RLS, SQL 함수, view | ORM 없이 Supabase JS와 수동 row mapping 사용; 운영 schema 미조회 |
| 인증·승인 | Supabase Auth + `members.auth_id`, `status`, `application_state`, `is_admin` | 화면 guard는 편의 기능이며 실제 보호는 DB/RPC와 서버 검증에 의존 |
| 상품 | `products_public`, 승인 가격 view, admin view, catalog RPC, SEO manifest/source cache | 공개 projection은 원가·실물 가용성 검증 자료가 아님 |
| Storage | Supabase 상품 이미지/사업자 증명/문의 첨부, 로컬 public/media | 비공개 첨부의 signed URL·만료·백업 별도 운영 점검 필요 |
| Cache | 공개 HTTP CDN 300초 의도, 브라우저 공개 5분/회원 30초, 200항목 메모리 cache, 공개 저장본 fallback | 서버리스 인스턴스 간 메모리 공유 없음; 운영 CDN HIT율 미측정 |
| 결제·환율 | 서버 PayPal create/capture/webhook, 은행송금 대사 RPC, 서버 FX snapshot | 이번 검증은 mock/PGlite; PayPal Sandbox 실제 통합은 BLOCKED |
| 배포 | Vercel rewrites/functions/includeFiles, client/SSR/catalog 3개 산출물 | production/staging 프로젝트 매핑 및 롤백 실행은 확인하지 않음 |
| 예약 작업 | Vercel Search Console cron, 저장소의 SQL 메일-worker schedule 정의, 로컬 SD monitor 스크립트 | 실제 cron/worker 가동·중복 실행·만료 주문 sweeper 운영 여부 UNKNOWN |
| 로깅·관측 | console 진단, webhook event outcome, admin order event, support audit, mail outbox, traffic/GSC | 중앙 오류 집계·SLO·복구훈련 증거 없음; 일부 변경만 audit trail |
| 테스트 | Node test runner, PGlite SQL 실행, Playwright browser, SSR HTTP | 과거 migration의 정규식 검사도 많아 최신 전체 DB는 별도PGlite실행, 운영플랫폼 검증 대체 불가 |
| CI | 이번 `.github/workflows/verify.yml` 작성: build/lint/API/unit/SSR/browser/운영 의존성 audit | 파일만 로컬 준비; GitHub에서 실행한 결과는 없음 |

```mermaid
flowchart LR
  Buyer[해외 바이어] --> Public[공개 SSR·상품 검색]
  Public --> Auth[Supabase Auth]
  Auth --> Member[사업자 신청·관리자 심사]
  Member --> Price[승인 가격 RPC]
  Price --> Quote[서버 재계산 quote_order]
  Quote --> Order[place_order·가격/환율/수량 snapshot]
  Order --> Pay[PayPal 서버 API 또는 송금 대사]
  Pay --> Fulfil[관리자 주문·공급처 발주·배송정보]
  Buyer --> Inquiry[비회원/회원 문의]
  Inquiry --> Staff[관리자 inbox·메일 outbox]
```

신규 commercial_rfq_api/convert_commercial_rfq가 별도 RFQ 버전·확정 조건·바이어 수락→pending 은행 주문 흐름을 구현한다. commercial_trade_document_api는 수락 스냅샷에 연결된다. 기존 직접 주문 흐름은 유지하며 실제 운임·규제·공급 사실은 관리자 증빙을 필요로 한다.

## 전체 화면 라우트

각 경로에 `/ko`, `/ja`, `/zh-TW`, `/fil` 등 locale prefix를 적용하는 wrapper가 있다. 추가 RFQ·무역서류 및 SPA 404를 포함한 현재 경로는 App.tsx와 후속 inventory JSON을 기준으로 한다. 동적 ID/slug/brand는 데이터별 URL이며 모든 5,990개 URL을 브라우저로 방문한 것은 아니다.

| URL/기능 | 소스 | 상태·확인 |
|---|---|---|
| `/` | Home.tsx | VERIFIED: 공개 운영 200, 로컬 SSR 및 브라우저 검사 |
| `/products` + search/category/sort/page | ProductList.tsx | VERIFIED(로컬 검색/공개 HTTP 한정). 운영 HTML은 SPA shell/noindex |
| `/products/:id/:slug?` | ProductDetail.tsx | VERIFIED: fixture guest·승인 상태 UI와 SSR/redirect; 실상품 구매 미검증 |
| `/product/:id` | legacy redirect | VERIFIED: fixture 301 canonical |
| `/brands`, `/brands/:brand` | Brands/BrandShop | VERIFIED: directory alias/search/filter/mobile 및 SSR |
| `/brands/smily-method/products/:jan` | SmilyProductDrafts | PARTIAL: 초안 전용 상세. 실제 판매 상품 인증과 다름 |
| `/buying-guide` | BuyingGuide.tsx | VERIFIED: 공개 200·SSR·locale |
| `/wholesale`, `/wholesale/:category` | Wholesale.tsx | VERIFIED(콘텐츠 단위/SSR tests), 실거래 전환율 UNKNOWN |
| `/register` | Register.tsx | PARTIAL 전체 여정: mock 가입·파일 업로드·신청, 실메일 전달 미검증 |
| `/login` | Login.tsx | VERIFIED: mock 로그인/상태별 이동/복구; 실계정 미사용 |
| `/reset-password` | ResetPassword.tsx | VERIFIED: mock 만료/복구/전역 로그아웃; 실메일 미발송 |
| 이메일 인증 | Auth callback + Register/App | 별도 `/verify-email` MISSING; callback/가입 화면에 구현, mock 재개 검증 |
| `/pending` | PendingApproval.tsx | PARTIAL: 심사/수정요청 상태, 운영 심사 통지 미검증 |
| `/account` | MyAccount.tsx | VERIFIED: mock 주문/검색/통화/오류 재시도/프로필/모바일 |
| `/wishlist` | Wishlist.tsx | VERIFIED(로컬 저장 확인·서버 실패 회복 tests); 실제 multi-device 서비스 미검증 |
| cart | Header/CartDrawer | 독립 `/cart` MISSING. drawer+서버 cart 동기화 단위테스트 존재 |
| `/quotations`, `/admin/quotations` | Quotations.tsx | 정식 quote/revision/expiry/acceptance/order conversion 로컬 구현, 운영 미적용 |
| `/trade-documents`, `/admin/trade-documents` | TradeDocuments.tsx | proforma/commercial invoice/packing list 증빙 gate·불변 발행 로컬 구현 |
| `/checkout` | Checkout.tsx | PARTIAL: 승인 guard·서버 quote/order·결제코드, 실제 Sandbox 전체 미검증 |
| `/order/:id/print` | OrderPrint.tsx | VERIFIED: 수정한 주문 snapshot 인쇄 fixture 3종/모바일/오류복구 |
| 주문 이력/설정 | `/account?tab=orders/account` | 독립 `/orders`, `/settings` MISSING; 계정 내부 탭으로 존재 |
| `/support` | BuyerSupportPage/FAQ | PARTIAL: 공개 200·mock 문의 테스트, 발송/응대 운영 미검증 |
| FAQ/배송/반품 | support FAQ·buying guide·약관 | 독립 페이지 MISSING, 정확성/정책 합의는 DECISION_REQUIRED |
| `/terms`, `/privacy` | Legal.tsx + content/legal | 공개 200, PARTIAL: 한국어 문서의 국제 적합성·다국어 검토 필요 |
| `/admin`, `/admin/supply` | AdminDashboard/AdminSupply | PARTIAL: unit/PGlite 동작 일부 검증, 실운영 권한/처리 E2E 미검증 |
| 없는 URL | SSR notFound + NotFound.tsx | 서버 404/noindex·13언어 SPA 복귀/검색 구현 및 검증 |

## 전체 Vercel API

| Endpoint | 메서드·역할 | 근거/검증 공백 |
|---|---|---|
| `/api/catalog` | GET/HEAD, facets/page/ids 공개 조회 | 익명 전용 가격 제거, query bounds·HTTP tests. 승인 가격은 이 API를 사용하지 않음 |
| `/api/ssr` | GET/HEAD, rewrite 원본 route | SSR HTML/301/404/503. 오류 stack 공개 제거를 이번에 양쪽 adapter에서 실행 검증 |
| `/api/crawl` | GET/HEAD, robots/sitemap index/llms | renderer·DB 장애와 독립인 crawl 파일. tests 통과 |
| `/api/paypal?action=create/capture/reconcile` | POST, 인증 세션·본인 주문 | 서버 재계산·가격 snapshot과 capture 검증; 실제 provider 왕복 미검증 |
| `/api/paypal-webhook` | POST, PayPal signature | raw Node stream 처리·UTF-8·재시도·위조 서명 mock 검증 |
| `/api/fx` | 공개 호출, 저장환율 조회·오래된 경우 갱신 | **read-only로 간주하면 안 됨**: GET이 서버 FX 값을 갱신할 수 있어 운영 요청 미실행 |
| `/api/locale` | country header 반환 | private no-store, header 형식 검사 |
| `/api/support` | buyer support action API | Origin·인증·guest identity·DB RPC/첨부. 실문의/메일 생성 안 함 |
| `/api/traffic` | POST 수집, GET 관리자 health | 동의/GPC/DNT/PII 제거/검증된 conversion proof; 전체 매출 funnel은 부재 |
| `/api/search-console` | 관리자 GET/POST, 인증 cron GET | GSC credential/OAuth·동기화·저장; GET cron은 DB 쓰기 가능해 운영 요청 미실행 |

Supabase Edge Functions `send-email`, `member-mail-worker`, `buyer-support-mail`은 위 10개와 별도다. SQL 함수명 113개(내부 helper·trigger 함수 포함, 호출 가능한 RPC 개수와 다름)의 정적 선언 파일/라인은 현재 inventory JSON에 수록했다. 대표 거래 함수는 `save_member_application`, `quote_order`, `place_order`, `mark_order_paid`, `record_wire_payment`, `expire_unpaid_orders`, `admin_update_order`, `generate_purchase_orders`다. 메일 함수/예약 endpoint의 실제 배포 및 비밀키 권한은 UNKNOWN이다.

## 데이터 모델·관계

기본 schema+65개 migration+foundation 정적 선언에서 테이블명56개·view6개·함수명113개를 찾았다. 이는 comments를 제외한 선언 inventory이며 dynamic SQL, ALTER 전체 및 운영 DB의 완전한 ERD는 아니다.

- 회원: `auth.users → members`, `member_consents`, `member_mail_outbox`, `member_wishlist/imports`.
- 상품·공급: `products`, `suppliers → product_supply`, 판매 `orders → purchase_orders → purchase_order_items`. 하나의 product_supply product_id가 하나의 supplier만 가리킨다.
- 주문·결제: `members → orders → order_items`. 주문 행에 기준 JPY subtotal/vat/total, 별도 charge currency/amount/fx/payment/refund/dispute/deadline 값. `paypal_webhook_events`, `admin_order_events`로 일부 상태 이력 보관.
- 가격·통화: `fx_rates`, `tax_rules`, `smily_price_rules`, `smily_supplier_quote_lines`. 공급 원가와 reference/wholesale selling price는 별도다. SMILY 조건을 타 브랜드 공통률로 확대하지 않았다.
- 상품 검수/번역/SEO: product name/description runs, official sources, review samples, publication settings, launch reviews, `catalog_seo_changes`.
- 고객지원: legacy `support_rooms/messages`와 새 `buyer_support_*` 테이블 병존. 실제 활성 UI와 과거 코드를 구분했다.
- 마케팅: `traffic_*`, search query/GSC import/API reports. 90일 traffic 보관 정책의 실제 cron 삭제 실행 여부는 미확인.
- **TECH-001/P1**: `cart_items`, `reviews`를 db.ts가 조회·쓰기하지만 tracked baseline/migrations에 CREATE TABLE이 없다. 운영에 존재할 수 있으나 새 test DB 복원 가능성은 증명되지 않는다. migration 전체를 임의 적용하지 말고 운영 schema dump를 비식별 clone과 비교하여 누락 DDL/권한을 재현해야 한다.

기본 `supabase_schema.sql` 단독 설치는 과거의 공개 products SELECT·자기 회원 row UPDATE 정책을 포함한다. 후속 lockdown/member migrations를 적용한 시스템과 보안 수준이 다르므로 기본 SQL 하나를 운영에 실행하는 설치 절차를 금지한다. 최신 DB의 실제 적용 상태는 보안 감사와 release gate에서 별도 확인한다.

## 환경·배포·운영

`.env`, `.env.local`, `.env.localx` 및 `.vercel` 디렉터리가 로컬에 존재한다. secret 값은 보고서에 저장하지 않았으며 환경 변수 이름만 inventory에 기록했다. `.gitignore`는 env/private inbox를 제외한다. 저장소 전체/과거 commit의 secret scan, 키 회전·제한 권한·백업 암호화는 이번에 인증하지 않았다.

`.env.example`를 추가해 로컬/서버 전용 설정을 분리했다. `VITE_*`는 브라우저로 공개되므로 service role, PayPal secret, 메일 키를 넣으면 안 된다. staging DB/project 식별자는 확인되지 않았다. CI는 가짜 Supabase URL과 sandbox 설정을 사용하고 배포·메일·결제를 수행하지 않도록 작성했다. 로컬 감사 실행 Node는 26.7.0이며 새 CI Node 24 설정의 실제 runner 결과는 아직 없다.

Vercel은 build 후 client index.html을 SSR template로 이동시킨다. 함수 패키징은 SSR external packages/includeFiles에 민감하며 packaging 테스트가 이를 검사한다. 이번 build는 source cache 압축 합계 약 9.2MB/60 bucket을 패키징했고 운영 배포는 하지 않았다. 버전·lockfile·Vercel artifact·DB 변경 버전을 함께 보관해야 재현 가능한 rollback이 된다.

## 기술 부채와 우선순위

| ID | 우선순위 | 근거·영향 | 다음 조치 |
|---|---|---|---|
| TECH-001 | P1 PARTIAL_LOCAL_VERIFIED | cart_items/reviews 생성 DDL 누락; fresh DB/복구 검증 불가 | 실제 schema와 migration lineage 대조, 비식별 clone 전체 설치·restore |
| TECH-002 | P2 COMPLETED(local) | 초기 테스트 502 중 3 실패: 삭제된 번역 CLI import, 11↔12 언어, 5↔4 provider 기대 | 현행 수동 도구의 순수 helper·경계검증으로 이관, 지원 provider identity/언어 명시 검증 유지 |
| TECH-003 | P2 COMPLETED(local) | lint가 생성 output까지 검사 + unused helper, API 3개 미검사 | 생성물만 lint 제외, 실제 unused 제거, `api/*.ts` 모두 typecheck |
| TECH-004 | P1/P2 PARTIAL | 초기 npm audit 24건(운영 3건); 버전 패치 후 운영 0, dev 7 | 현행 major 호환 보안패치 적용. Tailwind4 강제 upgrade 보류; 도구 advisory 영향 평가 |
| TECH-005 | P2 COMPLETED(local) | 수동 이름 export --size=0/음수/비정수 → 종료 안 되는 loop 가능 | 인증 전 1..1000 정수 검증, TSV 탭·줄바꿈 정규화, 회귀tests |
| TECH-006 | P2 COMPLETED(local) | SSR catch가 stack/path를 HTTP 본문으로 노출 | 서버 log로 진단 분리, 공개 generic 500/no-store, 두 adapter 회귀tests |
| TECH-007 | P2 COMPLETED_LOCAL(분할) | locale eager load를 필요한 언어만 로딩하도록 분리 | 초기JS 약29% 감소; 저속LCP·field 관측 잔여는 SEO 문서 |
| TECH-008 | P1 BLOCKED | 공식 staging·운영 policy/grants/restore/결제 Sandbox 전체 증거 없음 | clone 환경과 공급자 test credentials 제공 후 release gate 통과 |
| TECH-009 | P2 OPEN | 실패율·mail backlog·FX stale·재고원장/fulfilment SLO·알림 책임자 미확인 | 기존 로그 기반 dashboard/임계치/담당자와 복구 runbook, 신규 SaaS 강제 도입 없음 |
| TECH-010 | P2 COMPLETED(local files) | 기본 README가 Vite template, CI 정의 없음 | 프로젝트 README·환경 예시·검증 CI 작성. 원격 CI 실행은 미확인 |
| TECH-011 | P1 COMPLETED(local, 조건부 발생) | RPC 부재+빈 legacy catalog에서 production도 demo 상품/리뷰/재고 fallback | DEV일 때만 demo 허용, 실제 함수 실행으로 prod 빈 목록·dev demo·실제행 보존 검증 |

개발 서버 기본 host는 이번에 127.0.0.1로 한정했다. 필요 시 개발자가 `npm run dev -- --host`로 명시적으로 열 수 있다. 큰 monolith는 지금 전면 재작성하지 않고, 주문/공급/회원 영역에서 새 회귀검증과 함께 분리하는 것이 안전하다.

추가 성능 수정: 생산 build에서는 React inspector의 `code-path` 속성을 주입하지 않도록 개발 모드에 한정했다. 개발 inspect 기능은 유지한다. 전체 JS는 lazy chunk까지 합산한 값과 초기 chunk 값을 구분하여 SEO 문서에서 전후 비교한다.

## 성능·확장 판단

6천 SKU에서 pagination·bounded cache·필드 최소화·검색 인덱스가 이미 있다. 현재 문제는 즉시 대형 인프라 도입보다 데이터 진위·서버 권한·견적/배송 상태 구분이다. 1만 SKU는 현 query plan/동시접속 측정, 3만은 offset과 count·translation payload·source bucket 비용, 10만은 keyset pagination/집계 cache/언어 sitemap 분할(50,000 URL 이하)·공급업무 큐를 단계별 검증한다. 실제 DB EXPLAIN ANALYZE, p95 latency, cache HIT율, 서버 CPU/메모리, 국가별 성능은 미측정이다. 운영 부하 테스트를 실행하지 않았다.

현재 수치와 전후 비교, lab CWV의 해석은 [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md)에 있다.

## SQL 선언 전체 목록

아래는 최신 이름별 선언 파일이다. 함수 overload나 동적 정의의 완전한 실행 목록은 아니며, 실제 운영 적용과 권한은 별도 검증한다.

### 테이블

| 이름 | 마지막 선언 파일 |
|---|---|
| `members` | [supabase_schema.sql:7](../../supabase_schema.sql) |
| `products` | [supabase_schema.sql:24](../../supabase_schema.sql) |
| `orders` | [supabase_schema.sql:45](../../supabase_schema.sql) |
| `order_items` | [supabase_schema.sql:62](../../supabase_schema.sql) |
| `support_rooms` | [supabase_schema.sql:162](../../supabase_schema.sql) |
| `support_messages` | [supabase_schema.sql:174](../../supabase_schema.sql) |
| `notifications` | [supabase/migrations/20260707_notifications_and_chat_unread.sql:11](../../supabase/migrations/20260707_notifications_and_chat_unread.sql) |
| `search_queries` | [supabase/migrations/20260709_search_trends.sql:8](../../supabase/migrations/20260709_search_trends.sql) |
| `sd_product_changes` | [supabase/migrations/20260915_sd_monitor.sql:14](../../supabase/migrations/20260915_sd_monitor.sql) |
| `sd_watchlist` | [supabase/migrations/20260916_sd_watchlist.sql:11](../../supabase/migrations/20260916_sd_watchlist.sql) |
| `suppliers` | [supabase/migrations/202609169999_supply_pilot.sql:12](../../supabase/migrations/202609169999_supply_pilot.sql) |
| `product_supply` | [supabase/migrations/202609169999_supply_pilot.sql:37](../../supabase/migrations/202609169999_supply_pilot.sql) |
| `purchase_orders` | [supabase/migrations/202609169999_supply_pilot.sql:46](../../supabase/migrations/202609169999_supply_pilot.sql) |
| `purchase_order_items` | [supabase/migrations/202609169999_supply_pilot.sql:61](../../supabase/migrations/202609169999_supply_pilot.sql) |
| `product_name_enrichment_runs` | [supabase/migrations/20260919_product_name_enrichment.sql:35](../../supabase/migrations/20260919_product_name_enrichment.sql) |
| `brand_official_sources` | [supabase/migrations/20260920_product_name_enrichment_worker.sql:15](../../supabase/migrations/20260920_product_name_enrichment_worker.sql) |
| `product_name_quality_samples` | [supabase/migrations/202609209999_product_name_review.sql:36](../../supabase/migrations/202609209999_product_name_review.sql) |
| `product_publication_settings` | [supabase/migrations/20260922_product_publication_seo.sql:63](../../supabase/migrations/20260922_product_publication_seo.sql) |
| `product_description_translation_runs` | [supabase/migrations/20260924_product_description_translation.sql:62](../../supabase/migrations/20260924_product_description_translation.sql) |
| `fx_rates` | [supabase/migrations/20260928_server_fx_rates.sql:25](../../supabase/migrations/20260928_server_fx_rates.sql) |
| `tax_rules` | [supabase/migrations/20260930_destination_tax.sql:58](../../supabase/migrations/20260930_destination_tax.sql) |
| `buyer_support_rooms` | [supabase/migrations/20261003_buyer_support.sql:3](../../supabase/migrations/20261003_buyer_support.sql) |
| `buyer_support_messages` | [supabase/migrations/20261003_buyer_support.sql:12](../../supabase/migrations/20261003_buyer_support.sql) |
| `buyer_support_files` | [supabase/migrations/20261003_buyer_support.sql:17](../../supabase/migrations/20261003_buyer_support.sql) |
| `buyer_support_continuations` | [supabase/migrations/20261003_buyer_support.sql:21](../../supabase/migrations/20261003_buyer_support.sql) |
| `buyer_support_presence` | [supabase/migrations/20261003_buyer_support.sql:23](../../supabase/migrations/20261003_buyer_support.sql) |
| `buyer_support_audit` | [supabase/migrations/20261003_buyer_support.sql:24](../../supabase/migrations/20261003_buyer_support.sql) |
| `buyer_support_mail` | [supabase/migrations/20261003_buyer_support.sql:25](../../supabase/migrations/20261003_buyer_support.sql) |
| `buyer_support_rate` | [supabase/migrations/20261003_buyer_support.sql:31](../../supabase/migrations/20261003_buyer_support.sql) |
| `paypal_webhook_events` | [supabase/migrations/20261004_paypal_webhooks.sql:44](../../supabase/migrations/20261004_paypal_webhooks.sql) |
| `member_consents` | [supabase/migrations/20261006_member_application.sql:11](../../supabase/migrations/20261006_member_application.sql) |
| `member_mail_outbox` | [supabase/migrations/20261006_member_application.sql:27](../../supabase/migrations/20261006_member_application.sql) |
| `member_wishlist` | [supabase/migrations/20261008_member_account.sql:4](../../supabase/migrations/20261008_member_account.sql) |
| `member_wishlist_imports` | [supabase/migrations/20261008_member_account.sql:15](../../supabase/migrations/20261008_member_account.sql) |
| `product_launch_reviews` | [supabase/migrations/20261010_catalog_growth.sql:16](../../supabase/migrations/20261010_catalog_growth.sql) |
| `admin_order_events` | [supabase/migrations/20261011_admin_console.sql:64](../../supabase/migrations/20261011_admin_console.sql) |
| `traffic_metadata` | [supabase/migrations/20261012_traffic_analytics.sql:2](../../supabase/migrations/20261012_traffic_analytics.sql) |
| `traffic_sessions` | [supabase/migrations/20261012_traffic_analytics.sql:6](../../supabase/migrations/20261012_traffic_analytics.sql) |
| `traffic_events` | [supabase/migrations/20261012_traffic_analytics.sql:12](../../supabase/migrations/20261012_traffic_analytics.sql) |
| `traffic_ingest_limits` | [supabase/migrations/20261012_traffic_analytics.sql:23](../../supabase/migrations/20261012_traffic_analytics.sql) |
| `search_console_imports` | [supabase/migrations/20261012_traffic_analytics.sql:51](../../supabase/migrations/20261012_traffic_analytics.sql) |
| `search_console_api_reports` | [supabase/migrations/20261013_search_console_api.sql:2](../../supabase/migrations/20261013_search_console_api.sql) |
| `smily_price_rules` | [supabase/migrations/20261018_smily_method_pricing.sql:2](../../supabase/migrations/20261018_smily_method_pricing.sql) |
| `smily_supplier_quote_lines` | [supabase/migrations/20261018_smily_method_pricing.sql:3](../../supabase/migrations/20261018_smily_method_pricing.sql) |
| `catalog_seo_changes` | [supabase/migrations/20261102_product_seo_publication.sql:47](../../supabase/migrations/20261102_product_seo_publication.sql) |

### View

| 이름 | 마지막 선언 파일 |
|---|---|
| `product_name_queue_health` | [supabase/migrations/20260921_product_naming_backfill_guardrails.sql:246](../../supabase/migrations/20260921_product_naming_backfill_guardrails.sql) |
| `products_public` | [supabase/migrations/20261103_public_product_source_cache.sql:4](../../supabase/migrations/20261103_public_product_source_cache.sql) |
| `product_prices_approved` | [supabase/migrations/202610039999_hide_source_price_from_buyers.sql:24](../../supabase/migrations/202610039999_hide_source_price_from_buyers.sql) |
| `products_admin` | [supabase/migrations/20261002_close_products_base_table.sql:33](../../supabase/migrations/20261002_close_products_base_table.sql) |
| `product_name_pilot_metrics` | [supabase/migrations/20260922_product_publication_seo.sql:81](../../supabase/migrations/20260922_product_publication_seo.sql) |
| `catalog_seo_public` | [supabase/migrations/20261102_product_seo_publication.sql:69](../../supabase/migrations/20261102_product_seo_publication.sql) |

### RPC·함수

| 이름 | 마지막 선언 파일 |
|---|---|
| `is_admin` | [supabase/migrations/20260707_notifications_and_chat_unread.sql:31](../../supabase/migrations/20260707_notifications_and_chat_unread.sql) |
| `handle_new_user` | [supabase_schema.sql:141](../../supabase_schema.sql) |
| `increment_room_unread` | [supabase/migrations/20260707_notifications_and_chat_unread.sql:75](../../supabase/migrations/20260707_notifications_and_chat_unread.sql) |
| `decrement_product_stock` | [supabase/migrations/20260708_stock_management.sql:12](../../supabase/migrations/20260708_stock_management.sql) |
| `restore_product_stock` | [supabase/migrations/20260708_stock_management.sql:49](../../supabase/migrations/20260708_stock_management.sql) |
| `get_trending_searches` | [supabase/migrations/20260709_search_trends.sql:33](../../supabase/migrations/20260709_search_trends.sql) |
| `generate_purchase_orders` | [supabase/migrations/20261024_smily_stocked_trial_supply.sql:1](../../supabase/migrations/20261024_smily_stocked_trial_supply.sql) |
| `enqueue_product_name_enrichment` | [supabase/migrations/20260920_product_name_enrichment_worker.sql:100](../../supabase/migrations/20260920_product_name_enrichment_worker.sql) |
| `claim_product_name_enrichments` | [supabase/migrations/20260921_product_naming_backfill_guardrails.sql:186](../../supabase/migrations/20260921_product_naming_backfill_guardrails.sql) |
| `complete_product_name_enrichment` | [supabase/migrations/20260921_product_naming_backfill_guardrails.sql:70](../../supabase/migrations/20260921_product_naming_backfill_guardrails.sql) |
| `fail_product_name_enrichment` | [supabase/migrations/20260920_product_name_enrichment_worker.sql:329](../../supabase/migrations/20260920_product_name_enrichment_worker.sql) |
| `contains_japanese` | [supabase/migrations/202609209999_product_name_review.sql:28](../../supabase/migrations/202609209999_product_name_review.sql) |
| `approve_product_name_review` | [supabase/migrations/202609209999_product_name_review.sql:52](../../supabase/migrations/202609209999_product_name_review.sql) |
| `request_product_name_regeneration` | [supabase/migrations/202609209999_product_name_review.sql:163](../../supabase/migrations/202609209999_product_name_review.sql) |
| `sync_product_name_manual_lock` | [supabase/migrations/20260921_product_naming_backfill_guardrails.sql:41](../../supabase/migrations/20260921_product_naming_backfill_guardrails.sql) |
| `touch_product_updated_at` | [supabase/migrations/20260922_product_publication_seo.sql:8](../../supabase/migrations/20260922_product_publication_seo.sql) |
| `auto_publish_eligible_products` | [supabase/migrations/20260922_product_publication_seo.sql:104](../../supabase/migrations/20260922_product_publication_seo.sql) |
| `guard_product_publication` | [supabase/migrations/20260923_products_access_cutover.sql:5](../../supabase/migrations/20260923_products_access_cutover.sql) |
| `enqueue_product_description_translation` | [supabase/migrations/20260924_product_description_translation.sql:110](../../supabase/migrations/20260924_product_description_translation.sql) |
| `claim_product_description_translations` | [supabase/migrations/20260924_product_description_translation.sql:201](../../supabase/migrations/20260924_product_description_translation.sql) |
| `complete_product_description_translation` | [supabase/migrations/20260924_product_description_translation.sql:252](../../supabase/migrations/20260924_product_description_translation.sql) |
| `fail_product_description_translation` | [supabase/migrations/20260924_product_description_translation.sql:325](../../supabase/migrations/20260924_product_description_translation.sql) |
| `place_order` | [supabase/migrations/20261020_smily_order_snapshot.sql:1](../../supabase/migrations/20261020_smily_order_snapshot.sql) |
| `mark_order_paid` | [supabase/migrations/20260926_secure_checkout.sql:295](../../supabase/migrations/20260926_secure_checkout.sql) |
| `fail_order_payment` | [supabase/migrations/20260926_secure_checkout.sql:347](../../supabase/migrations/20260926_secure_checkout.sql) |
| `cancel_unpaid_order` | [supabase/migrations/20260926_secure_checkout.sql:370](../../supabase/migrations/20260926_secure_checkout.sql) |
| `upsert_fx_rates` | [supabase/migrations/20260928_server_fx_rates.sql:67](../../supabase/migrations/20260928_server_fx_rates.sql) |
| `record_wire_payment` | [supabase/migrations/20260929_wire_reconciliation.sql:293](../../supabase/migrations/20260929_wire_reconciliation.sql) |
| `expire_unpaid_orders` | [supabase/migrations/20260929_wire_reconciliation.sql:399](../../supabase/migrations/20260929_wire_reconciliation.sql) |
| `_price_order` | [supabase/migrations/20261019_smily_order_price_rules.sql:127](../../supabase/migrations/20261019_smily_order_price_rules.sql) |
| `quote_order` | [supabase/migrations/20261019_smily_order_price_rules.sql:158](../../supabase/migrations/20261019_smily_order_price_rules.sql) |
| `buyer_support_limit` | [supabase/migrations/20261003_buyer_support.sql:40](../../supabase/migrations/20261003_buyer_support.sql) |
| `buyer_support_room_view` | [supabase/migrations/20261003_buyer_support.sql:48](../../supabase/migrations/20261003_buyer_support.sql) |
| `buyer_support_api` | [supabase/migrations/20261003_buyer_support.sql:64](../../supabase/migrations/20261003_buyer_support.sql) |
| `expire_buyer_support_files` | [supabase/migrations/20261003_buyer_support.sql:207](../../supabase/migrations/20261003_buyer_support.sql) |
| `claim_buyer_support_mail` | [supabase/migrations/20261003_buyer_support.sql:213](../../supabase/migrations/20261003_buyer_support.sql) |
| `claim_webhook_event` | [supabase/migrations/20261004_paypal_webhooks.sql:67](../../supabase/migrations/20261004_paypal_webhooks.sql) |
| `record_webhook_outcome` | [supabase/migrations/20261004_paypal_webhooks.sql:87](../../supabase/migrations/20261004_paypal_webhooks.sql) |
| `refund_order` | [supabase/migrations/20261004_paypal_webhooks.sql:102](../../supabase/migrations/20261004_paypal_webhooks.sql) |
| `flag_order_dispute` | [supabase/migrations/20261004_paypal_webhooks.sql:167](../../supabase/migrations/20261004_paypal_webhooks.sql) |
| `catalog_normalize` | [supabase/migrations/20261005_catalog_pagination.sql:31](../../supabase/migrations/20261005_catalog_pagination.sql) |
| `product_search_text` | [supabase/migrations/20261005_catalog_pagination.sql:50](../../supabase/migrations/20261005_catalog_pagination.sql) |
| `catalog_strip_source_price` | [supabase/migrations/20261005_catalog_pagination.sql:83](../../supabase/migrations/20261005_catalog_pagination.sql) |
| `catalog_can_see_prices` | [supabase/migrations/20261005_catalog_pagination.sql:98](../../supabase/migrations/20261005_catalog_pagination.sql) |
| `catalog_card_json` | [supabase/migrations/20261022_catalog_jan.sql:1](../../supabase/migrations/20261022_catalog_jan.sql) |
| `catalog_detail_json` | [supabase/migrations/20261009_localized_seo.sql:31](../../supabase/migrations/20261009_localized_seo.sql) |
| `catalog_search_tokens` | [supabase/migrations/20261005_catalog_pagination.sql:141](../../supabase/migrations/20261005_catalog_pagination.sql) |
| `catalog_list` | [supabase/migrations/20261015_precise_product_search.sql:29](../../supabase/migrations/20261015_precise_product_search.sql) |
| `catalog_facets` | [supabase/migrations/20261005_catalog_pagination.sql:219](../../supabase/migrations/20261005_catalog_pagination.sql) |
| `catalog_by_ids` | [supabase/migrations/20261005_catalog_pagination.sql:239](../../supabase/migrations/20261005_catalog_pagination.sql) |
| `admin_product_page` | [supabase/migrations/20261005_catalog_pagination.sql:257](../../supabase/migrations/20261005_catalog_pagination.sql) |
| `guard_member_application` | [supabase/migrations/20261006_member_application.sql:46](../../supabase/migrations/20261006_member_application.sql) |
| `save_member_application` | [supabase/migrations/20261006_member_application.sql:61](../../supabase/migrations/20261006_member_application.sql) |
| `request_member_changes` | [supabase/migrations/202610269999_member_information_requests.sql:4](../../supabase/migrations/202610269999_member_information_requests.sql) |
| `member_application_events` | [supabase/migrations/20261030_member_mail_delivery.sql:31](../../supabase/migrations/20261030_member_mail_delivery.sql) |
| `claim_member_mail` | [supabase/migrations/20261030_member_mail_delivery.sql:52](../../supabase/migrations/20261030_member_mail_delivery.sql) |
| `retry_member_mail` | [supabase/migrations/20261030_member_mail_delivery.sql:65](../../supabase/migrations/20261030_member_mail_delivery.sql) |
| `merge_my_wishlist` | [supabase/migrations/20261008_member_account.sql:19](../../supabase/migrations/20261008_member_account.sql) |
| `set_my_wishlist` | [supabase/migrations/20261008_member_account.sql:32](../../supabase/migrations/20261008_member_account.sql) |
| `clear_my_wishlist` | [supabase/migrations/20261008_member_account.sql:43](../../supabase/migrations/20261008_member_account.sql) |
| `update_my_contact` | [supabase/migrations/20261008_member_account.sql:49](../../supabase/migrations/20261008_member_account.sql) |
| `guard_approved_member_identity` | [supabase/migrations/20261008_member_account.sql:60](../../supabase/migrations/20261008_member_account.sql) |
| `product_seo_languages` | [supabase/migrations/20261009_localized_seo.sql:2](../../supabase/migrations/20261009_localized_seo.sql) |
| `growth_product_blockers` | [supabase/migrations/20261010_catalog_growth.sql:2](../../supabase/migrations/20261010_catalog_growth.sql) |
| `admin_growth_queue` | [supabase/migrations/20261010_catalog_growth.sql:25](../../supabase/migrations/20261010_catalog_growth.sql) |
| `admin_launch_product` | [supabase/migrations/20261010_catalog_growth.sql:48](../../supabase/migrations/20261010_catalog_growth.sql) |
| `admin_console_snapshot` | [supabase/migrations/20261011_admin_console.sql:3](../../supabase/migrations/20261011_admin_console.sql) |
| `admin_console_page` | [supabase/migrations/20261011_admin_console.sql:36](../../supabase/migrations/20261011_admin_console.sql) |
| `admin_update_order` | [supabase/migrations/20261011_admin_console.sql:70](../../supabase/migrations/20261011_admin_console.sql) |
| `record_traffic_event` | [supabase/migrations/20261012_traffic_analytics.sql:26](../../supabase/migrations/20261012_traffic_analytics.sql) |
| `admin_import_search_console` | [supabase/migrations/20261012_traffic_analytics.sql:58](../../supabase/migrations/20261012_traffic_analytics.sql) |
| `admin_traffic_snapshot` | [supabase/migrations/20261012_traffic_analytics.sql:75](../../supabase/migrations/20261012_traffic_analytics.sql) |
| `purge_traffic_analytics` | [supabase/migrations/20261012_traffic_analytics.sql:108](../../supabase/migrations/20261012_traffic_analytics.sql) |
| `claim_search_console_sync` | [supabase/migrations/20261013_search_console_api.sql:13](../../supabase/migrations/20261013_search_console_api.sql) |
| `catalog_buyer_normalize` | [supabase/migrations/20261015_precise_product_search.sql:3](../../supabase/migrations/20261015_precise_product_search.sql) |
| `catalog_buyer_names` | [supabase/migrations/20261015_precise_product_search.sql:9](../../supabase/migrations/20261015_precise_product_search.sql) |
| `catalog_buyer_brand` | [supabase/migrations/20261015_precise_product_search.sql:12](../../supabase/migrations/20261015_precise_product_search.sql) |
| `catalog_buyer_document` | [supabase/migrations/20261017_multilingual_search_taxonomy.sql:8](../../supabase/migrations/20261017_multilingual_search_taxonomy.sql) |
| `catalog_buyer_exact_names` | [supabase/migrations/20261015_precise_product_search.sql:24](../../supabase/migrations/20261015_precise_product_search.sql) |
| `catalog_buyer_taxonomy` | [supabase/migrations/20261017_multilingual_search_taxonomy.sql:2](../../supabase/migrations/20261017_multilingual_search_taxonomy.sql) |
| `_price_order_before_smily` | [supabase/migrations/20261019_smily_order_price_rules.sql:2](../../supabase/migrations/20261019_smily_order_price_rules.sql) |
| `smily_sync_options` | [supabase/migrations/20261019_smily_order_price_rules.sql:164](../../supabase/migrations/20261019_smily_order_price_rules.sql) |
| `smily_catalog` | [supabase/migrations/20261021_smily_catalog.sql:1](../../supabase/migrations/20261021_smily_catalog.sql) |
| `smily_set_test_enabled` | [supabase/migrations/20261023_smily_test_controls.sql:1](../../supabase/migrations/20261023_smily_test_controls.sql) |
| `admin_member_mail_language` | [supabase/migrations/20261030_member_mail_delivery.sql:22](../../supabase/migrations/20261030_member_mail_delivery.sql) |
| `queue_member_information_request` | [supabase/migrations/20261027_member_information_request_language.sql:13](../../supabase/migrations/20261027_member_information_request_language.sql) |
| `member_email_language` | [supabase/migrations/20261030_member_mail_delivery.sql:7](../../supabase/migrations/20261030_member_mail_delivery.sql) |
| `admin_product_summary_page` | [supabase/migrations/20261031_egress_read_optimization.sql:2](../../supabase/migrations/20261031_egress_read_optimization.sql) |
| `admin_translation_stats` | [supabase/migrations/20261031_egress_read_optimization.sql:70](../../supabase/migrations/20261031_egress_read_optimization.sql) |
| `admin_translation_overview` | [supabase/migrations/20261031_egress_read_optimization.sql:113](../../supabase/migrations/20261031_egress_read_optimization.sql) |
| `product_seo_source_hash` | [supabase/migrations/20261102_product_seo_publication.sql:4](../../supabase/migrations/20261102_product_seo_publication.sql) |
| `product_seo_readiness` | [supabase/migrations/20261102_product_seo_publication.sql:8](../../supabase/migrations/20261102_product_seo_publication.sql) |
| `guard_product_seo_review` | [supabase/migrations/20261102_product_seo_publication.sql:27](../../supabase/migrations/20261102_product_seo_publication.sql) |
| `record_product_seo_change` | [supabase/migrations/20261102_product_seo_publication.sql:53](../../supabase/migrations/20261102_product_seo_publication.sql) |

