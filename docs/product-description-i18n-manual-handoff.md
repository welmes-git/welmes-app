# 상품 설명 수동 번역 인계 문서

기준 시점: 2026-10-01 14:58 (JST)

상품 설명(일본어)을 EN/ZH/KO로 직접 번역해 운영 Supabase에 반영하는 작업의 인계 문서입니다. AI API는 호출하지 않고, 번역문을 사람이(또는 세션의 AI가) 작성해 기존 검증·쓰기 경로(`validateTranslations` → enqueue/claim/complete RPC)로만 반영합니다.

## GPT 6 Luna로 이어서 진행 — 2026-10-01 (JST)

사용자 요청에 따라 남은 설명을 GPT 6 Luna로 번역하고 있습니다. Codex 로컬 자동화 `welmes`가 매시간 다음 미완료 파일을 확인하도록 활성 상태입니다. 예약 작업에는 맥과 Codex 데스크톱 앱이 켜져 있어야 합니다. 모델 사용량 제한으로 한 실행이 멈추면 다음 예약 실행이 이어서 확인합니다. 수동 번역 결과는 AI API 없이 작성하고 기존 검증·쓰기 경로로 반영합니다.



## seg-177 완료 — 2026-10-01 JST

`seg-177.src.tsv`의 원문 53개를 GPT-6 Luna로 EN/ZH/KO 번역했습니다. 가드 수정 후 importer 최종 `stored=53`, `rejected=0`(TM 10,904개)입니다. 원문 TSV는 그대로 두었습니다. 고정 apply 목록 43개 중 42개가 `auto_approved` 및 세 언어 값을 갖고, 1개는 다음 세그먼트가 없어 pending입니다. 실제 scoped apply 결과는 `published=42`, `blocked=1`, errors 0입니다.

스냅샷 한계: `seg-177-before.json`이 after 스냅샷과 byte-identical이며 둘 다 적용 후 상태(42 auto_approved, 1 pending)를 보여 사전 비교 기준으로 유효하지 않습니다. 이전 `seg-177-ready-before-snapshot.json`은 빈 설명 23개만 포함합니다. 따라서 이번 43개 적용분의 일본어 설명, status, `name_i18n`, 수동 잠금 보호 필드 before/after 차이는 확인되지 않았습니다. 결과는 상세 기록 `scripts/.i18n/desc/run-20261001-seg177.json`에 보수적으로 기록했습니다.

사후 운영 DB 재조회: 상품 5,968개(active 229, inactive 5,739), `auto_approved=5,332`, `pending=487`, `review_required=149`; 승인된 5,332개 모두 EN/ZH/KO 존재. pending status는 ready 23, blocked 464입니다. 다음 원문은 `seg-178.src.tsv`입니다.

## seg-179 완료 — 2026-10-01 JST

기존 `seg-179.src.tsv` 29개(23 text, 6 ing)를 GPT-6 Luna로 EN/ZH/KO 번역했습니다. 별도 AI API 없이 `gen/r179.py`를 사용했으며 importer 2회 후 `stored=29`, `rejected=0`(TM 10,959개)입니다. 원문 TSV는 그대로 유지했고 가나는 0개, 한글 누락은 0개입니다.

저장된 exact candidate 23개와 before snapshot에서 시작해 exact IDs만 apply했습니다. 결과 `targets=23`, `ready=23`, `published=0`, `skipped=23`, `errors=0`; 모두 빈 설명이라 정상 skip입니다. after snapshot은 동일 ID 집합이며 보호 필드 diff 0, locale 누락 0입니다.

seg-173 저장 ID 목록 재시도는 두 차례 실행됐습니다. 1차 실제 CLI 보고 `targets=448`, `ready=12`, `blocked=436`, `published=5`, `errors=7`; 후속 동일 ID 재실행은 `targets=436`, `ready=0`, `blocked=436`, `published=0`, `errors=0`입니다. 재시도 후 집계는 상품 5,968개, `auto_approved=5,360`, `pending=459`, `review_required=149`; pending status `ready=23`, `blocked=436`입니다. 전체 승인 행 EN/ZH/KO 완전성은 기존 status 경로로 유지됩니다. 해시와 상세 보고서는 `scripts/.i18n/desc/run-20261001-seg179.json`입니다. 다음 파일 `seg-180.src.tsv`입니다.

## seg-180 완료 — 2026-10-01 JST

보존된 `seg-180.src.tsv` 39개(22 text, 17 ing)를 GPT-6 Luna로 EN/ZH/KO 번역했습니다. 별도 AI API 없이 생성했고 importer 6회 후 최종 `stored=39`, `rejected=0`(TM 10,998개)입니다. 원문 TSV는 보존했습니다. 숫자/단위/카운터 guard를 수정했고 가나 0개, 한글 누락 0개입니다.

고정 candidate 23개와 before/after snapshot을 보존했습니다. 해당 exact IDs에 apply한 결과 `targets=23`, `published=0`, `skipped=23`, `errors=0`; 모두 빈 설명 행입니다. snapshot ID 집합 일치, 보호 필드 차이 0, locale 누락 0입니다.

seg-173 saved IDs 재시도 결과 `targets=436`, `ready=60`, `blocked=376`, `published=60`, `errors=0`입니다. 현재 aggregate는 상품 5,968개, `auto_approved=5,420`, `pending=399`, `review_required=149`; pending `ready=23`, `blocked=376`입니다. 상세/해시는 `scripts/.i18n/desc/run-20261001-seg180.json`. 다음 파일 `seg-181.src.tsv`입니다.

## seg-181 완료 — 2026-10-01 JST

보존 원문 71개(36 text, 35 ing)를 GPT-6 Luna로 수동 번역했습니다. TM 재사용, 별도 AI API 없음. importer 2회 후 `stored=71`, `rejected=0`(TM 11,069개). 숫자, 성분 fragment/order를 보존했고 가나 0개, KO 한글 누락 0개입니다.

exact candidate 23개 apply 결과 `published=0`, `skipped=23`, `errors=0`(모두 빈 설명). before/after ID set 일치, 보호 필드 diff 0입니다. seg-173 retry 결과 `targets=376`, `ready=53`, `blocked=323`, `published=53`, `errors=0`. Aggregate: 5,968 products, `auto_approved=5,473`, `pending=346`, `review_required=149`; pending ready 23 / blocked 323. 상세/해시는 `scripts/.i18n/desc/run-20261001-seg181.json`. 다음 `seg-182.src.tsv`.

### Segments 182–183 completed; seg-184 prepared — 2026-10-01 JST

Segments 182 and 183 are completed below. Seg-184 source already exists (97 rows; 41 text, 56 ing); exact candidate IDs and before snapshot have been captured in `seg-184-candidate-ids.json` and `seg-184-before.json`. Resume by translating `seg-184.src.tsv`; preserve all source files and exact candidate/before inputs.

## seg-182 완료 — 2026-10-01 JST

보존된 `seg-182.src.tsv` 81개(34 text, 47 ing)를 EN/ZH/KO로 수동 번역했습니다. 별도 AI API 호출 없이 기존 TM을 재사용했고, importer 10회 시도 후 최종 `stored=81`, `rejected=0`(TM 11,150개)입니다. 가나 0개, KO 한글 누락 0개입니다. 보존 source/candidate/before 파일은 수정하지 않았습니다.

저장 exact candidate 23개 apply 결과 `targets=23`, `ready=23`, `published=0`, `skipped=23`, `errors=0`; 모두 빈 설명으로 정상 skip되었습니다. before/after ID set 일치, 보호 필드 diff 0, 후보는 전부 pending으로 유지됐습니다. 운영 전체는 상품 5,968개(active 229, inactive 5,739), `auto_approved=5,506`, `pending=313`, `review_required=149`; 승인된 전체 행 EN/ZH/KO 존재 확인. seg-173 재시도 실제 결과 `targets=320`, `ready=30`, `blocked=290`, `published=30`, errors 0. 상세 기록 및 해시는 `scripts/.i18n/desc/run-20261001-seg182.json`; 재시도 after snapshot은 `seg-173-after-seg182.json`입니다. 다음 원문 `seg-183.src.tsv`입니다.

## seg-183 완료 — 2026-10-01 JST

보존된 `seg-183.src.tsv` 66개(23 text, 43 ing)를 EN/ZH/KO로 번역했습니다. 별도 AI API 없이 수동 번역했고 importer 2회 후 최종 `stored=66`, `rejected=0`(TM 11,216개)입니다. 가나 0개, KO 한글 누락 0개입니다.

저장 exact candidate 23개 apply 결과 `published=0`, `skipped=23`, errors 0; 모두 빈 설명입니다. before/after ID set 일치, 보호 필드 diff 0입니다. seg-173 retry 실제 결과 `targets=290`, `ready=28`, `blocked=262`, `published=28`, errors 0. Aggregate: 상품 5,968개, `auto_approved=5,534`, `pending=285`, `review_required=149`; pending ready 23 / blocked 262이며 승인된 행 EN/ZH/KO 완전성 확인. 상세/해시는 `scripts/.i18n/desc/run-20261001-seg183.json`; 다음 원문 `seg-184.src.tsv`입니다.

## seg-184 완료 — 2026-10-01 JST

보존 원문 97개(41 text, 56 ing)를 GPT-6 Luna로 EN/ZH/KO 번역했습니다. 별도 AI API 없이 기존 TM을 재사용했고 importer 3회 후 최종 `stored=97`, `rejected=0`(TM 11,313개)입니다. 정확한 수치·단위 및 원문 순서를 유지했으며 가나 0개, 한글 누락 0개입니다. 원문 TSV, 고정 candidate, 고정 before snapshot은 수정하지 않았습니다.

저장 exact candidate 23개 apply 실제 결과 `targets=23`, `ready=23`, `published=0`, `skipped=23`, `errors=0`; 설명이 빈 행이라 정상 skip됐습니다. before/after exact ID set 일치, 후보 status pending 23, 보호 필드 diff 0입니다. 승인된 전체 행 EN/ZH/KO 완전성은 각 5,574개입니다.

seg-173 exact saved IDs retry 실제 결과 `targets=262`, `ready=40`, `blocked=222`, `published=40`, `errors=0`. 이후 aggregate는 상품 5,968개(active 229, inactive 5,739), `auto_approved=5,574`, `pending=245`, `review_required=149`; pending `ready=23`, `blocked=222`입니다. seg-173 before/after ID set 일치 및 보호 필드 diff 0입니다. 상세/해시는 `scripts/.i18n/desc/run-20261001-seg184.json`; 다음 원문 `seg-185.src.tsv`입니다.

## seg-185 완료 — 2026-10-01 JST

보존된 원문 78개(정정: 준비 메모의 74개 수는 실제 TSV와 달랐음)를 EN/ZH/KO로 번역했습니다. 별도 AI API 없이 GPT-6 Luna로 작성하고 기존 TM을 재사용했습니다. importer 4회 후 최종 `stored=78`, `rejected=0`(TM 11,391개)입니다. 숫자·단위·카운터·원문 순서를 보존했고 가나 0개, KO 한글 누락 0개입니다. 원문, 후보 ID, before snapshot은 그대로 보존했습니다.

저장된 exact candidate 23개 apply 결과 `targets=23`, `published=0`, `skipped=23`, `errors=0`; 모두 설명이 비어 정상 skip됐습니다. before/after exact ID set 일치, 보호 필드 diff 0, 모두 pending이며 locale 누락 0입니다.

seg-173 exact saved IDs 재시도 실제 결과 `targets=222`, `ready=48`, `blocked=174`, `published=48`, `errors=0`. before/after ID set 일치 및 보호 필드 diff 0입니다. Aggregate: 상품 5,968개(active 229, inactive 5,739), `auto_approved=5,622`, `pending=197`, `review_required=149`; pending ready 23 / blocked 174. 승인된 전체 행 EN/ZH/KO 완전성 확인. 상세와 해시는 `scripts/.i18n/desc/run-20261001-seg185.json`; 다음 `seg-186.src.tsv`입니다.

## seg-186 완료 — 2026-10-01 JST

보존 원문 54개를 EN/ZH/KO로 수동 번역하고 기존 TM을 재사용했습니다. importer 3회 후 `stored=54`, `rejected=0`(TM 11,445개)입니다. 숫자·단위 및 문장부호를 지켰고 가나 0개, KO 한글 누락 0개입니다. source/candidate/before 파일을 보존했습니다.

exact candidate 23개 apply는 빈 설명으로 `published=0`, `skipped=23`, errors 0입니다. before/after ID set 일치, 보호 필드 diff 0, 후보 pending 23개, locale 누락 0입니다. seg-173 retry 실제 결과 `targets=174`, `ready=27`, `blocked=147`, `published=27`, errors 0; snapshot IDs 일치 및 보호 diff 0입니다. Aggregate: 5,968 products, `auto_approved=5,649`, `pending=170`, `review_required=149`; 승인된 전체 행 EN/ZH/KO 완전성 확인. 상세/해시는 `scripts/.i18n/desc/run-20261001-seg186.json`; 다음은 `seg-187.src.tsv`입니다.

## seg-187 완료 — 2026-10-01 JST

보존 원문 23개를 EN/ZH/KO로 번역하고 TM을 재사용했습니다. importer 2회 후 `stored=23`, `rejected=0`(TM 11,468개); 가나 0개, 한글 누락 0개입니다. 저장 candidate 23개는 설명이 비어 모두 skip(`published=0`, errors 0). before/after IDs 일치, 보호 필드 차이 0, locales complete입니다.

seg-173 retry: `targets=147`, `ready=22`, `blocked=125`, `published=22`, errors 0; before/after ID set 일치 및 protected diffs 0. Aggregate: 5,968 products, `auto_approved=5,671`, `pending=148`, `review_required=149`; 승인 locale 완전성 확인. 상세/해시는 `scripts/.i18n/desc/run-20261001-seg187.json`; 다음 `seg-188.src.tsv`입니다.

## seg-188 완료 — 2026-10-01 JST

보존 원문 72개를 EN/ZH/KO로 수동 번역했습니다. TM 재사용, importer 2회 후 `stored=72`, `rejected=0`(TM 11,540개). 숫자/단위/순서 보존, 가나 0, KO 한글 누락 0. Exact candidate 23개는 빈 설명으로 전부 skip (`published=0`, errors 0); exact snapshot IDs 및 보호 필드 diff 0입니다.

seg-173 retry 실제 결과 `targets=125`, `ready=45`, `blocked=80`, `published=45`, errors 0; ID sets 일치 및 보호 diff 0. Aggregate 5,968 products, `auto_approved=5,716`, `pending=103`, `review_required=149`; 승인 locale 완전성 확인. 상세/해시는 `scripts/.i18n/desc/run-20261001-seg188.json`; 다음 `seg-189.src.tsv`입니다.

## seg-189 완료 — 2026-10-01 JST

보존 원문 75개를 EN/ZH/KO로 수동 번역했습니다. importer 최종 `stored=75`, `rejected=0`(TM 11,615개). 가나 및 KO 한글 누락 0개입니다. exact candidate 23개 apply는 빈 설명으로 모두 skip; before/after IDs 일치, protected diffs 0, 후보 pending 23, locale 누락 0.

seg-173 exact-ID retry의 실제 첫 결과는 `targets=76`, `ready=41`, `blocked=35`, `published=9`, `errors=32`(claim되지 않은 run 32개)였습니다. 추가 동일-ID 재시도 결과 `targets=35`, `ready=0`, `blocked=35`, `published=0`, `errors=0`. before/after snapshot의 627개 ID set 일치 및 보호 필드 diff 0입니다. Aggregate 5,968 products, `auto_approved=5,761`, `pending=58`, `review_required=149`; 승인 locale 완전성 확인. 상세/해시는 `scripts/.i18n/desc/run-20261001-seg189.json`; 다음 `seg-190.src.tsv`입니다.

## seg-190 완료 — 2026-10-01 JST

보존 원문 35개를 EN/ZH/KO로 번역했습니다. importer 3회 후 `stored=35`, `rejected=0`(TM 11,650개)입니다. 가나 및 KO 한글 누락 0개입니다. exact candidate 23개는 빈 설명으로 모두 skip(`published=0`, errors 0); before/after ID set 일치, protected diffs 0, 후보 pending 23개 및 locale 누락 0입니다.

seg-173 exact saved IDs 최종 재시도는 `targets=0`, 나머지 지표 0이며, 저장된 627개 ID는 최종 모두 `auto_approved`입니다. seg-173 before/after ID sets 일치, 보호 필드 차이 0. Aggregate: 5,968 products(active 229, inactive 5,739), `auto_approved=5,796`, `pending=23`, `review_required=149`; pending ready 23 / blocked 0. 모든 승인 행 EN/ZH/KO 완전성 확인. 해시 및 기록은 `scripts/.i18n/desc/run-20261001-seg190.json`입니다.

요청된 seg-185–seg-190 범위를 완료했습니다. 현재 저장소에 준비된 다음 source TSV(seg-191)는 없습니다. 다음 원문 준비 후 이어서 진행합니다.

## seg-188–190 완료 및 자동화 정지 — 2026-10-01 JST

GPT-6 Luna로 별도 AI API 없이 기존 source 파일 188–190을 이어서 처리했습니다. source 파일 번호/내용은 보존했습니다.

- `seg-188`: 72개 저장, rejected 0, TM 11,540. 저장된 23개 고정 후보는 빈 설명이라 `published=0`, `skipped=23`, 오류 0. 보호 필드 차이 0.
- `seg-189`: 75개 저장, rejected 0, TM 11,615. apply 대상 ready 68개 exact ID snapshot 후 적용. CLI는 published 36, skipped 23, `not claimed` 오류 9를 보고했지만, 사후 exact ID snapshot은 비어 있지 않은 45개 모두 auto-approved임을 확인했습니다. 보호 필드 차이 0. 최종 상태 기준 실제 적용 45개.
- `seg-190`: 35개 저장, rejected 0, TM 11,650. ready 58개 exact ID snapshot 후 적용해 35개 auto-approved, 23개 빈 설명 skip, 오류 0. 보호 필드 차이 0.
- 세 파일 모두 import 가드 통과: 일본어 가나 0, 한국어 한글 누락 0. 파일별 상세/해시/스냅샷은 `scripts/.i18n/desc/run-20261001-seg188.json`, `run-20261001-seg189.json`, `run-20261001-seg190.json` 및 함께 저장된 `seg-188/189/190-before.json`, `-after.json`을 참조하세요.

사후 운영 DB 조회: 5,968개 상품(active 229, inactive 5,739), auto_approved 5,796, pending 23, review_required 149. 승인된 모든 5,796개에 EN/ZH/KO가 존재하고 누락은 0입니다. 잔여 pending 23개는 모두 일본어 설명이 비어 있으며 blocked 0; review_required 중 원문 설명 없음은 0입니다. 이름, 일본어 원문, 상태, manual lock 변경 없음. 처리 가능한 pending 설명을 모두 마쳐 반복 자동화 `welmes`를 PAUSED로 전환했습니다. 실행 소요 약 24분. 다음 미번역 source 파일 없음.


## 전체 작업 완료 — 2026-10-01 14:58 JST

기존 `seg-001.src.tsv`부터 `seg-190.src.tsv`까지 원문 번호를 유지한 채 처리했습니다. 마지막 seg-190 importer는 `stored=35`, `rejected=0`(TM 11,650개)입니다. 승인된 5,796개 상품 설명은 EN/ZH/KO 모두 값이 있습니다.

마지막 운영 DB 조회는 상품 5,968개(active 229, inactive 5,739), `auto_approved=5,796`, `pending=23`, `review_required=149`입니다. 남은 23개 pending은 모두 일본어 설명 원문이 빈 상품으로 번역할 내용이 없습니다. `review_required` 149개 중 원문 없음은 0개이며, 이 review 상태는 이번 번역 절차에서 변경하지 않았습니다. 추가 `seg-191.src.tsv`도 현재 없습니다.

seg-173에서 시작한 고정 candidate 627개도 seg-190까지 반복 적용해 모두 `auto_approved`됐습니다. 완료 기록은 `scripts/.i18n/desc/run-20261001-seg190.json`이며 각 세그먼트의 run JSON에 TM, import, apply, DB 집계와 이어받기 정보가 있습니다. 번역할 원문이 남지 않아 이 반복 작업은 정지합니다.


## 최종 잔여 항목 감사 — 2026-10-01 JST

전체 export/status 재검사에서 미번역 고유 세그먼트는 0개(`todo={}`), pending은 23개 모두 ready지만 실제 Supabase `description`이 빈 행으로 확인됐습니다. 요청 규칙에 따라 빈 설명은 번역에서 제외하며, `review_required` 149개는 자동 변경하지 않았습니다. 따라서 설명이 있는 처리 가능 pending은 0개입니다. 최종 집계는 상품 5,968개, `auto_approved=5,796`, `pending=23`(모두 빈 설명), `review_required=149`입니다.

감사 중 기존 `export` 구현이 과거 `.src.tsv` 파일을 삭제하는 동작을 실행한 사실을 발견했습니다. 번역 JSON과 `segments.json`의 일본어 원문/종류로 seg-001–seg-190 원문 TSV 190개(10,311행)를 복원했습니다. seg-187–seg-189 복원본은 원문 행 순서를 확인할 수 없어 원래 source SHA-256과 일치하지 않습니다; 번역 JSON/TM은 유지되며 importer 처리 내용이나 DB 결과에는 영향이 없습니다. 재발 방지를 위해 export의 일괄 삭제 코드를 제거했습니다.
