# WELMES 상품 자동화 — 수집 · 가격 반영 · 품절 처리

> 슈퍼딜리버리(スーパーデリバリー)에서 상품을 수집하고, 공급사의 가격변동·품절을
> 감지해 WELMES 스토어에 자동 반영하는 시스템 정리 문서.
> 최종 업데이트: 2026-11-24

---

## 1. 시스템 구성

```
scripts/
├── lib/sd-core.mjs        # 공용 코어 — env 로딩, Supabase 클라이언트, 로그인 세션,
│                          #   상품 페이지 파싱, 카테고리 매핑, 브랜드 추론
├── sd-import.mjs          # 수집 — 슈퍼딜리버리 → WELMES 상품 등록
├── sd-monitor.mjs         # 감시 — 가격/재고 변동 감지 → 자동 반영 + 로그 + 알림
├── com.welmes.sd-monitor.plist  # 매시 10분 실행 (launchd)
└── .sd-session.json       # 슈퍼딜리버리 세션 캐시 (git 제외)
```

**필수 환경설정** (`.env.local`, git 제외)

```
SD_EMAIL=<슈퍼딜리버리 이메일>
SD_PASSWORD=<슈퍼딜리버리 비밀번호>
WELMES_ADMIN_EMAIL=<WELMES 관리자 이메일>
WELMES_ADMIN_PASSWORD=<WELMES 관리자 비밀번호>
```

**필수 마이그레이션** (Supabase SQL Editor에서 1회 실행)

| 파일 | 내용 |
|---|---|
| `20260912_sd_source.sql` | `sd_product_id` (중복 방지용 원본 상품 ID) |
| `20260914_sd_dealer.sql` | `sd_dealer_id` / `sd_dealer_name` (공급업체 추적) |
| `20260915_sd_monitor.sql` | `sd_last_checked_at`, 변동 로그 테이블 `sd_product_changes`, 알림 payload + 상품 알림 타입 |
| `20260916_sd_watchlist.sql` | 감시 목록 테이블 `sd_watchlist` + `product_registered` 알림 타입 |

---

## 2. 상품 수집 자동화 (`npm run import:sd`)

### 명령어

```bash
npm run import:sd -- <상품URL>                    # 상품 1개 등록 (/p/r/pd_p/…)
npm run import:sd -- <목록URL>                    # 그 페이지의 상품 전부 등록
npm run import:sd -- <목록URL> --all              # 페이지네이션 끝까지 전부 등록
npm run import:sd -- <목록URL> --brand=小林製薬   # 브랜드 refine 후 전부 등록 (--all 자동)
npm run import:sd -- <상품URL> --dry-run          # 파싱만 검증 (DB/Storage 변경 없음)
```

옵션: `--pages=N` (최대 페이지 수, 기본 무제한) · `--limit=N` (최대 상품 수) · `--active` (active 등록, 기본 inactive) · `--dry-run` (파싱·변환만, DB/Storage/감시 목록 미변경)

입력 URL은 보안을 위해 `https://www.superdelivery.com` 또는 `https://superdelivery.com`만 허용한다.

### 등록 시 자동 처리

| 항목 | 규칙 |
|---|---|
| **가격** | 卸単価(세트 총액) × **1.1** = 회원 판매가. 参考上代 없으면 × 1.5를 정가로. *(마진 변경: `scripts/lib/sd-core.mjs`의 `MARGIN`)* |
| **브랜드** | ① `--brand` 옵션 → ② 상품 페이지 명시적 브랜드 링크 → ③ **상품명 기반 추론**(업체 브랜드 목록 → DB 기존 브랜드, 긴 이름 우선) → ④ 업체명 |
| **신규 브랜드** | DB에 없던 브랜드도 그대로 등록 — 관리자 대시보드 브랜드 추천 목록에 자동 반영 |
| **카테고리** | 상품명·장르·설명 키워드 매칭 → 사이트 실제 19그룹/서브 라벨과 정확히 일치하는 값만 기입 |
| **업체 정보** | breadcrumb에서 업체 ID/업체명 추출 → `sd_dealer_id` / `sd_dealer_name` (웹 노출 없음, 관리자 편집 모달에서만 보임) |
| **이미지** | CDN 원본 최대 8장 → Supabase Storage 업로드 |
| **중복** | `sd_product_id` 기준 자동 skip |
| **상태** | 기본 `inactive` (관리자 검토 후 활성화). `--active` 시 즉시 활성 |
| **품절 상품** | ① 가격(세트) 정보가 보이는 품절 → **재고 0으로 등록** (기본 inactive라 웹 노출 없음, 재입고 시 담당자가 판매 재개). ② 품절로 가격 정보까지 숨겨진 상품 → **감시 목록(`sd_watchlist`)에 등록**하고 넘어감 (아래 3장 참고) |

---

## 3. 변동 감지 & 자동 반영 (`npm run monitor:sd`)

수집된 상품(`sd_product_id` 보유)을 슈퍼디리버리에서 다시 읽어 DB와 비교한다.

```bash
npm run monitor:sd                  # 전체 체크 (마지막 체크 오래된 순)
npm run monitor:sd -- --dry-run     # DB 변경 없이 감지 결과만 출력
npm run monitor:sd -- --limit=50    # 50개만
npm run monitor:sd -- --ids=12,34   # 특정 상품만
```

### 감지 유형별 처리

| 감지 | 조건 | 자동 반영 | 변동 로그 | 관리자 알림 |
|---|---|---|---|---|
| 🔺 가격 인상 / 🔻 가격 인하 | 동일 세트·입수의 매입가 또는 판매가 변동 | 판매가·정가·할인율·세트 구성 **즉시 갱신** | ✅ | ✅ `product_price_change` |
| ⛔ 품절 | 재고 0 (残り 0 / 품절 표기) | 재고 0 + **status `inactive` 자동 전환** | ✅ | ✅ `product_sold_out` |
| ♻️ 재고 회복 | 재고 0 → N | 재고 갱신, **status는 그대로 유지** (관리자 확인 후 활성화) | ✅ | ✅ `product_restock` |
| 🚫 거래 중단 | 미거래 전환 / 도매가 비공개 | 조회 시각 기록 및 내부 확인 | — | 점검 로그 |
| ❓ 페이지 소실 | 404 / 리다이렉트 | 조회 시각 기록 및 내부 확인 | — | 점검 로그 |
| (재고 수치 변동) | 0-crossing 아님 | 재고 수치만 조용히 갱신 | — | — |

- 가격·재고는 **관리자 승인 없이 즉시 반영**된다 (승인 대기 방식 아님).
- 단, 재입고 시 자동 `active` 전환은 하지 않는다. 수동으로 숨겨둔 상품이 의도치 않게 공개되는 것을 막기 위해 관리자 알림 후 직접 활성화한다.
- 가격·품절·재입고 이벤트는 `sd_product_changes` 테이블에 before/after와 함께 기록되고,
  관리자(is_admin 전원)의 알림 벨에 표시된다.
- `--dry-run`으로 실제 반영 전 감지 결과를 미리 확인 가능.

### 감시 목록 — 품절로 등록 못 한 상품 (`sd_watchlist`)

수집 시 생성된 `sd_watchlist`는 전체 수동 실행이 처리한다. 매시 실행은 `--registered-only`로 WELMES 기등록 상품을 확인한다. 전체 실행 시 동작은 다음과 같다.

| 상태 | 처리 |
|---|---|
| 재입고 (가격·세트 정보 등장) | **자동 등록** (inactive) + 관리자에게 `품절 상품 자동 등록` 알림 → 검토 후 활성화 |
| 여전히 품절 | 감시 유지, 마지막 확인 시각만 갱신 |
| 페이지 소실 (404) | 감시 목록에서 제거 |
| 다른 경로로 이미 등록됨 | 감시 목록에서 제거 |

### 관리자 대시보드에서의 확인

- 상품 목록: 변동이 있는 상품 행에 배지 표시 (`Price ↑` `Price ↓` `Sold out` `Restock` `Not trading` `Missing`)
- 필터: `Supplier changes (N)` 선택 시 변동 상품만 보기
- 행의 초록 ✓ 버튼: 해당 상품 변동을 "확인함"으로 처리 (배지 사라짐)
- 헤더 알림 벨: 「공급가 변동: 상품명 ¥627 → ¥595」 형태의 알림 표시

---

## 4. 매시 10분 자동 실행 (launchd)

```bash
# 등록 (매시 10분 실행)
cp scripts/com.welmes.sd-monitor.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.welmes.sd-monitor.plist

# 해제
launchctl unload ~/Library/LaunchAgents/com.welmes.sd-monitor.plist
rm ~/Library/LaunchAgents/com.welmes.sd-monitor.plist

# 수동 즉시 실행 / 로그
launchctl start com.welmes.sd-monitor
tail -50 scripts/.sd-monitor.log
```

---

## 5. 주의사항

- 매시 10분에 기존 등록 상품 40개를 오래된 확인 시각과 상품 ID 순서로 점검한다. 오류 없이 24회 실행하면 하루 최대 960개다. 호스트가 깨어 있고 공급사 접속이 가능해야 한다.
- 저장된 세션이 만료되면 일반 로그인 폼을 한 번 사용한다. 추가 본인 확인이 필요하면 실행은 실패로 종료된다.
- 정확한 상품 URL·옵션 ID·입수가 맞아야 가격을 반영한다. 확인된 전체 옵션 품절은 비활성화한다. 가격만 보이거나 공급사 연결·페이지·옵션 확인에 실패하면 판매 상태를 유지한다. 변경 없는 행도 확인 시각을 갱신한다.
- **마이그레이션 선행**: 컬럼/테이블이 없으면 import·monitor 모두 실패하며 안내 메시지 출력.
- **브랜드/카테고리 오판**: 상품명 기반 추론은 보조 수단 — 관리자 화면에서 수정 가능하며
  카테고리 라벨은 사이트 메뉴(`src/config/categoryMenu.ts` + `en/translation.json`)와
  정확히 일치하는 값만 스크립트가 기입한다.
