# UX·UI·다국어 감사

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


## 2026-10-25 최신 판정

관리자계정제어·운영확인·정지buyer안내와기존이력/지원접근,ID수신전결제복구·새cart보존,공개route chunk실패복귀를추가했다. KO/JA/ZH/zh-TW 새복구/정지문구와JA운영라벨을보완했다. [27개절별 진행표](PROGRESS_2026-10-25.md). 아래의10/19수치·발견상태는당시기록이며현재미완료판정은오늘진행표와등록부를기준으로한다.

검토일: 2026-10-19 (Asia/Tokyo). 전체 라우트·주요 컴포넌트·번역을 소스로 조사했다. 이 담당은 **주문 인쇄 fixture 3개 테스트·Cart dialog keyboard 4개 테스트와 390/1440px 화면·print media**를 실행했다. 통합 담당은 추가로 13개 public route×desktop/mobile 및 느린환경 2건, 총 **28개 로컬 SSR fixture 관찰**을 실행했다. 소스 존재·HTTP200·화면 렌더링을 실제 가입/거래 성공과 동일시하지 않는다.

### 통합 공개화면 실행 증거

`/`, `/products?search=Biore`, 검증용 상품상세 1개, `/brands`, `/buying-guide`, `/register`, `/login`, `/support`, `/terms`, `/privacy`, `/ko/buying-guide`, `/zh-TW/buying-guide`, `/fil/buying-guide`를 390/1440px로 각각 열었다. 로컬 SSR fixture·외부 요청 차단 조건에서 28건 모두 JS/hydration 오류·document 가로넘침이 없었다. 익명 검색결과→상품링크 click→상세 h1 전환도 desktop/mobile에서 PASS했다. **VERIFIED(runtime·navigation fixture 한정)**이며 real backend·이메일·결제·전체 catalogue 정확성 검증은 아니다. [최종 관찰 JSON](evidence/performance-after.json), [요약 로그](evidence/public-runtime.log). root 담당이 모바일 가입·구매안내 이미지를 직접 확인했으며 이 담당은 주문인쇄 desktop/mobile 이미지를 직접 확인했다.

운영 공개 URL 13개 read-only GET의 200 응답은 [별도 HTTP 기록](evidence/production-public-http.json)으로 남긴다. 일부 private/SPA route는 h1 없는 SSR shell이므로 HTTP200을 기능 성공으로 기록하지 않는다. 네트워크 profile은 국가 측정이 아니며 INP/현장 Core Web Vitals는 측정하지 않았다.

## 주요 판단

현재의 절제된 색상·서체·상품 그리드, 공개 탐색과 승인회원 구매 구분, 단계별 신청, 주문검색·문의 draft 보존을 유지할 가치가 있다. 전면 디자인 교체보다 **지금 주문해도 되는 상품인지, 최종적으로 얼마를 어떤 통화로 지급하는지, 다음 확인을 누가 하는지**가 구매 전환의 우선 문제다.

### 페이지·여정 목록

`src/App.tsx`의 앱 내부 경로 기준이다. locale prefix·SSR canonical 정책은 localeRouting/SEO 감사와 함께 확인해야 한다. 카테고리는 상품목록 필터/wholesale landing으로 존재하며 모든 기능이 독립 페이지인 것은 아니다.

| 영역·경로 | 현재 구현 | 상태·중요 관찰 |
|---|---|---|
| Home `/` | Home·카탈로그·브랜드·CTA | PARTIAL, 이 문서에서 전체 live 동작 미검증 |
| 목록·카테고리·검색 `/products` | ProductList 검색/브랜드/가격/분류/정렬·오류재시도 | PARTIAL. taxonomy·JAN 검색은 장점, 실제 상품 기준 task test 필요 |
| 도매 랜딩 `/wholesale`, `/wholesale/:category` | Wholesale·현지화 본문·문의 CTA | PARTIAL. 여러 locale의 authored content 계약 테스트 VERIFIED |
| 브랜드 `/brands`, `/brands/:brand` | Brands·BrandShop | PARTIAL. 브랜드 정체성/공급 관계·판매허가를 동일시하지 않아야 함 |
| 상품 `/products/:id/:slug?` | 이미지·이름·설명·세트·가격 gate·문의 | PARTIAL. unknown 공급/목적국 허용·납기·중량 부족 |
| 구 경로 `/product/:id` | canonical redirect | PARTIAL, actual HTTP/locale 리다이렉트는 별도 검증 |
| SMILY preview `/brands/smily-method/products/:jan` | SmilyProductDetail | PARTIAL. 상품 preview와 주문가능 상태 구분 필요, 실제 공급시기 추정 금지 |
| 구매안내 `/buying-guide` | 13 locale Q&A·가입/문의/탐색 연결 | authored locale 정적 테스트 VERIFIED, UI 전체 미검증 |
| 가입 `/register` | compact full-screen, account→business→verification→done | PARTIAL. 입력 draft 재개·국가 전화·보완요청 있음; 이메일 링크 전체 미검증 |
| 로그인 `/login` | password·returnTo·reset 안내 | PARTIAL |
| 이메일확인 | Supabase 링크와 register의 waiting/resend flow | 독립 페이지 MISSING, 흐름 일부 존재 |
| 사업자검토 `/pending` | 제출/검토/완료·보완사유·탐색·연락 | PARTIAL. 비승인 상태에서 다음 행동 설명 존재 |
| 비밀번호 `/reset-password` | recovery 세션 기반 변경 | PARTIAL. 만료·권한·실메일 E2E 별도 |
| dashboard·이력·설정 `/account` | overview/orders/account·검색/상태/저장오류 | PARTIAL, account-orders helper VERIFIED |
| 찜 `/wishlist` | 승인/인증 계정 저장·조회 | PARTIAL, 반복구매의 입력 후보 |
| 장바구니 | Header의 CartDrawer | 독립 `/cart` MISSING, drawer 기능 존재. 로딩·오류/재시도 있음 |
| 견적 | support topic·admin draft | 독립 `/quotation` MISSING, 정식 견적 발송·수락 NOT_IMPLEMENTED |
| 결제 `/checkout` | review/shipping/confirmed·서버 quote·송금/PayPal | PARTIAL. 운임0와 DAP 안내 충돌은 TRADE-002 |
| 주문문서 `/order/:id/print` | 저장 주문 재조회·인쇄 | **VERIFIED (fixture 한정)**. 이번에 허위 회사/계약문구 제거·기록세액/기한 사용·모바일/print 검증 |
| 고객지원·FAQ `/support` | 활성 BuyerSupportPage·guest/member 문의·첨부·FAQ | PARTIAL. 기존 LegacyCustomerSupport의 가짜 서울주소·2025 공지는 현재 활성 화면 근거로 쓰지 않음 |
| 배송·반품 정책 | Footer 배송→`/support#faq-orders`, 반품→`/support#faq-returns`, FAQ→`#faq`로 언어 유지·자동 펼침 | 특정 FAQ 도달은 COMPLETED_LOCAL. 독립 정책·FAQ 조건의 사업 승인 근거는 여전히 미확정 |
| 약관 `/terms`·개인정보 `/privacy` | Legal·한국어 초안, fil 준비 안내 | PARTIAL. 법적 확정본·지원언어 공개본 미완 |
| 회사소개 | Footer About이 `/` 연결 | 독립 `/about` MISSING. 존재하지 않는 회사실적·인증 생성 금지 |
| 관리자 `/admin` | AdminDashboard·업무 queue·회원·주문·문의·분석 | PARTIAL. 실제 operator workflow rehearsal 필요 |
| 공급 `/admin/supply` | supplier/상품원가/발주/입고/정산 | PARTIAL, 가상 공급연동이나 계약 검증 아님 |
| 존재하지 않는 경로 | SPA catch-all NotFound와 서버 HTTP404가 13언어 복구 문구·검색/홈 링크 제공 | COMPLETED_LOCAL. locale·noindex·390/1440px·HTTP404 검증은 아래 증거 범위 |

## 구매결정·전환 개선

1. 상품상세에서 **판매 포장·총개수·MOQ·공급확인시각·목적국 검토상태**를 독립적으로 확인하게 해야 한다. 현재 세트별 가격과 개당 참고가격은 유지하고 `case pack = MOQ`라고 추론하지 않는다. 원산지·성분·기한·인증·운송중량은 확인자료 없으면 UNKNOWN이다.
2. 공개가격 정책을 바꾸기 전 공개카탈로그→상품별 문의→이메일확인→사업신청 흐름의 이탈을 측정한다. 승인 필요 이유, 증빙 보관·비필수 정보 가림 안내, 심사 상태·담당 회신 경로를 단계에 맞춰 제공한다.
3. checkout의 display currency, 거래기준 JPY, 실제 청구통화·금액·송금기한·운송비확정 여부를 동시에 오해 없이 보여야 한다. `shippingFee=0`은 무료배송 증거가 아니며 최종 landed cost로 설명할 수 없다.
4. RFQ는 메시지 발송성공과 확정견적 수락을 구분해야 한다. 회신 예정·견적 유효기간·제품/수량/배송비/무역조건·변경 내역을 바이어가 확인한 후 주문에 연결해야 한다.
5. 회원이력의 검색·PO번호·tracking을 보존하고 재주문 pilot에서 이전 스냅샷을 새 quote의 입력으로 사용한다. 단종·포장변경·현재 MOQ·국가제한을 다시 검증한다.

## 다국어·신뢰 문구

`i18n.ts`는 en/ja/zh/zh-TW/ko/es/fr/de/vi/th/id/fil/ru 13언어를 지원한다. UI key가 있다는 사실은 전문 번역 검수·성분 정확성·국가 적합성을 보장하지 않는다. buyingGuide의 locale 본문은 이번 wholesale-content 테스트에서 영어 fallback·taxonomy link·visible Q&A와 구조화자료 일치를 검사했다. 상품별 번역 출처/상태·SEO 공개승인은 데이터 감사와 함께 확인해야 한다.

`Legal.tsx`는 한국어 검토 초안을 다른 언어에서도 노출하고 Filipino는 준비 안내만 표시한다. 현지 바이어가 동의할 확정본과 실제 동의 version·시행일·문의창구를 운영자/법률 검토 후 정해야 한다. 이번 작업은 약관·개인정보 내용을 변경하지 않았다.

활성 support FAQ(`src/locales/en/translation.json`)의 “50개 이상 국가”, EMS/DHL/FedEx, 최소 12개월 잔여유통기한, 7일 반품 문구는 **사이트에 쓰인 주장**이다. 실제 서비스 범위·물류계약·상품별 보장을 입증한 것이 아니다. 공식 사업자료 대조 후 승인된 문구로 맞추는 검토가 필요하다. FAQ와 초안 약관, 주문 문서가 서로 다른 조건을 안내하지 않아야 한다.

## 접근성·모바일·오류복구

| 항목 | 확인 내용 | 검증 한계·제안 |
|---|---|---|
| 가입 | label/autoComplete·progress·국가별 설명·password visibility·draft 있음 | 단계가 disabled된 이유, keyboard 오류 안내·screen reader 순서를 실제 검사해야 함 |
| 검색/목록 | 일부 aria-label, loading skeleton, error role/retry, 모바일 filter | 실제 contrast·zoom·키보드·느린망 검사 미실행 |
| overlay | Header mobile brand에는 dialog·focus 순환 코드. 이번 CartDrawer는 기존 Radix Dialog로 dialog title/aria-modal/닫기명·focus 관리 보강 | Cart empty/items×390/1440 keyboard 4/4 PASS. 다른 overlay·screen reader 전체를 인증한 것은 아님 |
| 수량 controls | plus/minus·set units·stock 상한 코드 | 의미 있는 accessible name·스크린리더 수량변화 안내와 음수/큰수·server error 확인 필요 |
| 지원 | 질문·이메일 label·aria-live·draft 유지·retry·첨부제한 | 작은 화면 keyboard+첨부+긴 텍스트·reduced motion 미검증 |
| 인쇄 | A4 문서를 내부 scroll container로 감싸 390px 문서외 가로 넘침 방지 | 390/1440px fixture와 print media VERIFIED. 모바일에서 가로스크롤이 필요한 의도적 문서보기이며 전체 checkout 검증 아님 |
| 실패 상태 | 주문인쇄 error→retry, null→not found·quote retry helper | 해당 범위 PASS. 실제 token 만료·결제창복귀·연결단절 후 중복처리 전체는 BLOCKED |
| 모르는 경로 | 명시적 13언어 404 recovery·검색/홈 링크, 서버 HTTP404 | locale/390·1440px fixture 회귀, 실제 외부 운영 배포는 미실행 |

WCAG 준수·LCP/INP/CLS·실제 대만/한국/필리핀/싱가포르 모바일 네트워크 성능을 측정한 것으로 보고하지 않는다. 자동 접근성 도구와 수동 키보드·screen reader 검사가 필요하다.

## UX 이슈 목록

| ID | 심각도·분류 / 대상 | 근거·원인·사업영향 | 개선·난이도·의존성 | 검증·상태 |
|---|---|---|---|---|
| UX-001 | P2 Navigation / footer→support | 기존 동일 URL 링크로 FAQ 도달 불명확 | FAQ/배송/반품 앵커 분리·선택 category 자동 펼침·언어 URL 유지; 안내조건 자체는 변경하지 않음 | 390/1440px KO 3개 링크 도달·category open·overflow 없음 / COMPLETED_LOCAL |
| UX-002 | P1 Trust / legal·signup | 한국어 draft를 동의 경로에서 제공, 주소·시행·보관·번역 미완 | BIZ-003와 동일 정책 의존성, 승인본·현지화; 중간 | 언어별 확정문서·동의버전 대조 / DECISION_REQUIRED |
| UX-003 | P2 Accessibility / CartDrawer | 기존 div overlay·무명닫기·focus 관리 부재 | 설치된 Radix Dialog primitive로 wrapper/overlay/title 교체, close accessible name·opener복귀. 가격/quote/권한/레이아웃 로직 보존; 낮음 | empty/items×390/1440: Enter/Tab/ShiftTab/Escape/닫기·focus복귀·scroll lock·quote payload 4/4 PASS / COMPLETED_LOCAL. screen reader 수동검토는 별도 |
| UX-004 | P2 Document mobile / order print | 고정 A4 width가 viewport를 넘음 | 내부 scroll·print layout 분리, 낮음 | 새 browser 390/1440·print header/footer PASS / COMPLETED_LOCAL |
| UX-005 | P2 Recovery / unknown public route | 기존 App inner Routes fallback 누락 | 13언어 SPA/서버 복구문구·locale 링크·noindex; HTTP status404 유지 | invalid URL 390/1440px SPA·HTTP404·locale 검사 / COMPLETED_LOCAL |
| UX-006 | P1 Commercial clarity / checkout | freight0와 total-freight 포함 DAP 문구가 양립하지 않음 | TRADE-002와 함께 확정 전/후 금액 구분, 중간·운임정책 | 운임확인 전 결제/확정 설명 task test / DECISION_REQUIRED |

## 직접 개선 및 증거

`OrderPrint.tsx`는 기록된 tax/shipping/charge 금액과 기한을 사용하고 허위 법인정보·고정 10%/30일/7일 조건·법적 효력 단정을 제거했다. 연락처는 기존 Footer의 회사명·연락처를 재사용했다. 일반 약관·반품정책·DB 금액은 바꾸지 않았다. 현재 bill-to가 현재 회원정보를 참조하는 점과 많은 품목의 페이지 나눔은 후속 대상이다.

`node --test tests/order-print.browser.mjs` **3/3 PASS**. [실행 로그](evidence/order-print-browser.txt), [Desktop](evidence/order-print-desktop.png), [Mobile](evidence/order-print-mobile.png). 테스트는 가상 origin을 사용하고 모든 외부 요청을 intercept/abort한다. 인쇄화면의 UI 데이터 격리는 실제 서버 IDOR 검증을 대신하지 않는다.

`CartDrawer.tsx`에 이미 설치된 `@radix-ui/react-dialog`를 적용하여 overlay·이름 있는 modal dialog·title·초기 focus·Tab containment·Escape·opener 복귀·배경 scroll lock을 제공한다. `tests/cart-dialog.browser.mjs` **4/4 PASS**, [로그](evidence/cart-dialog-browser.txt). 승인계정과 cart는 UI fixture이며 실제 backend 권한시험이 아니다. 390/1440px 빈/상품 cart에서 keyboard와 quote ID/수량 payload·server total을 함께 검사해 거래로직 보존을 확인했다. 새 dependency·가격정책·상품 데이터 변경은 없다.

상품상세·checkout·전체 회원 flow의 모바일 E2E·실제 메일·sandbox 결제 결과는 이 문서의 PASS 범위에 포함하지 않았다. [A–O coverage](B2B_WORKFLOW_AUDIT.md)를 기준으로 남은 검증을 추적한다.


## 추가 구현: 재주문·국가 식별자·공급 확인 (2026-10-19)

`MyAccount`의 **다시 주문**은 이전 주문의 상품 ID·option ID·수량을 요청 입력으로만 쓴다. 현재 승인회원 catalog에서 active·공개저장본 아님·현행 가격·동일 option/포장단위·전산 가용수량(기존 cart 합산)을 확인하고, 전체 cart를 `quote_order`로 다시 검증한 후 checkout 검토로 이동한다. 변경/단종/누락/부족 항목이 하나라도 있으면 부분 추가하지 않는다. 조회 도중 계정·cart가 바뀐 경우도 중단한다. 이전 주문의 가격·포장 snapshot으로 새 주문을 확정하지 않는다. 실물 재고·공급자 이행·국가별 수입 적합성의 검증을 구현했다고 주장하지 않으며 실결제·새 주문 생성은 이 재주문 동작에 포함되지 않는다.

신청의 사업국가 선택은 **ISO 249개 식별자+OTHER**로 확장해 PH 등 국가를 OTHER와 구분하여 기록한다. `20261109_member_country_identifiers.sql`은 기존 `save_member_application`의 허용 식별자만 확장하고 증빙·승인·동의·메일·기존 사업자번호 검증을 보존한다. PGlite에서 250개 식별자 저장과 허용되지 않는 ZZ 거부, 기존 신청 lifecycle을 검증했다. 이는 그 국가의 사업자번호 진위 인증·통관허가·배송가능 국가 선언이 아니다. 운영 migration 미적용이며 실제 DB 적용 후 별도 검증이 필요하다.

상품상세·cart·checkout의 공급확인 안내는 **표시 수량만으로 실물 재고·공급 배정·출고일이 확정되지 않음**을 13언어로 표시한다. 숫자·재고 예약·가격 규칙은 바꾸지 않았고 기존 문의에 상품/수량/variant/JAN 문맥을 전달한다. 버튼이 메시지를 자동 전송하지 않는지 fixture로 검사했다. 실제 공급확정 원장과 운영 확인 절차의 공백은 별도 B2B/TRADE 이슈로 남는다. 모바일 404와 새 공급안내가 포함된 390px cart 이미지를 직접 확인했다.

로컬 증거: [언어·FAQ·404·공급확인 브라우저 로그](evidence/locale-loading-browser.log), [요청 언어별 chunk 관찰](evidence/locale-loading-browser.json), [계정·재주문 7개 브라우저 테스트](evidence/account-reorder-browser.txt), [SSR·cart·가입 회귀](evidence/ux-locale-regression.log), [모바일 404](evidence/not-found-390.png), [Desktop 404](evidence/not-found-1440.png). 모두 외부 요청 차단 또는 mock 조건이며 운영 권한·실물 재고·메일 도달·sandbox 결제 E2E를 대신하지 않는다.

## 후속 RFQ·서류·결제 UI 통합

새 견적/무역서류/결제복구 인터페이스는 KO·JA·ZH·zh-TW 문구를 추가했고 확정 계약/법률본문은 바꾸지 않았다. 390/1440px에서 실제 신규SQL을 연결해 RFQ요청→관리자검토→발행→수락→한국어전환→주소/은행대기주문→서류발행·열람을 끝까지 실행했다. 서류 조작 UI는 담당자만 보이며 바이어는 issued 본인 문서만 열람한다. [상업여정](evidence/continuation/commercial-browser.log), [최신전체browser](evidence/continuation/browser.log). 일반 소비자/거래 정책·실제메일/SDK/provider·법적문서검증은 여전히 제외된다.
