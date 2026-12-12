# WELMES — 운영 승인 간소화 및 단계 공개 완료

**Production 공개 완료:** 일본 사업자의 참여 신청·신청 상태 확인·소개/FAQ·공개 이용 안내. [프로그램](https://www.welmes.business/partners), [신청](https://www.welmes.business/partners/apply), [신청 작업 공간](https://www.welmes.business/partners/dashboard), [이용 안내](https://www.welmes.business/partners/resources).

배포 커밋 `3a122842a2994d6995791f786df5633392de4aec`, 배포 `dpl_94JRiudJ1MD1oBvDVQQe784U5e7i` READY. `program_public=true`, `applications_open=true`를 실제 관리자 ID와 `OPERATOR-GOVERNANCE-20261212` 사유로 감사 기록에 남겼다. 수익·추천 귀속·초대 링크·지급 플래그는 OFF다. 신청은 검토 요청이며 유상 홍보 권한·수수료·영구 추천 권리를 만들지 않는다. 향후1%는 예정 정책으로 명확히 표시한다.

일반 운영 정책은 실제 회사 위임 관리자 한 명이 새 OPERATOR- 버전으로 승인할 수 있다. DB의 `approval_mode=authorized_operator`와 실제 승인자·사유가 기록되며 독립/전문가 승인으로 표시하지 않는다. 관리자 화면에 이 방식과 기존 독립 검토 방식을 구분했다. 기존 pending3건의 상태·승인자는 그대로다. 실제 지급·수취인·환불·원장·추천 관계 보존 통제는 유지했다. [A–E 분류와 승인 구조](AFFILIATE_LAUNCH_GOVERNANCE_2026-12-12.md).

신청 조건/개인정보 안내 `application-2026-12-12`를 영어·일본어·한국어로 공개했다. 일본/business 범위를 서버에서 검증하고,90일간 갱신이 없는 **신규 버전의 미전환 신청만** 정리하는 일일 cron을 등록했다. 동의 영수증·기존 신청·파트너·금융 기록은 별도로 보호한다. 기존 전체 약관 초안을 전문가 승인본으로 바꾸거나 계정의 과거 동의를 새 계약 동의로 소급하지 않았다.

집중 SQL 검증2건, 변경된 화면 식별자에 대한 Watchdog 단위 검증2건, 빌드 및 제한된 Staging/Production smoke를 통과했다. 실제 Production의 신청 폼/필수 확인/잘못된 국가 거부, 신청 작업 공간, 새 관리자 승인 방식과 public health200/healthy를 확인했다. 신규 가짜 고객·추천·주문·수수료·송금은 만들지 않았다.713전체·12,000부하·Pilot·Watchdog 수락 시험은 반복하지 않았다.

Production 회원32·주문13·상품5,991·추천0·원장0, Staging 추천4·원장22/¥5,780/hash 보존. 중간 읽기 보존 확인에서 전체행 집계를 사용한 것은 불필요했으며 Timeout/DB·Auth·REST비정상이 관측됐다. 공급자 공식 재시작으로 복구했고 이후에는 가벼운 건수/작은 원장 해시만 사용했다. 정확한 인프라 원인·이 조회의 인과관계는 확정하지 않았다. 최종 DB·Auth·REST·Worker 정상이며 요금제·키·풀 설정은 변경하지 않았다.

운영자가 앞으로 결정할 사항은 **실제 수익 활동의 계약/개인정보 처리 및 참가 파트너·상품 범위**, 그리고 **첫 지급 보류와 양립하면서 법정·계약상 지급기한을 지킬 실제 처리 경로**다. 전문가 서면 의견이나 모든 정책의 두 번째 서명을 일률적 출시 요건으로 다시 요구하지 않는다. 모호한 거래에 필요한 전문 판단은 해당 범위에 한정한다. 조건이 충족되면 기존 위임에 따라 실제 earning을 활성화할 수 있으나 실제 지급은 별도 승인 전 OFF다.

Staging 폐기 키의 물리 삭제는2027-01-11이후 별도 유지보수이며 현재 공개와 무관하다. [실행 증거](../output/governance-launch-20261212/summary.json).
