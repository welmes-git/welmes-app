# WELMES 법인·계약·개인정보 사실 확인 — 2026-12-12

확인 범위는 기존 로컬 문서, 실제 Production/Staging 관리 API, 연결된 Gmail/Google Drive, 공급자 공식 문서다. 법률·세무 의견이나 공동대표의 독립 승인을 대신하지 않는다. 사실 확인일은 일본시간 2026-12-12이며 증거에는 UTC를 기록했다. 공개 DPA와 개별 계약의 체결·적용 증거를 구분한다. 신규 계약·유료 업그레이드·고객 데이터 삭제·실제 금융 거래는 하지 않았다.

## 법인 및 사업자 정보

| 항목 | 직접 확인한 결과와 근거 |
|---|---|
| 등기 상호 | **Ｗｅｌｍｅｓ株式会社**. 문서용 정규화 표기는 Welmes株式会社. WELMES는 서비스 표기 |
| 법인번호 | **4010401202702** — 국세청 법인번호 공표 사이트의 최신 정보, 최종 갱신 2026-10-20 |
| 본점 | **東京都港区西新橋３丁目４－４オープンレジデンシア虎ノ門５０２**. Vercel 청구서에도 같은 본점·법인번호와 우편번호 105-0003이 기재됨 |
| 회사법인등번호 | **0104-01-202702** — 로컬 履歴事項全部証明書의 12자리 번호. 13자리 국세청 법인번호와 혼동하지 않음 |
| 설립·증명서 | 설립 2026-10-02, 증명서 발행 2026-10-19, 자본금 ¥500,000. 등기 사본 2쪽을 이미지로 직접 대조. 대표이사는 金居大太郎·金旻奎. 임원 개인 주거지는 증거/공개 문서에 복사하지 않음 |
| 적격청구서 등록 | 공식 인보이스 사이트에 해당 법인번호로 조회했으나 “検索対象の登録番号は存在しません” 반환. `T4010401202702` 등록 완료·면세/과세 여부를 주장하지 않음 |
| 별도 사업 등록·허가 | 일본 법인 존재는 확인. 한국 사업자등록, 특정 업종 허가·면허, 현재 납세상태·신고 이행은 이 등기로 증명되지 않음. 미확인 번호를 새로 만들지 않음 |

공식 [국세청 법인정보](https://www.houjin-bangou.nta.go.jp/henkorireki-johoto.html?selHouzinNo=4010401202702), [적격청구서 조회](https://www.invoice-kohyo.nta.go.jp/regno-search/detail?selRegNo=4010401202702). 원본·조회 결과·등기 사본 hash는 [법인 확인 증거](../output/final-blockers-20261212/corporate-facts.json)에 있다. 운영자에게 주소·법인번호를 다시 요구하지 않는다.

## 실제 서비스와 계약 증거

| 업체/용도 | WELMES에서 직접 확인한 이용·계약 증거 | 공개 계약·DPA와 남은 확인 |
|---|---|---|
| Supabase — Auth/DB/Storage/Edge/Realtime/Cron | WELMES 조직의 Production `thookpcnwjbtjoiyzesh`, Staging `zkzxrpfmoskwhitkaudu` ACTIVE_HEALTHY. 계정 환영 메일 2026-06-16, 실제 DB/권한/함수/SMTP 읽기. 조직 API로 **Free plan** 확인 | [ToS](https://supabase.com/terms)는 통상 직접 구입 시 Supabase Pte. Ltd.(싱가포르), AWS Marketplace 등은 Supabase Inc.(미국)로 구분. [DPA](https://supabase.com/legal/dpa)는 계약 일부로 편입. 후속 관리자·실제 $0청구서는 직접 청구/Supabase Pte. Ltd./청구WELMES를 확인. 조직 Legal Documents는 DPA자동편입·별도서명불필요를 명시. **현재 Customer의법인동일성/필요승계·적용버전은 미확정**. 계정 개설은 법인 설립 전 |
| Vercel — 웹/API/SSR/CDN·빌드/로그 | 실제 청구서 SJWZ8FEE-0003, 2026-12-05 발행, 12/5–1/4 Pro $20+세금 $2. 공급자 Vercel Inc., Customer 팀 `welmes0001-8815's projects`, 법인번호·주소 일치. 실제 배포/함수 로그 확보 | [DPA](https://vercel.com/legal/dpa)는 Pro/Enterprise에 적용되고 계약 편입 방식. 계정 Pro 및 법인 청구 연결은 뒷받침됨. **별도 서명 DPA·주문서·수락 버전·서명자 증거는 없음**. 최신 공개본을 WELMES 개별 서명본이라고 표시하지 않음 |
| Resend — 인증/회원/문의/경보 메일 | Production Auth SMTP `smtp.resend.com:465`, sender `noreply@welmes.business`; 실제 배포된 3종 회원/지원 메일 함수. 경보 실수신, 도메인/발송 증거 재사용. 환영 메일 2026-06-18, 7/15 PlanetScale 추가 통지 직접 확인 | 공개 [DPA](https://resend.com/legal/dpa)의 법인은 **Plus Five Five, Inc.**, ToS 수락 또는 서명으로 효력 발생. 후속 로그인 Documents에서 공급자 서명DPA/가입시효력 안내를 확보. 실제청구명welmes0001/주소TaxID없음/Free를 확인. **법인Customer동일성/승계·적용버전은 미확정**. 발송 브랜드를 법인명 Resend Inc.로 임의 기재하지 않음 |
| Google — Gmail/업무 메일·Search Console | 기존 Gmail 실제 메시지와 메일함을 읽음. Search Console의 읽기 전용 연결 코드·이전 증거. 문의 창구는 `welmes0001@gmail.com` | [개인정보 정책](https://policies.google.com/privacy) 및 [API User Data Policy](https://developers.google.com/terms/api-services-user-data-policy). Gmail/Workspace의 실제 계정 계약·DPA·데이터 지역을 동일하다고 가정하지 않음 |
| Google OAuth — Staging 전용 | 관리 API상 **Production disabled**, Staging enabled. 기존 업무 프로젝트 `welmes-staging-oauth`, Testing·승인 테스트 사용자·Callback 증거 재사용 | 일반 OAuth 정책 수락은 Affiliate 개인정보·국외 이전 승인과 별개. 실제 Production OAuth 이용 업체로 표시하지 않음. Google 계정 정책/설정의 실제 승인 범위 유지 |
| PayPal — 기존 구매 결제/환불 | 기존 live 코드·설정과 완료된 Sandbox 제공자 증거 재사용. 신규 live 결제·환불은 없음 | [일본 개인정보 공지](https://www.paypal.com/jp/legalhub/paypal/privacy-full)는 공개 자료. 실제 merchant 계약 법인/국가·개별 보관 범위는 계약 관리 화면 미접근으로 미확정. 독립 결제사업자 처리와 위탁을 동일하게 보지 않음 |
| GitHub — 소스/Actions·외부 watchdog | 기존 저장소·정기 실행·경보 증거 재사용. 경보에는 고객·지급 상세를 넣지 않음 | [공개 하위처리자](https://docs.github.com/en/site-policy/privacy-policies/github-subprocessors) 보존. Enterprise DPA 목록이 현 계정에 모두 적용된다고 가정하지 않음. 계정 메타데이터/로그 처리 포함 |
| cron-job.org — 외부 가용성 감시 | 기존 무료 계정·작업·실행 증거 재사용. 공개 URL/boolean health만 조회, 응답 저장 OFF, 앱 비밀·고객/금융 상세 미전송 | [개인정보 공지](https://cron-job.org/en/privacy/) 및 기존 계정 증거. 계정 담당자/실행로그 보관·개별 계약상 범위는 미확정. 신규 가입·유료 계약 없음 |
| Apple/iCloud Drive — 암호화 DB·Storage 백업 | 기존 로컬/클라우드 경로·SHA·실제 업로드 완료 증거 재사용. 12/11 DB와 Storage delta, 12/9 Storage base 필요 | 후속 macOS iCloud 메타데이터에서 업로드완료/공유OFF확인. Apple 실제계정명의·물리적저장/지원국·보존만료는 미확정. [보안 문서](https://support.apple.com/en-us/102651)의 일반 E2EE/Advanced Data Protection을 현 계정 활성화로 간주하지 않음 |

최초 연결 Gmail의 계약/DPA 검색은 일치 0건, Drive의 WELMES/Welmes株式会社/DPA/契約 검색도 일치 0건이었다. 이는 **검색한 연결 계정 범위에서 못 찾았다는 의미**이며 계약 부존재의 증거가 아니다. Chrome 확장 연결은 `The browser access host is unavailable`, native 연결은 `Sky Computer Use native pipe startup failed` 및 App discovery timeout으로 실패했다. 로그인 프로필·계정·보안 설정을 변경하지 않았다. 해당 UI 계약 자료는 서비스 관리자 권한의 부족으로 단정하지 않고, 현재 브라우저 연결 장애로 접근하지 못했다고 기록한다.

## 기타 외부 요청과 전달 범위

서비스 코드·HTML·운영 함수의 외부 URL을 함께 조사했다. 다음을 주요 클라우드 3개만으로 누락시키지 않는다.

- **Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`)·jsDelivr (`cdn.jsdelivr.net`)**: 현재 HTML이 폰트를 직접 요청한다. 방문자 IP/요청 헤더 등은 외부 CDN에 도달할 수 있다. 이들은 위 Google OAuth OFF와 별개의 Production 요청이다. 공개 폰트만 보낸다는 이유로 접속 메타데이터 처리를 제외하지 않는다.
- **`placehold.co`**: 일부 카트/주문 화면의 대체 이미지 URL. 그 이미지가 로드되는 경우 방문자 요청 메타데이터가 도달할 수 있다. 고객 폼/은행 정보를 넣는 코드는 확인하지 않았다.
- **Frankfurter (`api.frankfurter.app`)**: 환율 조회. 서버 조회는 서버 요청정보·JPY 통화 기준, 브라우저 fallback은 사용자 접속 메타데이터도 수신 가능. 주문/회원 식별자를 환율 payload에 넣지 않는다.
- **WhatsApp/Meta (`wa.me`)·17TRACK (`www.17track.net`)**: 사용자가 외부 문의/배송 추적 링크를 선택할 때 처리. 17TRACK 링크에는 추적번호가 들어간다. 자동으로 모든 회원 데이터를 보내는 처리와 구분한다. 실제 운송·통관 업체와 은행은 개별 거래에서 별도 확인해야 하며 자유 입력 carrier를 계약된 업체로 추정하지 않는다.
- **`www.paypalobjects.com` 및 PayPal SDK**: 결제 관련 외부 자원. 기존 PayPal 처리 범위에 포함해 검토한다.
- **esm.sh·npm 및 개발 AI 제공자**: 빌드/Edge 모듈·상품 문구 처리 도구의 코드 참조를 확인했다. 이를 고객 개인정보의 실제 AI 제공 증거로 사용하지 않는다. WELMES 애플리케이션에 고객 데이터를 일반 AI 학습으로 전송하는 기능을 추가하지 않았다. 이 조사에 사용한 Codex/Gmail/Drive 도구는 업무 접근이며 자동 프로덕션 수탁 흐름과 구분한다.

코드의 요청 경로와 현재 관리 API에서 확인 가능한 서비스 목록이다. 별도 직원·배송·세무 계약까지 전사적으로 완전하다는 인증은 아니다. 미확인 외부 계약자를 이름/국가로 추정하지 않는다.

## 데이터 지역·외부 지원 접근

| 구분 | 확인한 국가/지역 및 한계 |
|---|---|
| DB/Auth·Storage | Production/Staging 프로젝트 region **Tokyo `ap-northeast-1`**. 이 설정이 계정/로그·지원·모든 하위처리자의 일본 한정을 의미하지 않음 |
| 웹 서버 | 상품 SSR `hnd1` 도쿄, 다른 기존 API 일부 `iad1` 미국. 공개 CDN은 국제적으로 배포. SSR만 일본이라는 사실을 전체 서비스 일본 처리로 확대하지 않음 |
| Resend 발송/저장 | 실제 WELMES 경보 수신 헤더 `smtp-out.ap-northeast-1.amazonses.com`으로 도쿄 발송 확인. [공식 region 문서](https://resend.com/docs/dashboard/domains/regions)는 **계정 데이터·메일 메타데이터·로그·API 기록은 발송 region과 무관하게 미국 저장**이라고 명시. 도쿄 SMTP/발송을 일본 내 완결로 고지하지 않음 |
| Supabase 지원·하위처리자 | 2026-10-12 공식 PDF에는 미국 Supabase Inc. support, 싱가포르 Supabase Pte. Ltd. marketplace support, 헝가리 ConfigCat 및 다수 미국 업체. [전체 추출본](../output/final-blockers-20261212/official/supabase-subprocessor-list.txt). 실제 marketplace/지원 요청·데이터 전달 사실까지 확인한 것은 아님 |
| Vercel 지원·하위처리자 | 공개 Trust Center 목록(2026-08-21)은 미국 다수, 스페인 Tinybird, 영국 Plain support. [공개 목록 추출](../output/final-blockers-20261212/official/vercel-subprocessor-list.json). AI 제품용 항목을 WELMES 고객 데이터 사용으로 확정하지 않음 |
| Resend 하위처리자 | 2026-11-05 [전체 공개 목록](../output/final-blockers-20261212/official/resend-subprocessors.txt)은 미국으로 표기. AWS/PlanetScale/Supabase/Vercel/지원·모니터링 업체 등. 7/15 PlanetScale 변경 통지는 실제 계정 메일로 확인 |
| WELMES 외부 지원 인력 | 업체 공개 support 경로 외에 **별도 WELMES 개발/회계/CS 외주자의 실명·근무/원격접속국·NDA·권한 승인 기록은 찾지 못함**. 관리자 계정 2개가 있다는 사실만으로 실사용 위치/외주 접근국을 결정하지 않음 |
| Apple·Google·PayPal | 계정별 실제 저장/지원 접근국은 미확정. 공개 국제 처리 공지만으로 현재 모든 처리국·DC를 지정하지 않음 |

공급자 DPA의 SCC·EU/UK 조항을 읽은 것만으로 일본 APPI 제28조 요건이 충족되지 않는다. 실제 수령자·국가·접근 가능성·위탁 감독 및 동의/기준적합체제 등 적용 경로를 개인정보 검토자가 판정해야 한다.

## 보관·삭제·백업·재무 증빙

- **실행 확인된 삭제**: Production `purge_traffic_analytics()`가 원시 방문 90일, Search Console import 180일, ingest 제한 2일을 삭제한다. 매일 17:15 UTC cron 활성화이며 최근 3회 `succeeded`를 읽었다. [실제 설정·실행](../output/final-blockers-20261212/production-retention-and-finance.json).
- **추천/가입**: cookie 24시간과 touch/intent의 `expires_at`는 귀속 유효기간이다. 서버 기록 삭제 완료 시간이 아니다. Lifetime touch/intent/claim·확정 관계의 불변 trigger/FK 제한을 확인했다. 미사용 기록의 정기 파기·익명화는 구현/운영 완료로 표시하지 않는다. 현재 Production touch·intent·영구 관계는 0건이다. 고객·금융 원장을 삭제하거나 제약을 우회하지 않았다.
- **회계·거래·증빙**: 계약 이행·회계/세무·분쟁별 보존 근거와 구체 기간은 미확정. NTA 일반 taxanswer5930은 HTTP 200이지만 실제 본문은 12/9부터의 서비스 중지 공지였으므로 7년/10년 근거로 인용하지 않는다. 일반 7년/10년 숫자를 법인별 확정 정책으로 넣지 않았다.
- **DB/Storage backup**: 현재 관리 API는 두 프로젝트 모두 `walg_enabled=true`, `pitr_enabled=false`, region 도쿄, backup 목록 빈 배열을 반환. 이 값으로 사용 가능한 daily snapshot·PITR·보존 일수를 주장하지 않는다. DB 백업에 Storage 객체 bytes가 자동 포함된다고 고지하지 않는다.
- **별도 실증 백업**: 기존 12/11 DB·Storage delta와 12/9 Storage base를 로컬 `/Users/kimmingyu/.codex/backups/` 및 `iCloud Drive/Welmes/Backups/2026-12-11/lifetime-predeployment`에 보관. AES-256-GCM·인증 복호화·대상 SHA·실제 iCloud upload가 이미 검증됐다. 복구 키는 macOS Keychain이며 값/고객 원문을 이번 산출물에 복사하지 않았다. [기존 off-device 증거](../output/lifetime-rc-20261210/commercial-offdevice-backup-copy.json). 후속 macOS 메타데이터에서 해당파일과상위폴더공유OFF를 확인. iCloud실제국가·정기만료는 미확정.
- **공급자 암호화 공지**: Supabase는 저장 AES-256/TLS, DPA상 백업 AES-256을 명시한다. Vercel 공개 DPA는 AES-256/AWS KMS를 명시한다. 이 공급자 설명과 별도 WELMES 백업 암호화 실증을 구분한다.
- **공급자 삭제 공지**: Supabase 최신 공개 DPA는 project/account deletion 이후 관련 데이터/백업 30일, 일부 system log 최대 365일 및 법률 예외를 명시. Resend 공개 DPA는 계정 종료 후 고객 데이터 90일, Vercel은 종료 후 commercially reasonable timeframe을 명시. **이벤트가 발생하지 않았고 개별 적용 버전도 확정되지 않았으므로 WELMES가 자동 삭제를 완료했다는 증거가 아니다**. Supabase 조직 entitlement의 활성 로그 조회 보관은 **1일**, scheduled backup/backup retention entitlement는 비활성/0일로 직접 확인했다. 이는 공급자 내부 system log의 삭제기한과는 다르다. Vercel/Resend 활성 로그의 실제 보관 설정은 미확정.
- **개인정보 파일 저장소**: Production `business-certificates` private/5MiB, `buyer-support` private/10MiB, `product-images` public 확인. 세무·계좌 증빙은 공개 image bucket에 저장한다고 정하지 않는다.
- **지급·세무 원본 저장소**: 프로그램은 `tax_reference`, `payout_profile_reference`, `evidence_reference`를 저장한다. Production clearance 0, payout batch 0으로 원본 저장소를 가리키는 실제 비공개 참조도 없다. 로컬 회사 PDF·은행 관련 파일의 존재는 확인했지만 이를 승인된 전사 세무/계좌 저장소로 지정하지 않았다. 후속 등록메일로 MoneyForward Cloud Accounting/Welmes株式会社(7038-4598)를 확인했으나 새법적동의화면으로 실제증빙·권한·보존은 미확인. 전용제휴원본연결·실명접근자·파기주기는 실제운영정책으로 확정해야 한다.

## 최종 보안·Production 후속 확인 (2026-12-12)

사용자 지시에 따라 Chrome DevTools로 기존 로그인 프로필을 재사용했다. 앞의 브라우저 연결 실패 기록은 최초 조사 당시의 한계이며, 아래 관리자 확인으로 보완한다. [관리자 사실 증거](../output/security-production-20261212/contract-admin-facts.json).

- **Supabase 실제 계약·청구**: WELMES Free 조직, 직접 청구(`billing_partner=null`, `billing_via_partner=false`), 청구메일 `welmes0001@gmail.com`, 결제수단 없음. 실제 $0 청구서 GXLXDP-00004(2026-09-16)의 공급자는 **Supabase Pte. Ltd.**이며 청구 대상은 **WELMES / welmes0001@gmail.com**이다. 법인번호·본점 주소는 이 청구서에 없다. 이름만으로 10/2 설립 법인에 계약이 승계됐다고 확정하지 않는다. 조직 Legal Documents는 **DPA가 모든 조직의 ToS에 자동 편입되며 별도 서명은 필요 없고 과거 서명본은 유효**하다고 명시한다. 따라서 “별도 서명 DPA가 없어서 무조건 미체결”은 남은 차단 항목이 아니다. 실제 Customer의 법인 동일성·승계와 적용 버전/수락 이력은 별개다.
- **명의 변경 절차**: Supabase 공식 billing FAQ는 조직 Billing에서 회사 청구정보를 수정하면 **향후 청구서에만 반영**되고 과거 청구서는 재발행되지 않는다고 안내한다. 현재 Free 화면에서는 Billing Address 항목 아래 입력 컨트롤이 표시되지 않았다. 공개 ToS **14(g)**는 계약상 권리·의무 양도에 Supabase 사전 서면 동의를 요구한다. 단순 조직 표시명/청구명 수정으로 법적 승계를 완료한 것으로 처리하지 않았다. 법인 등기명·주소·번호와 기존 계정/청구번호를 근거로 기존 계정의 법인 Customer 확인·필요시 승계를 공급자에 요청해야 한다.
- **Resend 실제 계약·청구**: Transactional/Marketing/Team Free, 월3,000/일100메일. 청구메일 `welmes0001@gmail.com`, 저장된 이름 `welmes0001`, 주소·Tax ID 없음, 결제수단·청구서 없음. 주소 위젯의 미국 기본 선택은 저장된 고객 국가가 아니다. Team은 위 이메일 Admin 1명(2026-06-18 가입)이다. Billing의 이름·주소/Tax ID와 Team 표시명은 수정 가능하지만 이것이 법인 Customer 승계의 증거는 아니다.
- **Resend 실제 DPA 경로**: 로그인 Documents에 **공급자 서명본**이 제공되고 “가입 시 fully executed”라고 명시한다. 문서13쪽의 공급자는 **Plus Five Five, Inc.**, 서명자는 CEO Zeno Rocha Bueno Netto, 2026-01-14이다. Customer 서명란은 빈 참고란이며 약관 수락으로 구속된다는 문구가 있다. WELMES가 별도 서명한 계약이라고 쓰지 않되, 현재 계정에 DPA가 전혀 없다는 표현도 수정한다. [실제 제공 DPA](https://resend.com/static/documents/resend-dpa-signed.pdf). 법인 설립 전 계정의 현재 Customer 동일성은 공급자 확인/필요 계약이 남는다. 새 약관 동의·서명·계정 이전은 실행하지 않았다.
- **외부 인력·지원 국가**: Supabase 조직 Owner와 Resend Admin은 각각 `welmes0001@gmail.com` 1명이며 별도 외부 팀원은 표시되지 않았다. 이는 공유 계정·계약자·공급자 지원 접근국 전체를 증명하지 않는다. Resend 로그인 SOC2 보고서는 미국 본사와 **세계 각지 팀원**을 명시하므로 미국 한정 지원이라고 고지하지 않는다. Supabase Assistant 데이터 공유는 **Disabled**다. 공급자 공개 하위처리자 국가 목록은 앞의 표를 유지한다. 프랑스/영국/일본의 Supabase health/worker 실행과 미국 Vercel 요청이 로그에 보이나, IP 지리정보를 직원 근무국으로 단정하지 않는다.
- **Apple 실제 공유 상태**: macOS Foundation의 iCloud 메타데이터로 `Welmes`, `Backups`, 12/11 디렉터리와 DB·Storage 암호화 파일 모두 **uploaded=true, shared=false**임을 확인했다. 현재 자료의 공유 여부는 더 이상 미확인 항목이 아니다. 12/5·12/9·12/11 보관본이 있고 삭제 만료 자동화 증거는 없다. iCloud Drive 동기화와 기간별 백업 보존 정책은 다르다. Apple 웹은 미로그인으로 ADP·계정 국가·지원 접근/물리 저장국은 확인하지 못했다. 계정 초기화/보호 완화는 하지 않았다.
- **실제 회계 서비스 발견**: 2026-11-22 Money Forward Cloud Accounting 등록 메일은 관리자 **金居大太郎**가 `welmes0001@gmail.com`을 **Welmes株式会社(7038-4598)**에 등록했다고 명시한다. 기존 Chrome 계정 선택으로 로그인했으나 Cloud의 새 **이용약관·개인정보 취급·전자결제대행 표시 동의** 화면이 요구되어 제출하지 않았다. 회계 서비스 존재는 확인됐으므로 다시 저장소 이름부터 요청하지 않는다. 실제 영수증/원장/CloudBox 파일, 접근자·보존 설정, 제휴 세무/계좌 증빙 저장 여부는 법적 동의 후 확인해야 한다. 로컬 Downloads의 법인·은행 PDF와 달리 이를 승인된 제휴 지급 원본 저장소로 확정하지 않는다.

## 아직 확보하지 못한 것만

남은 증거는 ① 설립 전 계정의 법인 Customer 동일성/필요 승계와 적용 계약 버전, ② 공급자 지원 인력의 전체 접근국 및 실제 외부 인력 계약·접근국, ③ Apple ADP/저장국과 백업 보존 만료 정책, ④ Money Forward의 필수 법적 동의 뒤 실제 회계·원본 증빙/접근·보존과 제휴 지급 연결, ⑤ 시행 문구·국외 처리·세무 전문가 검토 및 공동대표 독립 승인이다. 법인번호·주소, 두 업체 DPA 자동 편입/계정 제공, Supabase 실제 공급자, Resend 청구 현황, Apple 백업 공유 OFF, Money Forward 사업자 등록은 확인됐으므로 다시 요청하지 않는다. 법적 동의·승계·전문가 의견·공동대표 본인 승인을 AI가 대신 처리하지 않는다.

약관·개인정보 원문은 **초안/미시행**으로 유지한다. 승인된 SSR 코드만 Production에 배포했으며 법률 검토 초안을 공개 시행하지 않았다.
