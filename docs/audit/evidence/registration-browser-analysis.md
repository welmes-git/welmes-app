# 가입 브라우저 테스트 재검증

검사일: 2026-10-19 (Asia/Tokyo). Vite 7.3.7, 현재 workspace 소스와 설치된 의존성을 사용했다. 모든 Supabase 회원·발송·저장 요청은 기존 테스트의 route mock으로 처리했다. 실제 계정 생성·메일 발송·운영 데이터 변경은 수행하지 않았다.

## 최초 실패에서 확인할 수 있는 사실

`browser-existing.log`의 첫 가입 테스트는 `tests/member-registration.browser.mjs:30`의 submit 버튼 click에서 30초 timeout이 발생했다. Playwright는 처음에 버튼이 enabled였으나 애니메이션 중 불안정한 상태였고, 이후 DOM에서 detached된 뒤 새 버튼이 disabled였다고 기록했다. 당시 이름·이메일·비밀번호 값, navigation 이벤트, Vite HMR 로그는 수집되지 않아 **실제 원인은 UNKNOWN**이다.

폼이 다시 mount되었거나 페이지가 reload된 상황과 일치하는 증상이다. Register는 의도적으로 비밀번호를 draft에 저장하지 않으므로 reload 이후 disabled로 바뀔 수 있다. 하지만 이 로그만으로 Vite dependency optimizer/HMR, 애플리케이션 remount 또는 다른 작업과의 간섭 중 하나를 확정할 수는 없다.

## 재실행 결과

| 실행 | 결과 | 증거 |
|---|---:|---|
| 실패한 원래 테스트만 단독 실행 | 1/1 통과, 약 5.1초 | `registration-browser-reproduce.log` |
| 원래 테스트를 Vite `--force`로 매번 cold optimization하여 3회 실행 | 3회 모두 통과, 약 4.1~4.8초 | `registration-browser-cold-diagnostic.log` |
| 기존 brands suite 다음에 registration suite 전체 실행 | **12/12 통과, 실패·skip 0**, 약 22.4초 | `registration-browser-final.log` |

최종 실행은 brands 테스트가 `VITE_SMILY_DRAFTS=false`를 사용하는 설정 전환까지 포함한다. 가입 suite의 이메일 확인·reload 재개·재전송, 인증서 업로드 실패 후 재시도, 네 언어 가입 메타데이터, 승인 상태별 상품 옵션 노출 테스트가 모두 통과했다.

`--force` 진단은 `/tmp`의 일시적 Node import hook으로 Vite spawn 인자에만 추가했으며 hook은 실행 뒤 삭제했다. 원래 테스트 코드·assertion·timeout은 변경하지 않았다.

## 판단과 변경 범위

재현되지 않은 실패의 원인을 확정해서 제품 로직을 변경할 근거는 부족하다. **Register.tsx, 가입 테스트, Vite 설정 및 package.json 변경 없음.** 기존 dirty 작업도 보존했다. 테스트를 skip하거나 삭제하거나 강제 click/timeout 연장으로 실패를 숨기지 않았다.

이번 추가 작업의 산출물은 위 로그 3개와 이 분석 문서뿐이다. 최초 실패도 `browser-existing.log`에 보존되어 있다. 이후 같은 실패가 반복되면 해당 테스트의 첫 방문부터 navigation·입력값 존재 여부(값 자체 제외)·Vite HMR 메시지를 함께 수집하여 remount 시점을 확정하는 것이 다음 단계다.
