# 이번 감사의 변경 내역

**배포 후 갱신:** 이후 사용자의 배포 요청으로2026-10-26 운영 앱과 신규DB migration14개를 반영했다. 새 배포본 도메인 전환·기존13주문 금액/상태 보존·익명 권한 거절·운영 브라우저 smoke를 확인했다. [배포 결과와 남은 검증](RELEASE_2026-10-26.md)을 최신 상태로 사용한다. 아래의 미배포 표현은 배포 요청 이전 감사 기록이다.


**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


2026-10-19 JST. 기존 dirty/untracked 작업이 많은 상태에서 시작했다. 아래는 **이번에 수행한 변경만** 설명하며, 전체 git diff를 이번 변경으로 간주하지 않는다. commit·push·배포·운영 DB migration·실결제·고객통지는 수행하지 않았다.

## 결제·인가·보안

| 파일 | 변경 목적·구현 | 검증·배포 영향 |
|---|---|---|
| `api/paypal-webhook.ts` | parser 비활성화 Node raw stream 수신, generic 본문 오류, 미지원 method 무읽기405, refund/ignore 미완료 이벤트 재시도·outcome 오류500 | 실제 Readable/UTF-8/서명 거절/실패재전송/mock 회귀. 운영 webhook 통합은 미실행 |
| `server/webhook.mjs` | Node/Web 본문1MiB 상한, 선언/실측 byte 검사·조기중단, 분할UTF-8 보존 | 정확한한도·초과413·무서명검증/무DB쓰기·localhost HTTP 수신 확인. provider최대payload 미확인 |
| `api/paypal-webhook.ts` | 후속 atomic RPC로 미완료 event 복구·순서/종결 보호 | 동시/지연duplicate·역순·outcome중간실패전체rollback, receipt/state/outcome원자처리. 실제 Sandbox 미실행 |
| `server/payments.mjs` | expected orderId가 있으면 custom_id 누락/null/빈값도 거절 | 정상/금액/통화/주문참조 검증. 실제 결제·주문금액 변경 없음 |
| `api/ssr.ts` | 공개500에서 filesystem stack·내부 오류 노출 제거, server log 유지 | Node/Web adapter 실제 오류응답 회귀, 정상SSR HTTP |
| `tests/paypal-webhook-transport.test.mjs` | transport·본문경계·재시도·분쟁 중복 경합 회귀 | PayPal/DB는 stub; 실제live 서명 성공이라 주장하지 않음 |
| `tests/checkout-payment-integrity.test.mjs` | custom_id 누락값 검증 회귀 추가 | 기존 dirty 테스트 위 최소 추가 |
| `tests/security-access-matrix.test.mjs` | anon/pending/rejected/approved A·B/admin 역할과 SQL/RLS 검증 | fixture grant는 의도한값, 운영grant의 사본 아님 |
| `tests/security-hardening-proposal.test.mjs` | 실제 place_order/admin RPC와 제안 trigger 검증 | PGlite 격리DB에서만 실행 |
| `docs/audit/proposals/security-hardening.sql` | 신규·기존 주문 snapshot sourcePrice 제거, 분쟁open/lost 출고방지 제안 | **migration 폴더 밖, 운영 미적용**. 기존snapshot backfill은 승인·clone 검토 필요 |

SEC-006/007/013은 후속 추가migration/API에서 로컬구현·검증했다. 운영적용·제공자Sandbox·실제반품/재출고정책은 별도gate다.

## 사용자 화면

| 파일 | 실제 변경 | 검증·한계 |
|---|---|---|
| `src/pages/OrderPrint.tsx` | 허위 서울주소·등록번호·welmes.kr, 고정VAT10%·30일/7일·소유권/무서명효력 단정 제거. 기존공개 회사정보 및 저장subtotal/tax/shipping/total/charge/due를 사용. 주문기록임을 명시 | 해외/국내/legacy·조회오류/재시도/접근불가·390/1440·print media fixture3건. 법인등기나 상업송장 적격성 검증 아님 |
| `tests/order-print.browser.mjs` | 가상origin과 외부차단, 기록된금액·통화·기한·인쇄화면 확인 | 3/3 PASS, 실주문 생성 없음 |
| `src/components/CartDrawer.tsx` | 기존 Radix Dialog로 wrapper/overlay/title 교체, modal 이름·닫기label·Tab/Escape·focus복귀·스크롤잠금 | quote/가격/수량/권한 로직 보존, 새 dependency 없음 |
| `tests/cart-dialog.browser.mjs` | 390/1440×빈/상품 cart 키보드4건, 서버quote금액과ID/quantity입력 보존 | 4/4 PASS. 로그인/DB인가를 UI fixture로 입증했다고 해석하지 않음 |
| `src/lib/db.ts` | missing RPC+빈legacy조회에서 production demo상품/가짜리뷰/재고 fallback을 DEV환경에만 한정 | 운영데이터 그대로, 개발demo 유지, 실제legacy함수실행2건 회귀 |
| `tests/legacy-catalog-isolation.test.mjs` | production/undefined 환경에demo미노출·개발demo유지·실제행우선 | 현재운영에서demo표시가발생한것은미재현 |

## 상품 감사·도구 안전성

- `scripts/audit-product-data.mjs`, `tests/product-data-audit.test.mjs`: 로컬공개snapshot 전체5,990행과60sourcebucket·SEOhash·로컬이미지파일 대조, read-only/dry run, 원본가격/재고 UNKNOWN. 신규6+기존23 관련검사 통과. 외부이미지 대량HTTP나상품대량수정은 안 함.
- `scripts/lib/manual-name-options.mjs`, `scripts/manual-name-i18n.mjs`: export batch size1..1000정수와명령/파일을 인증 전에 검증, size0/음수의무한loop 차단, TSV열오염 방지. 기존수동번역지원은 유지하며 명령을 실제운영에 실행하지 않음.
- `tests/product-name-i18n-translate.test.mjs`: 이미삭제된자동CLI import를현재수동도구의순수옵션/TSV검증으로 이관. 제품이름숫자·단위·언어·lock guard tests는 유지.
- `tests/auth-flow.test.mjs`, `tests/product-name-providers.test.mjs`: 현재12개복구언어·4개지원provider identity 계약을 검증. 제품기능을없애거나 failing test를skip/삭제해 통과시킨 것이 아님.
- `supabase/functions/_shared/member-information-mail.ts`: 실제unused esc helper제거. 메일렌더링은기존공통escape경로 사용, 실메일발송 없음.

## 성능·개발·검증체계

- `vite.config.ts`: 생산client에개발용code-path속성을주입하지않도록serve에한정, 개발서버기본127.0.0.1. 개발inspect기능유지. 전후bundle·localTTFB와lab 관찰은 [SEO 감사](SEO_PERFORMANCE_AUDIT.md).
- `package.json`, `package-lock.json`: react-router/react-router-dom7.16.0→7.18.4, Vite7.3.0→7.3.7, PostCSS8.5.6→8.5.31 및 호환범위transitive보안patch. `--force` major upgrade안함. 운영audit3→0,전체24→7(Tailwind계열dev잔여).
- `package.json`: api/*.ts전체typecheck, verify, test:browser:audit, audit:products 명령 추가·정리.
- `eslint.config.js`: dist/output/tmp/gen생성물만lint대상에서제외, 소스검사유지.
- `.github/workflows/verify.yml`, `.env.example`, `README.md`: 가상Supabase·sandbox CI와서버전용secret/로컬실행·검증절차. GitHub CI실행·staging제공은미확인.
- `.gitignore`: 민감값이없는감사실행evidence log를재현가능한산출물로포함. 기존ignore변경은보존.
- `scripts/audit-public-runtime.mjs`: built fixture SSR4경로×5회,28개화면status200·runtime/hydration오류·overflow·익명검색→상세,합성느린망관찰. 외부origin차단/mock, 자체preview/browser종료.
- `tests/ssr-api-routing.test.mjs`: 두SSR adapter의generic500/no-store·서버진단보존검증.

## 후속 구현: 원문 전체 수행 요청 반영

| 파일/영역 | 구현 | 검증·운영 영향 |
|---|---|---|
| `20261105_payment_integrity.sql`, api/paypal.ts, api/paypal-webhook.ts, server/payments.mjs/webhook.mjs | refund/dispute/reconciliation 원장, 원자event/state/outcome, providerbinding·capturelock·unknownGET/예약보존·취소paid차단·증빙대사, 비용snapshot제거·출고hold | 순서/중복/부분·전액환불/롤백/대사/복원replay. 새RPC없는DB는503; DB/API릴리스동시검토 필요 |
| `20261106_legacy_communication_permissions.sql` | unread·sender권한, 알림관리자발신·본인read열권한 | 실제SQL 역할별 거부/정상작업 |
| `src/lib/paypal.ts`, Checkout.tsx, OrderReview.tsx, AdminDashboard.tsx, db.ts/useStore.ts | HTTP202와불완전응답은미완료, 주문/cart보존·동일탭복구/재확인·대사UI·환불/분쟁/hold표시·출고차단 | 실제브라우저390/1440·transport; 실제SDK/제공자왕복별도 |
| `20261107_commercial_rfq.sql`, quotation.ts, Quotations.tsx | RFQ요청·개정/CAS·만료·draft비공개·증빙조건·발행·수락/거절·고정은행주문전환/멱등/재고lock | 실제신규SQL브라우저E2E·최신전체DB·타인격리/옵션변경/부족재고rollback |
| `20261108_atomic_receiving.sql`, supply.ts, AdminSupply.tsx | 원자부분입고·idempotency·초과/paused/미매핑차단·입고UI | 실제PGlite경계/중복/부분/실패시재고보존; 실물·공급계약변경없음 |
| `20261109_member_country_identifiers.sql`, src/config/businessCountryCodes.ts, registration | 국가식별 ISO249+OTHER와PH저장, 기존신청/동의정책보존 | 저장허용은거래·통관허용아님 |
| `20261110_trade_documents.sql`, tradeDocuments.ts, TradeDocuments.tsx | 수락견적원본 proforma/commercial invoice/packinglist·HS/origin/중량/carton/증빙gate·불변발행·본인issued열람/print | SQL/브라우저/모바일/print. 실제서류제출·법률적격성확인아님 |
| `supabase/bootstrap/commerce-relations.sql`, `20261111_commerce_relations.sql` | 기존cart/reviews명시DDL·본인/승인RLS·수량/rating/content·중복·작성자서버stamp | 새설치+반복설치·권한·위조작성자·경계검증 |
| `src/i18n.ts`, src/lib/serverI18n.ts, entry-client/server, vite | client언어별로딩·SSR요청격리·로드실패영문복구 | 13locale·동시SSR·전후bytes/lab |
| Footer, CustomerSupport, NotFound, server/runtime | locale FAQ deep link·대상자동열기·SPA/HTTP404복귀·private거래route direct200/no-store | 실제브라우저·HTTP·캐시/언어검증 |
| MyAccount, reorder.ts | 현재카탈로그/옵션/포장/수량/가격·전체serverquote재확인후추가 | 변경/부족/계정/cart경합에는부분추가없음 |
| SupplyConfirmationNotice/공유13언어문구, ProductDetail/cart/checkout | 표시수량이실물/공급배정/출고확정아님을명시·상품문맥확인문의 | 실제UI문맥. 기존stock·사업정책변경없음 |
| KO/JA/ZH/zh-TW locale JSON | 새견적/서류/결제복구UI번역, 국가코드와국가명입력라벨분리 | 언어전환→한국어주소/주문·4언어서류표시. 확정계약/법률본문번역변경없음 |
| full-schema-install·commercial-workflow·checkout-recovery·commerce-relations 외 신규tests | 전체65migration설치→실제신청/승인/가격권한→RFQ/은행출고/서류 + 별도PayPal/환불→전체dump복원/권한replay | Auth/Storage/외부제공자는명시적모사. 실제운영복원이나Sandbox라고보고하지않음 |
| audit-live-products-readonly.mjs, audit-requirements.mjs | 운영상품전수읽기예산/증거, 원문1,427행·1,135블록누락0추적 | 읽기15요청6.83MB·데이터변경없음. 추적률은완료율아님 |

## 최종 검사와 산출물

최종수치의정본은 [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md), [최신 verify](evidence/continuation/verify.log), [최신 browser](evidence/continuation/browser.log), [public-runtime.log](evidence/public-runtime.log)이다. 최초실패·재현안됨·skip도보존했다. [가입timeout분석](evidence/registration-browser-analysis.md)은 재현되지않은1회실패를 UNKNOWN으로남겼다.

요청된13종한국어감사문서,전체IssueRegister,공식기관검토URL,실행evidence,미적용SQL제안,반복실행도구·회귀테스트를제공한다. 운영DB·상품원가·가격·재고·세율·무역계약·약관본문·고객정보는수정하지않았다. 추가배포/DB적용시위험·rollback은 [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md)에기록했다.

## 마지막 회귀 결과

최신 전체 verify: lint·모든API타입검사·client/SSR/catalog build·단위/SQL576개·SSR13개 PASS. enabled analytics SSR를 포함한 browser60개 PASS, skip0. 바이어 주문이력의 기록환불액/통화·payment review·분쟁표시도검증했다. 해당UI추가에서잘못묶은JSX구문오류가lint에잡혀fragment수정후전체재검증했다. [실패증거](evidence/continuation/verify-jsx-failure.log)는보존했다. 이보다앞선새fixture누락2건도보완했고마지막실행에는실패가없다. 실제외부서비스·운영적용미검증은그대로남는다.

## 2026-10-25 후속 구현

- `20261112_member_suspension.sql`, `memberAccess.ts`, `MemberAccessControl.tsx`, 회원type/mapper·AdminDashboard·MyAccount·Register·PendingApproval: 계정 정지/이전상태복원·CAS/멱등·감사·신규거래서버차단·지원/과거주문보존. 실제Auth폐기·고객메일은아님.
- `20261113_operations_health.sql`, `operationsHealth.ts`, `OperationsHealth.tsx`, App/AdminShell/SSR route·JA94개라벨: 저장상태의관리자집계·결측UNAVAILABLE/시간미확인·권한/개인·가격비노출. 자동복구/알림없음.
- `20261114_paypal_creation_recovery.sql`, `api/paypal.ts`, `paypal.ts`, `paypalAttempt.ts`, Checkout: ID수신전요청참조보존·본인조회·기존승인/정산재개·hash충돌·미결예약보존·binding후미결flag해제·새cart보존. 생성미결중다른결제방법으로중복확정하지않음.
- `PublicRouteComponents.ts`, `PublicRouteLoadBoundary.ts`, `PublicRouteRecovery.tsx`, entry-server/App: 여섯공개경로client분리/server즉시렌더·실패복구. SSR본문/언어/기존브라우저target유지.
- package/lock: Zod4.6.7, selector-parser7.1.6 exactoverride, Tailwind3유지·frozenCSS동일. 최신전체/productionadvisory0. parser는transitive major교체임을명시.
- 신규SQL/실제SQL연결browser회귀와기존suite포함. `brands.browser.mjs`는 heading표시직후배열조회race를실제RPC완료동기화로보완했고브랜드조건assert를유지했다. 오늘원문진행표·적용/복구문서·읽기전용운영상품재진단을추가했다.

오늘최신검증의정본은 [verify](evidence/2026-10-25/verify.log), [browser](evidence/2026-10-25/browser.log), [진행표](PROGRESS_2026-10-25.md)다. 기존증거는삭제하지않았다. 운영배포·운영DB/상품/고객/주문/결제수정·실결제/실환불·고객알림·법률/확정상업조건변경은수행하지않았다.

## 2026-10-26 남은 로컬 기능 후속

- 공급 관찰/복수offer/MOQ·개정/철회/기한/단위·초안 견적 연결과 서버 재검사(15).
- 원구매 단위의 부분출하·패키지 배송·반품 요청/물리입고/종료·CAS/멱등·직접 수정 차단(16). 최신 원자 웹훅은 전액환불 때 미출하 예약분만1회 반환하며 실출하 이력과 반품 품질/환불을 자동 혼동하지 않는다.
- 기간/코호트·실제RFQ→같은 회원 주문·첫/반복capture·통화×동결목적국별 금액/환불·오류진단을 읽기 전용 집계(17). 자료 없는 회계/CAC/적격리드·전체 방문 귀속은 측정불가.
- 상품 facts/지문·목적국별 수출/수입/운송 검토·견적 연결과 불변 주문 snapshot·출하 재확인(18). 내부 증빙과 미확인 값은 바이어에게 비노출.
- 7개 새 진입 경로/링크(선언37개 전체), 실제 SQL 연결1440/390px·핵심 KO/JA/ZH/zh-TW. 실제 사업 조건·원본 사실·운영 적용은 미완료.
- 전체72 migration 설치·합성 견적/입금/부분출하/서류·별도 PayPal/환불·dump복원과87개 browser 회귀를 통과했다. 611개Node/SQL·13개SSR도통과했다. 최종 수치는 [검증집계](evidence/2026-10-26/validation-summary.json)에서 실제 결과 확인.
