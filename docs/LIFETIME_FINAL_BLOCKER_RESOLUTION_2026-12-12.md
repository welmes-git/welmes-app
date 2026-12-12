> 이 보고는 최초 차단 해소 시점의 기록이다. 후속 승인·보안 폐기·Production 배포·실제 관리자 확인은 [최종 실행 보고](LIFETIME_SECURITY_PRODUCTION_2026-12-12.md)를 따른다.

# WELMES Lifetime Affiliate — Final Blocker Resolution

조사 기준 2026-12-12. 기존 Production deployment source `1d4dcb14368adeb97746eca711cbd03256341348` 유지. Feature Freeze 범위에서 Staging SSR 오류 수정과 Staging PostgREST 설정만 변경했다. 재무·고객 데이터, Production 프로젝트/배포, 추천·지급 활성화는 변경하지 않았다.

1. **법인·계약 확인.** 국세청 최신 공표와 2026-10-19 등기 사본 및 Vercel Pro 실제 청구서가 일치한다: Welmes株式会社, 법인번호 `4010401202702`, 본점 東京都港区西新橋３丁目４－４オープンレジデンシア虎ノ門５０２. Supabase Production/Staging 프로젝트는 도쿄·Free, Vercel 팀은 Pro이고 법인 청구정보가 일치, Resend는 운영 메일·경보 SMTP, Google OAuth는 Production OFF/Staging 테스트 전용이었다. Supabase 공개 ToS의 통상 직접 계약 법인은 Supabase Pte. Ltd.(싱가포르), AWS marketplace 예외는 Supabase Inc.(미국)다. Vercel 공개 DPA는 Vercel Inc., Resend 공개 DPA는 Plus Five Five, Inc.와 연결된다. 그러나 Supabase/Resend는 법인 설립 전 열린 계정이라 현재 회사 계약 명의·DPA 수락 이력은 찾지 못했다. 적격청구서 등록번호 `T4010401202702`는 국세청 조회 일치 기록이 없다. 공개 하위처리자, 처리국·보관 사실 및 접근 제한은 [사실 확인서](LEGAL_FACTS_2026-12-12.md)에 기록했다.

2. **문서 반영.** 등기 주소·법인번호, 서비스·처리국, Supabase Free 1일 로그 조회/예약 백업 없음, 분석 로그 삭제와 추천 touch 삭제 미구현 사실을 약관·개인정보 원문 및 검토 자료에 반영했다. 문서는 draft로 유지하고 시행일·전문가 승인·확인되지 않은 보존기간은 만들지 않았다.

3. **오류 원인.** 원 시험 3,497건 중 HTTP 404 33건과 클라이언트 10초 Timeout 2건(총 오류율 1.001%). Staging 상품 990992는 활성화된 실제 테스트 상품이고 ID 기본키 인덱스 조회는 0.7ms였다. DB timeout 시 상품 공개 스냅샷에 없는 상품을 `null`로 바꾸고 캐시 가능한 404를 60초 내보내 CDN이 확대했다. 원 404 함수 실행 11건은 전부 hot이어서 Cold Start가 원인은 아니다. 다른 404 요청 23건은 캐시 적중이었다. DB 연결 한도 초과/lock wait/deadlock 증거는 없었다. 별도 시도에서는 PostgREST `db_pool=null`(compute 기반 자동 설정)인 Free Staging 인스턴스에서 swap/page fault가 증가했고, 일부 RPC의 Supabase gateway 시간이 8–10초에 이르러 10초 클라이언트 제한과 겹쳤다.

4. **수정.** 상품 조회의 두 projection을 공유하는 3초 deadline을 적용하고, timeout 때 공개 스냅샷에 상품이 없으면 없는 상품으로 단정하지 않게 했다. 오류는 보존돼 L1 stale fallback 또는 no-store 503으로 끝나며 404 캐시는 생성되지 않는다. 기존 DB 조회가 빈 결과일 때만 실제 404다. Staging의 PostgREST `db_pool`을 null(자동 설정)에서 3으로 제한했다. SQL/클라이언트 timeout, 요청률, 오류 기준은 그대로 유지했다. 수락시험 뒤 Staging의 모집·링크·귀속·수수료·초대·지급 플래그도 모두 OFF로 닫고 기존 추천 4건·ledger 22건/¥5,780 보존을 재확인했다.

5. **지속·Peak 시험.** 격리 Staging에서 지속 15분 5rps/50 virtual sessions 4,500건, 3배 Peak 5분 15rps/150 sessions 4,500건, 회복 지속 10분 5rps 3,000건을 완료했다. 총 **12,000건, 0 errors, 0 missed**이며 모든 p95 기준을 만족했다. 풀 제한 전 중간 재시험은 4,500건 중 Timeout 10건으로 실패했으며 증거를 보존했다. 이를 통과 결과에서 제외하는 대신 원인을 조사해 풀을 제한하고 전체 3구간을 다시 통과했다. 시험 데이터는 Staging 14회원/4파트너/22 ledger였다. 결과는 3배 요청률/세션 수락이며 3배 DB 행 규모 인증은 아니다.

6. **성능·오류율·보존.** 기존 상품 전체 응답 p95 **1,968ms**(기존 30 samples/concurrency 2) 대비 수정 후 p95는 지속 **147ms**, Peak **81ms**, 회복 **157ms**다. 표본과 요청률이 달라 엄밀한 동일 조건 A/B는 아니며 성공 시험은 warm cache 비중이 높다. 신규 Vercel 관측은 1,920건 HTTP 200, hnd1, 최대 함수 메모리 391MB/2GB였다. DB 연결 최대 17/60, lock waiter/deadlock 0. ledger hash/22건/¥5,780과 추천 관계 4건이 모든 표본에서 같고 금융 무결성 경보도 0이었다.

7. **Production 반영.** 새 SSR 코드는 기존 승인 해시에 포함되지 않으므로 Staging에만 배포했다. Production 반영은 하지 않았다. 별도 배포 승인이 필요하다.

8. **출시 상태.** 지속·3배·회복 기술 수락시험은 PASS, 전체 출시는 **NO GO**다. Production 정책 승인 0, 파트너 clearance 0, 적격 상품 0. Production의 Lifetime 획득·초대·affiliate 링크/수수료·지급 요청·해외 지급은 OFF이며 관계도 0이다. Staging도 시험 종료 뒤 공개·신청·링크·귀속·수수료·초대·지급 플래그를 닫고 기존 테스트 관계/원장을 보존했다. 위임된 조건부 활성화 권한은 계속 유효하지만, 법률·개인정보·세무 검토와 공동대표의 독립 정책 승인 및 나머지 hosted 금융 경로 확인 전까지 획득·지급을 OFF로 유지한다.

9. **운영자가 직접 처리할 사항.** 연결 Gmail/Drive 검색과 기존 자료에서 찾지 못한 계정별 계약 명의·DPA 수락/승계 원본, 별도 외부 인력의 접근 국가/계약, Apple 백업 계정의 저장·공유·지원국, staff-only 세무·계좌 원본 저장소와 담당자 확인이 남았다. 또한 일본 법률·개인정보·세무 전문가 결론과 공동대표의 본인 독립승인이 필요하다. 조사 중 Staging의 이전 HS256 JWT 비밀이 tool 출력에 한 번 포함됐으며, 현재 그 키는 `previously_used`, ES256 signing key는 `in_use`다. Production과 무관하지만 기존 Staging anon/service-role 키에 영향 없이 교체·폐기하도록 운영자가 조정해야 한다.

## 검증 증거

- [지속/Peak/회복 전체 결과](../output/final-blockers-20261212/hosted-capacity.json), [풀 제한 전 실패 재시도](../output/final-blockers-20261212/hosted-capacity-attempt-1.json), [시험 후 Staging 플래그 종료](../output/final-blockers-20261212/staging-flags-closed.json)
- [법인·계약·개인정보 사실 확인](LEGAL_FACTS_2026-12-12.md)
- 집중 regression 29/29 PASS (Node 24). 기존 713 회귀 PASS 증거를 재사용했고 전체 회귀를 다시 실행하지 않았다.
- 수정 Staging 빌드에서 TypeScript 및 client/server/catalog 빌드 완료(42초). Production 빌드/배포는 하지 않았다.

