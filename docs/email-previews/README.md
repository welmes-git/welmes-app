# WELMES 이메일 인증 디자인

2026-10-01 적용. 웹사이트의 `--wm-sand`(#f6efe2), `--wm-ink-900`(#141414), `--wm-line`(#e5e3e3), 흰 카드, 4px 버튼 모서리와 WELMES / BUSINESS 워드마크를 반영했다. 이메일 클라이언트가 웹폰트를 지원하지 않아 로고는 Georgia 계열, 본문은 시스템 글꼴을 사용한다. 외부 이미지나 자바스크립트 없이 표 레이아웃과 인라인 스타일로 표시한다.

- 원본 생성 코드: `scripts/build-auth-email.mjs`
- 운영 본문: `supabase/templates/confirmation.html`
- 운영 제목: `supabase/templates/confirmation-subject.txt`
- 재생성: `node scripts/build-auth-email.mjs`
- `confirmation-{ko,ja,zh,en}.html`은 미리보기이며 실제 인증 토큰을 포함하지 않는다.

가입 시 `user_metadata.language`에 선택 언어를 저장한다. 한국어·일본어·중국어·영어 제목과 본문을 지원하며 다른 언어 또는 기존 계정의 언어 값이 없으면 영어로 표시한다. 재발송은 계정에 저장된 가입 언어를 사용한다. 기존 회원의 언어 메타데이터는 소급 수정하지 않았다.

인증 버튼과 복사용 링크 모두 Supabase의 `{{ .ConfirmationURL }}`을 사용한다. 직접 가입 완료로 표현하지 않고, 인증 후 사업자 정보 입력 및 심사 접수가 필요함을 안내한다.

Supabase Management API로 인증 메일 제목/본문 두 설정만 갱신했다. SMTP·인증 정책·복귀 URL 및 다른 메일 양식은 변경하지 않았다. `mailer_subjects_custom_contents`와 `mailer_templates_custom_contents`의 확인 메일 플래그도 API가 자동으로 custom=true로 표시한다. 변경 전 제목/본문은 로컬 ignored `scripts/.tmp-email-before.json`에 보관했다.

검증: 실제 Go HTML 템플릿 엔진의 4개 언어 및 누락/미지원 언어 렌더링, 실제 인증 링크 보존, 375px/700px 미리보기 가로 넘침 없음, 가입 언어 전달 포함 브라우저 테스트 3개, 전체 테스트 378개. 고객에게 테스트 메일을 보내거나 운영 계정을 생성하지 않았다. 실제 Gmail/Outlook 수신 렌더링은 별도 수신 확인이 필요하다.

Vercel 운영 배포: `dpl_BA7Xu3zH9cQXRScWV3GvWcMpeagi`. 실제 도메인에서도 가입 요청을 테스트 안에서 가로채 4개 언어 메타데이터 전달과 오류 없는 인증 대기 화면을 확인했다(운영 계정/메일 생성 없음).

## 비밀번호 재설정 — 2026-10-02

`node scripts/build-recovery-email.mjs`로 같은 렌더러를 사용한 11개 언어 이메일과 Supabase Go 템플릿을 생성한다. 원본은 `scripts/build-recovery-email.mjs`, 본문은 `supabase/templates/recovery.html`, 제목은 `supabase/templates/recovery-subject.txt`이다. `recovery-ko.png`는 한국어 미리보기이며 실제 토큰이 없다. 웹 변경 배포 후 `scripts/apply-auth-recovery-config.mjs --apply`로 인증 설정과 함께 운영 적용한다. 현재는 로컬 생성·검증만 완료했고 운영 이메일 설정은 변경하지 않았다.

2026-10-02 운영 적용 완료: 새 웹 배포 후 재설정 이메일 제목/본문을 인증 설정과 함께 적용하고 Management API 재조회로 일치 여부를 확인했다. 실제 수신함의 전달·렌더링은 아직 테스트하지 않았다.
