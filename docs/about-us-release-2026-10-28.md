# WELMES 회사 소개 운영 배포 결과

2026년 10월 28일 사용자의 배포 요청에 따라 기존 Vercel 프로젝트 `welmes-app`에 반영했다.

- 한국어: https://www.welmes.business/ko/about
- 영어: https://www.welmes.business/about
- 신규 운영 배포: `dpl_5PuNxH1SejhvRBEb35hwM5oLQZLz`
- 직전 운영 배포: `dpl_Ai2wcPYrr3i1Tn3YFAfmWhcPXRp2`
- 배포 주소: https://welmes-7egalx1aw-welmes0001-8815s-projects.vercel.app
- 상태: **운영 도메인 반영 및 검증 완료**

## 배포 범위

운영 배포의 원본 소스 543개를 SHA-1과 대조한 별도 배포 디렉터리를 만들고 About 관련 기존 파일 26개와 신규 파일 5개만 반영했다. 업로드된 원본 소스를 다시 비교하여 변경 31개, 예상하지 않은 변경 0개, 기존 파일 누락 0개를 확인했다. 작업 디렉터리에 남아 있던 다른 변경을 일괄 배포하지 않았다.

13개 언어 회사 소개, 서버 렌더링·구조화 데이터·SEO, 회사 정보와 상품 예시, 상태별 CTA, Footer·홈페이지·모바일 메뉴 진입 링크, 기존 분석 경로 허용 목록을 포함한다. 새 API·의존성·DB migration은 없다. 등기 원본 사진은 업로드하지 않았다.

## 배포 및 검증

1. 격리된 배포본에서 프로덕션 빌드, About·기존 SSR HTTP·서버 패키징 검사 22개를 통과했다.
2. 분석 기능을 켠 빌드로 기존 조건부 SSR 동의·hydration 검사 1개도 통과했다. 구현 단계에서 제외됐던 조건부 검사를 배포 준비 중 추가 확인했다.
3. 운영 환경을 사용하는 Vercel 배포본을 `--prod --skip-domain`으로 빌드했다. 기존 빌드의 SEO manifest 갱신은 공개 메타데이터 읽기를 사용했으며 운영 DB 쓰기를 하지 않았다.
4. 보호된 배포 URL에서 27개 HTTP 검증을 통과한 뒤 `vercel promote`로 운영 도메인을 전환했다.
5. 운영 도메인이 신규 배포 ID를 가리키는지 확인하고 실제 사이트에서 동일한 27개 검증을 다시 통과했다.
6. 실제 브라우저에서 한국어 본문·기존 디자인·승인 회원의 상품 탐색 CTA를 확인하고 운영 화면을 저장했다.

HTTP 검증에는 13개 언어의 200 응답·초기 HTML, canonical·hreflang, Organization/AboutPage·회사 주소·설립일·등기번호, CTA 경로, 홈페이지 About 링크, 상품·회원가입·문의·구매 가이드, 공개 카탈로그 API, 영문·한국어·번체 사이트맵, 공유 이미지 원본 일치, 영어 접두사·trailing slash 리다이렉트를 포함한다.

실제 고객에게 문의·주문·결제·이메일을 생성하는 검증은 수행하지 않았다. 실제 사용자 Core Web Vitals와 검색 색인 완료는 이번 배포 검증의 확인 항목이 아니다.

## 기록과 복구

증빙 디렉터리: `output/about-release-20261028/`

- `source-manifest.json`: 원본 배포와 반영 파일 목록
- `source-upload-verification.json`: 업로드 소스 변경 범위
- `staged/http.json`, `production/http.json`: 각 27개 검증 결과
- `alias-verification.json`: 운영 도메인의 신규 배포 연결 확인
- `deployment-summary.json`: 배포 요약
- `production-ko.png`: 실제 운영 화면

필요하면 기존 Vercel 프로젝트에서 직전 배포 `dpl_Ai2wcPYrr3i1Tn3YFAfmWhcPXRp2`로 운영 도메인을 되돌린다. DB 변경이 없으므로 앱 복구에 데이터 삭제나 역마이그레이션이 필요하지 않다. 기존 작업 디렉터리 전체를 reset하지 않는다.
