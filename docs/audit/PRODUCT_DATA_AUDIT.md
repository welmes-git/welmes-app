# 상품·재고·공급 데이터 감사

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


## 2026-10-25 최신 판정

오늘운영5,990행을읽기전용재검사했다. JAN누락229·중복17그룹·설명23동일,stock50는5,454행이다. 기록값이실물/공급/가격사실의진위를증명하지않으며상품을수정하지않았다. [27개절별 진행표](PROGRESS_2026-10-25.md). 아래의10/19수치·발견상태는당시기록이며현재미완료판정은오늘진행표와등록부를기준으로한다.

기준일: 2026-10-19, Asia/Tokyo. 실제 실행 시각은 `evidence/product-data.json.generatedAt`에 UTC로 기록한다. 공개 저장본 전수 검사 후, 기존 소유자 계정으로 **운영 products_admin 5,990행 전체를 읽기 전용 대조**했다. 실제 공급처 재고·계약 가격의 진위·원가 장부·창고 실사는 검증하지 않았다. 운영 데이터와 기존 작업 파일은 수정하지 않았다.

## 후속 운영 카탈로그 읽기 전용 대조

[실행 증거](evidence/continuation/live-product-readonly.json). 인증 1회와 본인 관리자 확인 후 keyset 500행씩, 총 15요청·6,833,422 bytes를 읽었다. 상한은 30요청·16MiB, 요청별 20초였다. 상품·고객·주문·원가 변경과 운영 보안 공격 테스트는 하지 않았다. 원시 가격·공급원가·인증값을 보고서에 저장하지 않았다. 재실행 도구는 `node scripts/audit-live-products-readonly.mjs --execute`이며 실행 시 새 결과를 `live-product-readonly-latest.json`에 쓴다. 페이지 조회가 하나의 DB snapshot transaction은 아니므로 조회 중 변경 가능성을 남긴다.

| 운영 읽기 항목 | 결과 | 판정 한계 |
|---|---:|---|
| products_admin 전체 / 고유 ID | 5,990 / 5,990 | count와 keyset 행수 일치 |
| active / inactive | 5,986 / 4 | 판매허가·공급 보장 아님 |
| JAN 결측 / 중복 | 229행 / 17그룹 | 문제 ID와 그룹은 JSON; 자동 병합·생성 안 함 |
| 설명 결측 | 23행 | 공개 저장본과 대조 일치 |
| set_options 존재 | 5,990행 | 포장·MOQ·단위의 제조사 증빙은 UNKNOWN |
| 공급원가 기록 / 확인시각 존재 | 5,935 / 5,935행 | 기록 존재만 확인. 현재 계약·세금·단위·수익성 인증 아님 |
| stock=50 | 5,453행 | 10/12 공개 저장본 5,452행과 1행 차이; 실물수량·오류 건수로 단정하지 않음 |
| JAN 형식/체크디지트·core 결측·가격/재고 숫자·옵션 구조 이상 | 이번 검사 검출 0 | 실제 정가·도매가·원가·가용성·정품/원산지의 올바름은 별도 확인 |

현재 화면은 표시 수량만으로 실물 재고·공급 배정·출고일이 확정되지 않음을 명시하고 확인 문의로 연결한다. RFQ는 공급·운임·규제·세금·결제 확인과 증빙 없이는 발행/전환하지 않는다. 기존 stock 의미를 임의 재해석하거나 전 상품을 재고 보유로 확정하지 않았다. 기존 직접 checkout의 실물·공급 정책 확인은 출시 gate다.

## 공개 저장본 검사 범위와 증거

| 입력 | 전체 검사 범위 | 시점·의미 |
|---|---:|---|
| `server/data/public-catalog-snapshot.json.gz` | 5,990행, 고유 내부 ID 5,990개 | 내장 `generatedAt`: **2026-10-12 18:57:30 JST**. 감사 시 약 165시간 경과 |
| `server/data/product-source-0..59.json.gz` | 60개 gzip, 5,990행 | 내장 시각 없음. `server/build-seo-assets.mjs:20`이 공개 snapshot에서 파생. 독립적인 공급처 원본이 아님 |
| `server/data/product-seo-manifest.json.gz` | 5,990행 | 내장 `generatedAt`: **2026-10-19 14:27:06 JST**. SEO 상태의 시점이며 가격·재고·본문의 최신 시점이 아님 |
| `src/data/smily-method/drafts.json` | 22행 | PDF에서 정리한 초안, 22행 모두 `draft`, `orderingEnabled=false` |
| `src/data/products.ts` | 숫자 ID 상품 12개 | 개발 fallback fixture. 운영 카탈로그 수치에서 제외 |
| schema·migration·수집/공급 코드 | 관련 코드 정적 검토 | 실제 DB 적용 여부, 스케줄 실행 여부, 배포 코드와의 일치 여부는 UNKNOWN |

검사 입력별 SHA-256과 source cache 60개 파일의 SHA-256을 [product-data.json](evidence/product-data.json)에 저장했다. cache ID 누락·초과·중복, bucket 오류, 저장된 source hash 오류, snapshot과 source cache의 본문 hash 차이는 모두 **0건**이다. 이는 로컬 산출물의 일관성을 뜻한다.

`scripts/finalize-seo-public-assets.mjs:11`은 과거 snapshot의 `generatedAt`을 유지하면서 최신 SEO 상태 일부를 합성할 수 있다. 따라서 전체 5,990행이 10월 19일에 공급처와 재대조되었다고 해석하지 않는다.

### 판단 경계

- `products.id`는 DB 내부 ID다. 검증된 제조사 SKU 또는 공급처 상품코드로 취급하지 않는다.
- `sd_product_id`는 Superdelivery 상세페이지 ID이며 schema에 고유 인덱스가 있다. 공개 snapshot에는 없으므로 전체 공급처 ID 중복 여부는 UNKNOWN이다.
- JAN/GTIN의 체크디지트 통과는 숫자의 내부 형식만 확인한다. 실제 제조사 할당, 정품 여부, 포장 단위 및 상품 일치는 UNKNOWN이다.
- `PUBLIC_CATALOG_FIELDS`는 도매가·정가·세트 원가·공급처 필드를 제외하고, `publicRowToProduct`는 공개 응답 가격을 0, 세트 목록을 빈 배열로 만든다. **공개 projection의 0·결측·빈 배열을 원본 가격 오류로 세지 않았다. 공개본 가격 검사 건수는 0이며, 위 후속 운영 읽기 검사는 별도다. 실제 계약 가격의 정확성은 여전히 UNKNOWN이다.**
- snapshot에는 `stock` 수치가 있지만 창고 재고인지 공급처 가용량인지, 대체값인지, 현재 예약 가능한 수량인지는 증명할 수 없다. 마스킹·대체·오래된 공개 재고를 원본 재고 오류로 세지 않았다.
- 이미지의 URL 형식과 저장소 내 상대경로 파일 존재만 확인했다. 원격 URL HTTP 호출, 제조사 권리 확인, 이미지와 제품의 시각적 일치 검수는 하지 않았다.

## 전체 검사 결과

| 검사 | 결과 | 해석 |
|---|---:|---|
| 내부 ID 중복·잘못된 ID | 0 / 0 | 로컬 snapshot의 PK 일관성 통과 |
| 이름·영문명·브랜드·대분류·대표 이미지 결측 | 모두 0 | 필드 존재만 확인; 내용 정확성은 별도 |
| 설명 결측 | **23행** | DATA-003. ID: 2, 6–19, 21–26, 28, 29 |
| JAN/GTIN 존재 | 5,761행 | 존재하는 값 모두 체크디지트 통과 |
| JAN/GTIN 결측 | **229행(3.82%)** | DATA-004. JAN이 부여되지 않는 상품인지 확인 후 분류 |
| JAN/GTIN 잘못된 형식·체크디지트 | 0 / 0 | 제조사 진위 검증을 뜻하지 않음 |
| 같은 JAN의 서로 다른 내부 ID | **17그룹, 34행** | DATA-006. 중복 매입처·구성·포장 변형 가능. 삭제/병합 금지 |
| 정규화한 같은 상품명 | **201그룹, 434행** | DATA-007. 동일명 변형 상품 가능. 중복 SKU 확정 불가 |
| 상품 상태 | active 5,986 / inactive 4 | 잘못된 상태 값 0 |
| 영문명 승인 상태 | pending 5,967 / human_approved 22 / review_required 1 | active 여부와 독립적인 이름 작업 상태. 현재 SEO readiness와 별개 |
| 세부 카테고리 결측 | **5,990행** | 현재 projection 전체. 선택 필드이므로 필수 결함으로 집계하지 않음 |
| 대분류 | 17개 사용 / 로컬 taxonomy 밖 0 | 19그룹 중 2그룹에 상품이 없는 것은 오류가 아님 |
| 브랜드 원문 라벨 | 159개 | 기업명·브랜드명 의미가 같은지 전체 수동 검증은 미실시 |
| 브랜드 정규화 후보 | **1그룹, 152행** | DATA-011. `P＆G` 78행 / `P&G` 74행 |
| 대표 이미지 | HTTPS 5,968 / 로컬 상대경로 22 | 누락·잘못된 구문 0 |
| 로컬 이미지 참조 | 고유 43개 / 없는 파일 0 | 대표·갤러리 포함 |
| 구조화된 상품별 배송 중량 | projection에서 0행 | 원본·실측 중량은 UNKNOWN |
| 공개 stock 분포 | 50: 5,452 / 1: 409 / 3: 56 / 2: 48 / 100: 12 / 0: 5 / 10: 4 / 500: 4 | 실제 재고의 정확성 평가에 사용하지 않음 |

대분류별 행 수는 Hair Care 1,159, Oral Care 1,089, Skincare 922, Health Food 697, Body Care 619, Cleansing 415, Beauty Tools 371, Nail 291, Mask Pack 121, Makeup 106, Sun Care 85, Health · Wellness Goods 50, Fragrance 43, Home Living · Appliances 13, Fashion 6, Food 2, Hobby · Fancy 1이다.

번역은 존재 여부만 검사했다. `name_i18n`은 ko/vi/th/id/fil 각 5,990, en/zh 각 5,989, ja/es/fr/de/ru 각 22행이다. 원문 `name`과 각 언어 fallback 정책이 있으므로 언어 키 결측을 번역 오류 수로 단정하지 않는다. 제품 사실·금지 표현·언어 품질 검증은 이번 자동 검사 범위 밖이다.

## 우선 처리할 이슈

| ID | 우선순위·상태 | 확인 사실과 조치 |
|---|---|---|
| DATA-003 | P2, CONFIRMED snapshot 결측 | 설명 23행. 상품 관리자에서 제조사 원문·규격을 대조하여 보완 후보를 만들고, 승인 후 반영. 자동 설명 생성·운영 일괄 수정은 수행하지 않음 |
| DATA-004 | P2, REVIEW | JAN 결측 229행. `not_assigned`, `supplier_confirmation_pending`, `not_applicable`을 구분하고 원문 증빙 저장. 임의 숫자 생성 금지 |
| DATA-006 | P2, REVIEW | 같은 JAN 17그룹. 공급처·발주 단위·케이스 입수·세트 선택·실물 라벨 비교 후 canonical product와 offer 관계를 결정 |
| DATA-007 | P2, REVIEW | 동일명 201그룹. JAN·용량·색상·세트 단위의 차이를 먼저 구조화. 이름만으로 중복 제거 금지 |
| DATA-011 | P2, REVIEW | `P＆G`/`P&G` 표기 분리. canonical brand ID와 alias를 도입하되 기존 이름·URL·거래내역의 참조 보존 |
| DATA-012 | P1, LIMITATION | 오래된 snapshot/최신 SEO manifest 시점 혼합. `content_exported_at`, `availability_checked_at`, `price_checked_at`, `seo_exported_at`을 분리하고 화면에서 예약가능 재고·견적을 현재 서버 데이터로 확인 |
| DATA-013 | P1, CONFIRMED code / live UNKNOWN | SD parser는 `DEFAULT_STOCK=50`을 초기값으로 사용. snapshot의 91.02%가 50이다. 각 50의 실제 출처는 UNKNOWN. 공급처의 ‘재고 있음’을 실제 50개나 창고 재고로 취급하지 않도록 재고 의미를 분리 |
| DATA-014 | P1, CONFIRMED schema / live UNKNOWN | `product_supply.product_id`가 단일 PK여서 상품당 공급처·원가를 하나만 표현. 공급처별 offer, 통화, MOQ, case pack, 리드타임, 유효기간을 별도 관리하도록 확장 |
| DATA-015 | P1, CONFIRMED code / live UNKNOWN | `receivePurchaseOrder()`는 각 입고행을 순서대로 UPDATE한 뒤 PO 상태를 UPDATE한다. 저장 도중 실패하면 일부 행만 바뀔 수 있다. schema의 `qty_received >= 0` 외 주문량 상한·입고 이력·재고원장 연결은 확인하지 못함. 멱등한 단일 DB transaction 기반 입고 RPC와 원장 대사를 제안 |
| DATA-016 | P1, UNKNOWN commerce completeness | 상품별 검증 중량·치수·HS 분류·원산지·수출 제한·MOQ와 공급처 최신 원가는 공개 snapshot으로 확인할 수 없음. 해외 견적 전 필수 확인 필드와 증빙을 등록 |

DATA-006의 전수 대조 목록은 JSON에 있다. 예: JAN `4971710310115` → ID 389/4409, `4987072011508` → 478/1699, `4901080517517` → 2003/2004. 이는 삭제 목록이 아니라 공급처·포장 검토 목록이다.

공개 stock=0이면서 active인 행은 ID 33 한 건이다. 공개 상태·재고 시점이 다를 수 있으므로 주문 가능 오류로 확정하지 않았다. 최신 서버의 구매 검증 결과와 대조할 대상이다.

## 재고·공급 운영 구조

현재 기반은 있다. `suppliers`는 pilot/active/paused, `product_supply`는 상품별 공급처와 세전 매입단가, `purchase_orders`는 판매주문·공급처별 발주, `purchase_order_items`는 단가 snapshot과 수량·입고수량을 저장한다. 내부 WELMES 보유재고는 `is_internal`로 구분한다. 테이블은 admin 전용 RLS로 설계되어 있다. 실제 공급계약, 행 수, 누락 비율, 관리자의 접근권한 적용 상태는 조회하지 않았으므로 UNKNOWN이다.

`generate_purchase_orders`는 공급처 미지정 상품과 내부 보유재고를 발주 생성 대상에서 제외한다. 따라서 ‘발주 0건’과 ‘발주 불필요’를 혼동하지 않도록 주문행마다 `internal_stock`, `purchase_required`, `unmapped_supplier`, `supplier_paused`, `manual_review` 상태를 명시해야 한다. 현재 함수는 공급처 `paused` 상태를 발주 제외 조건으로 사용하지 않는 코드이므로 운영 검토가 필요하다. SMILY 시험 세트는 별도 제외 조건이 있다.

다음 단위로 관리할 것을 제안한다.

1. **상품 master**: 내부 product ID, 검증 JAN/GTIN, 제조사 SKU, variant, 포장단위, 브랜드 ID, 명칭·규격·근거 문서. 식별자에 검증상태·검증자·시각 저장.
2. **공급처 offer**: supplier ID + supplier SKU + product ID, 공급 통화·원가·세금 기준·MOQ·case pack·유효기간·납기·거래 가능 여부. 상품 하나에 복수 offer 허용.
3. **가용성**: supplier availability는 `unknown/in_stock/limited/out_of_stock`, 수량이 확정된 경우에만 numeric quantity와 단위 저장. 공급처 체크 시각과 유효기간 저장. `50` 같은 임의 수량으로 bool을 대체하지 않음.
4. **창고 원장**: warehouse/location/lot/expiry별 on_hand, reserved, damaged, available. 입고·출고·조정·예약·취소를 원장 이벤트로 남기고 합계와 매일 대사.
5. **판매 가능 수량**: 즉시출고와 주문후매입을 구분. 매입 후 출고는 공급처 확인 SLA와 lead time을 표시하고 견적 유효기간을 적용. 거래중지·데이터 만료 시 관리자 예외 큐로 이동.
6. **발주·입고·정산**: 승인된 offer를 주문 시 snapshot으로 고정. 발주/부분입고/차이/파손/취소의 수량을 분리. 입고 transaction과 재고 원장, 공급처 청구·월말정산 간 수량·금액 대사.

SMILY 22개 초안은 모두 카탈로그 JAN과 연결되지만 초안 원가·재고는 22행 모두 null이다. reviewFlags는 중량 누락 12, 이미지 공유 6, 포장 불일치 1, 리뉴얼 전 1, 브랜드/판매명 차이 1이다. 이는 초안의 미확인 필드이며 운영 상품 원가·재고 오류로 합산하지 않는다. `20261025_smily_initial_inventory.sql`은 22개 상품을 50개로 초기화하며 “owner-provided inventory value … not independently audited”라고 명시한다. 실물 확인·입고증빙 여부는 UNKNOWN이다.

## 반복 실행과 검증

```bash
node scripts/audit-product-data.mjs --output docs/audit/evidence/product-data.json
node --test tests/product-data-audit.test.mjs
```

날짜를 고정해 동일 입력을 다시 검사하려면 `--as-of 2026-10-19T07:10:32.120Z`를 사용한다. 다른 로컬 snapshot은 `--snapshot path/to/snapshot.json.gz`로 지정할 수 있다. `--output`이 없으면 stdout에 JSON만 출력한다. output 쓰기는 `docs/audit/evidence/*.json` 하위에만 허용하며 원본 상품 파일을 쓰지 않는다. source cache·manifest는 현재 저장소의 기본 입력과 비교하므로 다른 snapshot 지정 시 차이는 변경 이력일 수도 있다.

새 도구는 네트워크·운영 DB·환경변수/credential 로더를 사용하지 않는다. 오직 명시된 로컬 공개 상품 자료와 관련 configuration을 읽고 product ID와 집계 결과를 저장한다. source body, 고객, 공급처 계좌·연락처 및 credential은 결과에 저장하지 않는다.

변경 전 관련 기존 테스트 23/23 통과. 새 테스트 6/6 통과: GTIN 체크디지트·선행 0 보존, 공개 가격/재고 마스킹의 원본 결함 오판 방지, JAN 중복과 SKU 판정 분리, 필수값/UNKNOWN 구분, URL 구문 검사와 가용성 구분, evidence 밖 쓰기 거부를 검증했다. 최종 합동 실행 **29/29 통과**, 실행 결과는 [product-data-tests.txt](evidence/product-data-tests.txt)에 저장했다. 운영 원가·실물 재고의 진위를 이 테스트로 확인했다는 의미는 아니다.

## 코드 근거

- `server/catalog.mjs:13`, `:137`: 공개 필드 allowlist와 공개 가격 0/세트 빈 배열 처리.
- `server/build-seo-assets.mjs:20`, `server/product-source-cache.mjs:3`: source cache 생성·필드 제한·hash 검증.
- `scripts/finalize-seo-public-assets.mjs:11`: snapshot에 다른 시점의 SEO 상태 합성.
- `scripts/lib/sd-core.mjs:32`, `:665`, `:693`: 기본 재고 50, 첫 JAN 채택, 여러 세트 재고의 최솟값 선택. 세트별 JAN/가용성의 구조화 검토 필요.
- `supabase/migrations/20260912_sd_source.sql:7`: 공급처 페이지 ID 고유 인덱스.
- `supabase/migrations/202609169999_supply_pilot.sql:36`, `:61`: 단일 상품 공급처 매핑·입고 수량 구조.
- `supabase/migrations/20261024_smily_stocked_trial_supply.sql:17`: 현재 저장소의 발주 대상 선택 조건.
- `src/lib/supply.ts:197`: 순차 입고 UPDATE 흐름.
- `supabase/migrations/20261025_smily_initial_inventory.sql:1`: 독립 검증하지 않은 초기 재고 근거.

표의 CONFIRMED는 명시한 로컬 데이터 또는 코드의 관찰을 뜻한다. 운영 DB 적용·현재 상태·공급처 사실까지 확인되었다는 뜻이 아니다.
