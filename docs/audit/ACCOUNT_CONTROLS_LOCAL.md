# 계정 정지·복원과 서버 거래 권한

2026-10-25, Asia/Tokyo. 원문05·12·18의 계정 상태·관리자 업무·기존 인증 세션을 통한 권한 우회 검토에서 남은 로컬 구현을 보완했다. 운영 DB/실제 Supabase Auth·메일·배포는 변경하지 않았다.

## 구현과 범위

`supabase/migrations/20261112_member_suspension.sql`은 기존 `members.status`에 `suspended`를 추가한다. 별도 정지 boolean만 두면 기존의 여러 승인 검사에서 새 값을 놓칠 수 있으므로, 이미 쓰는 `status='approved'` gate가 정지 상태를 거절하도록 호환 확장했다. 정지 전 심사 상태(pending/approved/rejected), 사유, 시각과 단조 증가 `access_revision`을 저장하며 복원은 이전 심사 상태로만 돌아간다. 복원을 신규 승인으로 처리하지 않는다.

`admin_set_member_access`는 실제 관리자·대상 회원 행 잠금·예상 status/revision·사유10~2,000자·요청 UUID를 검사한다. 같은 키·동일 내용은 같은 이벤트를 재사용하며, 다른 내용의 같은 키는 거절한다. 재조회 뒤 같은 status로 돌아왔더라도 이전 revision으로 요청하면 거절한다. 자기 계정 또는 다른 관리자 계정의 정지는 허용하지 않아 기존 관리자 잠금 사고를 막는다. 조직별 Super Admin 정책을 새로 발명하지 않았다.

일반 REST PATCH와 일반 회원의 새 열 변경은 trigger가 거절한다. 호출자가 정하는 custom GUC를 권한 증명으로 사용하지 않는다. `member_access_events`는 대상·관리자 UUID·이전/다음 상태와 revision·사유·시각을 기록한다. 인증 회원은 직접 생성/수정/삭제할 수 없고 관리자만 읽는다. 기존 회원 삭제의 cascade 관계는 유지하며 별도의 법정 보존기간을 정하지 않았다. 사유에 민감정보를 입력하지 않도록 화면에 안내한다. 감사원장은관리자만읽지만,현재정지사유열은기존본인회원행SELECT범위에포함될수있으므로내부비밀메모저장소로취급하지않는다.

기존 승인 상태를 요구하는 가격 view/RPC, 신규 주문, RFQ와 주문 변환, cart/review·trade 문서 작업은 정지된 회원에게 거절된다. 새 JWT를 발급하지 않고 같은 request identity로 다시 호출한 SQL 검증을 수행했다. **실제 Supabase Auth JWT를 폐기하거나 만료시키는 구현은 아니다.** 이미 승인된 공개상품 cache의 화면 반영, 실제 Auth/Realtime/Storage/Edge 경계와 세션 회수는 실제 테스트 프로젝트에서 추가 검증해야 한다.

기존 주문·결제·예약·환불을 자동 취소하지 않는다. 본인의 과거 주문·계정 및 지원 기록 접근은 기존 RLS 정책을 유지한다. 기존 결제의 수취·대사·웹훅 처리를 신규 구매 권한과 혼동하지 않는다. 기존 심사 제출/승인/반려의 언어·applicationRevision·메일 원자 큐 구현을 보존하며, 단순 정지/복원에는 새 고객 알림이나 승인 메일을 만들지 않는다. 정지 전에 이미 큐에 있거나 발송된 알림을 자동 폐기·회수하지 않으므로 실제 통지 운영에서는 상태 대조가 필요하다.

## 화면과 연결

`src/lib/memberAccess.ts`는 해당 RPC와 최근20개 관리자 기록 조회를 제공한다. `src/components/admin/MemberAccessControl.tsx`는 한국어·일본어 관리자 언어, 사유·확인 체크·작업 중 중복 방지·재시도키·stale 상태 안내·이력을 구현한다. 계정이나 대상이 바뀐 뒤 도착한 응답은 현재 화면을 갱신하지 않는다. 대상 status/access_revision을 실제 새 회원 행으로 재조회해 전달해야 한다.

관리자 회원 상세에 다음 형태로 연결한다. 공통 Member 타입·row mapping, 관리자 회원 상세·정지 필터와 본인 정지 안내는 루트 담당자가 통합했다.

```tsx
<MemberAccessControl
  memberId={member.id}
  status={member.status}
  accessRevision={member.accessRevision ?? 0}
  isAdminTarget={member.isAdmin}
  onChanged={refreshMembers}
/>
```

## 실제 로컬 검증

`tests/member-suspension.test.mjs`는 기본 schema·commerce foundation·20261112까지의 실제 migration을 새 PGlite에 설치한다. Auth/Storage는 명시적인 플랫폼 모사이며 실제 계정을 생성하지 않는다.

| 검사 | 결과 |
|---|---|
| 정지 직후 같은 request identity의 가격0행·quote/place_order/RFQ/trade/cart 거절, 과거 주문·입금 상태 보존 | PASS |
| pending/rejected/approved별 정지→원래 상태 복원, revision CAS·ABA·멱등 재시도 | PASS |
| 일반 회원/익명·직접 관리자 PATCH·caller GUC 우회 거절, 자기/관리자 보호·사유 검증 | PASS |
| 감사 insert 실패 시 상태·revision 전체 rollback, 기존 정상 승인메일 언어/신청revision 유지 | PASS |

[SQL 실행](evidence/2026-10-25/account-controls-sql.log) · [관련 lint](evidence/2026-10-25/account-controls-lint.log) · [타입검사](evidence/2026-10-25/account-controls-types.log). 최신 전체 설치·브라우저 통합 결과는 별도 최종 감사 로그를 기준으로 한다.

## 관리자 브라우저 검증

실제 AdminDashboard와 신규 SQL을 연결해 1440px·390px에서 사유 입력/명시확인→정지→서버 suspended 필터→이전 상태 복원→이력 조회→다른 작업 이후 CAS 충돌 안내를 검증했다. 관리자 언어를 일본어로 전환한 뒤 새 계정 제어 문구도 확인했다. 두 시나리오 모두 PASS, 수집된 pageerror·가로넘침은 없었다. Auth UI는 가상 세션이며 모든 외부 요청은 차단했다. [브라우저 로그](evidence/2026-10-25/account-controls-browser.log) · [390px 화면](evidence/2026-10-25/member-access-390.png) · [1440px 화면](evidence/2026-10-25/member-access-1440.png). 화면은 직접 시각 검수했다.

## 미완료·적용 전 조건

운영 스키마의 기존 status constraint·함수 소유자·RLS·PostgREST cache와 새 필드를 비교한다. 운영 데이터에 이미 suspended 또는 서로 다른 열이 있는 경우 무검토 적용하지 않는다. 실제 테스트 프로젝트에서 이미 발급된 JWT·새 로그인·토큰 갱신·다중 탭·private Storage와 Edge API를 검증해야 한다. 기존 세션의 강제 Auth revoke/기기별 logout, 고객 통지 문구·전달 및 보관 정책은 실제 사업 결정과 별도 권한 범위다. 운영 회원을 실제로 정지하거나 알림을 전송하지 않았다.
