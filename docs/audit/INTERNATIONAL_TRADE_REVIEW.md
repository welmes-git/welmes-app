# 국제무역·배송·통관 운영 검토

**최신 후속: 2026-10-26.** 공급 관찰/복수offer/MOQ·부분출하/배송/반품·상품/목적국 검토·거래 지표를15~18에 추가했다. [27절별 현재 진행](PROGRESS_2026-10-26.md), [최신 검증](evidence/2026-10-26/validation-summary.json), [남은 실행과 의존성](REMAINING_ACTIONS_2026-10-26.md)을 현재 판정으로 사용한다. 아래의 이전 날짜 발견·수치는 당시 기록이다. 운영 적용/실제 사업 사실 검증은 미완료다.


## 2026-10-25 최신 판정

이번후속은계정·결제·운영확인·성능코드보완이며확정무역/법률조건은변경하지않았다. 실제국가별규제·HS/원산지/중량·운임/보험/수입책임증빙은여전히필요하다. [27개절별 진행표](PROGRESS_2026-10-25.md). 아래의10/19수치·발견상태는당시기록이며현재미완료판정은오늘진행표와등록부를기준으로한다.

검토일: **2026-10-19 (Asia/Tokyo)**. 소스에 존재하는 로직, 공식기관 공개자료, 확인이 필요한 정책을 구분한다. 아래 국가별 항목은 법률 의견·수입 허용 판정이 아니다. 상품 성분·표시·용도·제조소·수입주체·시행일·운송사 인수조건에 따라 달라지므로 실제 견적·출하 전에 현지 수입자, 통관사, 세무사 또는 규제 전문가 확인이 필요하다. 사이트 약관·확정 상업조건·세율·운송계약을 변경하지 않았다.

## 후속 구현: 확정 조건과 무역서류

`20261107_commercial_rfq.sql`은 운임·세금이0이어도 명시 확인과 증빙을 요구한다. Incoterm/version2020/named_place/exporter/importer/payment_method=bank_transfer/payment_terms/lead_time/import_duties_responsibility/insurance_terms를 관리자가 확정하고 바이어가 해당 개정을 수락해야 주문 전환이 된다. 실제 책임을 코드가 자동 추정하지 않는다. 현재 RFQ의 결제 범위는 JPY 은행 대기 주문이며 PayPal로 임의 전환하지 않는다. 기존 직접 checkout의 운임·기본조건을 새 합의로 간주하지 않는다.

`20261110_trade_documents.sql`, `src/pages/TradeDocuments.tsx`는 수락 견적 원본으로 proforma/commercial invoice/packing list 초안을 만든다. HS 코드·원산지·순/총중량·carton·당사자·증빙 미확정은 발행 차단하며 issued 개정은 불변, 바이어는 자신의 issued 문서만 읽는다. [SQL/브라우저 근거](B2B_WORKFLOW_AUDIT.md). 입력이 존재한다는 것은 법적 적격성이나 상품 사실의 진위를 인증하는 것이 아니다. 세관가치·목적국 규제·수출증빙·실제 운송사 수락은 아래 공식 자료와 전문가/운영자 확인 대상으로 남는다. 운영 서류나 고객 주문을 생성하지 않았다.

## 현재 구현과 운영 사실의 경계

| 항목 | 실제 소스 근거 | 판단 |
|---|---|---|
| 판매회사 | Footer/BuyingGuide/법률초안의 Welmes株式会社 | 공개 표시를 확인했으며 등기·수출실적을 검증한 것은 아님 |
| Exporter/Importer of Record | 주소와 member 국가·ship_to_country만 존재 | 주문별 EOR/IOR 법인·등록·담당자·통관대리인 필드 MISSING. 일본 판매자=확정 EOR, 해외회원=적격 IOR로 가정 금지 |
| Incoterms | `_price_order_before_smily`는 DAP 반환, wrapper가 유지; order.incoterms 저장 | source PARTIAL. version·named place·위험/비용·보험 약정 부족 |
| FCA | orders_incoterms_check는 EXW/FOB/CIF/DAP/DDP만 허용 | **FCA NOT_IMPLEMENTED**. 다수 운송모드에서 검토 후보이나 현 계약을 변경하지 않음 |
| 운송방법·운송사 | FAQ의 EMS/DHL/FedEx 주장, 관리자 carrier/tracking 입력 | 운송사 API·계약·요율·국가별 인수확약을 확인하지 못함 |
| 운임 | `_price_order_before_smily`의 `v_shipping := 0`, 최신 wrapper도 이를 사용 | 무료배송이 아님. 소스 주석은 별도 청구를 설명하지만 실제 청구·합의 프로세스는 미검증 |
| 배송국가 | `src/config/countries.ts` 주소용 국가목록 | 국가 목록이 물류서비스·수입허용 목록을 대신할 수 없음 |
| 세금 | tax_rules seed JP10%, 그 외 export_exempt0%; 주문시 tax snapshot | 계산방식만 확인. 일본 국내 상품별 세율·면세요건·증빙·수입국세금의 정확성은 별도 검토 |
| 무역서류 | OrderPrint의 주문기록·상품 snapshot, PO 공급문서 | commercial invoice/proforma/packing list 공식 생성·승인·보관 흐름 MISSING |
| 위험물·수입제한 | Product에 stock/status/set/설명 위주 | 구조화 HS·원산지·SDS/UN/위험물등급·성분 검토·목적국 규제상태 MISSING |
| 반품·지연책임 | FAQ 7일 안내, terms 초안은 개별조건 확인을 요구 | 확정 정책 아님. 운송중 손상·수입불허·반송비·폐기·보험청구 시 책임 불명 |

### 국제무역 10문항

| # / 질문 | 답변·근거 | 우선 개선·확인 |
|---|---|---|
| 1 수입 책임을 이해하는가? | PARTIAL. checkout dutiesNote와 약관초안에 바이어 수입부담 안내가 있지만 IOR를 특정·확인하지 않음 | 주문별 적격 IOR·허가·책임·연락처와 별도 동의, TRADE-003/004 |
| 2 국가별 구매 제한 필요? | 필요성을 SKU별 검토해야 함. 현재 SKU×국가 eligibility가 없음 | “운송가능”과 “수입/판매가능” 분리, 미확인=보류; 임의 허용값 금지 |
| 3 배송 가능 국가 설정? | 주소선택 목록은 존재, 운송사·상품종류·mode·postcode 기반 serviceability 없음 | 실제 계약 범위 검증 후 enable, 임의 50+ 국가 확정 금지 |
| 4 운임 전 오확정 위험? | 있음. 서버 운임0인데 주문·결제 경로가 진행되고 안내문은 total에 국제운임 포함이라고 함 | 견적확정시점·가격동의·계약성립·결제시점 결정, TRADE-002 |
| 5 서류 데이터 충분? | 부족. 상품·금액·주소 snapshot 일부는 있으나 HS/원산지/순·총중량/박스·EOR/IOR/서류번호·revision 없음 | 검증된 공급자료와 포장실측 후 invoice/packing source-of-truth |
| 6 위험물·항공 제한 구별? | MISSING. 설명 텍스트만으로 위험물 판정 안 됨 | SDS/성분·제조사 분류·포워더 확인·운송사 수락 기록, TRADE-004 |
| 7 규제검토 상품 식별? | MISSING. 카테고리가 현지 규제제품 분류와 같지 않음 | 화장품/식품/건강보조제/의약품 등 국가별 검토·출처·만료 상태 |
| 8 방법별 처리 차이? | tracking carrier 정도만 존재, air/sea/courier별 문서·포장·위험물 gate 없음 | shipment별 mode/service/route·인수조건·문서 checklist |
| 9 통관지연/반송 책임? | PARTIAL. 약관초안만으로 확정하지 못함 | 원인·비용·보관/폐기·보험청구·회수와 사전동의 정책, 전문가 확인 |
| 10 운임 확정 단계? | 현재 자동견적은 운임0, FAQ는 주문 후 account manager 확인을 안내 | 추천 검토안: 수량·실측·적격성 확인 후 견적수락/주문승인·최종결제 전에 확정. 선결제가 있다면 사전고지·부족금·미승인환불 절차 별도 합의 |

## Incoterms 검토

ICC는 규칙명뿐 아니라 **판과 구체적인 지정 장소/지점**을 계약에 포함하고, 비용·위험·업무를 나누어 다루도록 설명한다. Incoterms 자체는 완전한 매매계약이나 소유권·대금지급·분쟁해결 조건을 대신하지 않는다. [ICC 공식 설명](https://library.iccwbo.org/clp/clp-incoterms-qa-2020.htm?AGENT=ICC_FIN) (검토 2026-10-19).

| 후보 | 거래 설계에서 검토할 의미 | WELMES 확인 사항 |
|---|---|---|
| FCA [지정 장소] Incoterms® 2020 | 매수인이 지정한 운송인에 약정 지점에서 인도하는 구조; 이후 주운송·위험 부담 구별 | 수출통관/상차·일본 내 반입·위험이전의 정확한 지점, 바이어 forwarder, 출고증빙. 현재 DB 허용조건에 없음 |
| DAP [지정 목적지] Incoterms® 2020 | 목적지까지의 운송과 도착 인도를 전제로 검토; 수입통관·하역과 비용분담을 별도 확인 | 실제 목적지·운송구간·수입자·현지세·보험·반송·운임청구 확인. 현재 “DAP” 문자열만으로 부족 |
| EXW | 바이어가 일본 출고지 인수 이후 수행할 수 있는지 확인 | 일본 비거주 바이어의 수출통관·상차·면세증빙 문제를 검토해야 하며 기본값으로 삼지 않음 |
| FOB/CIF | 해상·내수로 운송에 맞는 조건인지 검토 | air/courier 배송을 단순 FOB/CIF로 표시하지 않음. 선적항·목적항·선적/보험 책임·증빙 구분 |

위 의미는 규칙 선택을 위한 검토 요약이며 WELMES에 적용된 확정 계약이 아니다. [ICC Incoterms® 2020 안내](https://iccwbo.org/business-solutions/incoterms-rules/incoterms-2020/), [ICC 규칙 원문 자료](https://library.iccwbo.org/content/tfb/BOOKS/BK_0049/BK_0049_05_RulesSea.htm?AGENT=ICC_HQ) (검토 2026-10-19). 실제 합의는 전문가 검토 후 주문 스냅샷으로 보존한다. 과거 주문을 임의의 version/named place로 backfill하지 않는다.

## 국가·제품 유형별 공식자료 확인표

모든 URL 검토일은 **2026-10-19**다. 공개 페이지가 오래되었거나 영문 번역인 경우 현행 원문·시행일·세부 공고를 실제 수입 시점에 다시 확인해야 한다. 아래는 확인할 서류와 질문이며, 특정 SKU의 적법성·인증·수입가능을 승인하는 표가 아니다.

| 국가·유형 | 공식 근거·관찰 | 주문 전에 확인할 사항 |
|---|---|---|
| 일본 수출통관 | Japan Customs는 수출신고에 물품·수량·가격·invoice 및 다른 법령상 필요허가 자료를 설명한다. [Export Procedures](https://www.customs.go.jp/english/summary/export.htm), [신고 기재 안내](https://www.customs.go.jp/english/c-answer_e/extsukan/5010_e.htm) | 실제 EOR·통관대리인, 품목분류/HS·수량/가격·서류 일치, 적용되는 타법령·허가, 수출허가증과 배송증빙 |
| 일본 소비세·수출면세 | NTA No.6551은 수출거래와 증빙보관을 설명한다. 현 안내에는 2026-10-01 이후 현금 또는 거래상대 지급임이 명확하지 않은 수취방식 관련 추가 증빙 조건도 있다. [NTA No.6551](https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6551.htm) | 해외주소만으로 자동 면세를 확정하지 말 것. 실제 수출형태·영수/입금주체·소유/운송·증빙연계·보관을 세무사와 검토. 현재 일률 JP10%도 국내 식품 등 유형별 검토 필요 |
| 한국 화장품 | MFDS 공식 화장품책임판매업 등록 안내가 존재한다. [MFDS 등록안내](https://www.mfds.go.kr/brd/m_1181/view.do?seq=10) | 수입·판매주체의 등록/책임판매관리, 제품 분류·기능성 해당성·성분·한글표시·품질자료. 일본에서 화장품이어도 한국 분류/절차를 자동 승인하지 않음 |
| 한국 식품·건강식품 | 수입식품정보마루는 실제 제조·가공 해외제조업소의 수입신고 전 등록 안내를 제공한다. [MFDS 해외제조업소 안내](https://impfood.mfds.go.kr/CFAAA01F01/%3FcvaaClsNo%3D1471000999101), [수입식품안전관리 특별법 영문 자료](https://www.mfds.go.kr/files/upload/eng/3_Special%20Act%20on%20Imported%20Food%20Safety%20Control.pdf) | 건강기능식품/일반식품/의약품 경계·원료허용·영업등록·제조소·수입신고·검사·한글표시·효능광고. 일본 supplement 명칭이 한국 건강기능식품 허가 증거가 아님 |
| 대만 화장품 | TFDA PIF 규정은 제품·제조소·수입자·notification·성분·라벨·안전자료 등 항목을 제시한다. [TFDA PIF 규정](https://www.fda.gov.tw/ENG/lawContent.aspx?cid=5062&id=3184) | 현행 단계별 적용대상·시행일, responsible importer/notification·PIF·안전평가·중문표시·제조사 자료 제공권. 현재 페이지 영문 개정일(2022)만으로 2026 전체 절차를 확정하지 않음 |
| 대만 식품·보충제 | TFDA의 수입식품 검사 규정은 신청서·제품정보·수입신고자료와 검사 후 허가 절차를 설명한다. [TFDA 수입식품 검사 규정](https://www.fda.gov.tw/ENG/lawContent.aspx?cid=5094&id=3068) | 일반식품/건강식품 등 분류, 원료·첨가물·중문라벨·검사·수입자·효능표현. 개인용 면제 안내를 도매상업 수입에 적용하지 않음 |
| 필리핀 화장품 | FDA 공식 CPN 발급 안내는 유효한 LTO의 cosmetics distributor-importer 등 활동과 신청 자료를 명시한다. [Philippine FDA CPN 안내](https://www.fda.gov.ph/wp-content/uploads/2025/09/1.-Issuance-of-Cosmetic-Product-Notification.pdf) | 현지 적격업체/LTO 활동·CPN·제품표시·성분·안전자료·제품변경·추가 요구자료, 실제 유효번호와 SKU 연결 |
| 필리핀 식품·food supplements | FDA는 관련 업체 LTO 절차와 제품등록 CPR 자료를 제공한다. [FDA LTO Circular 2021-012](https://www.fda.gov.ph/wp-content/uploads/2021/06/FDA-Circular-No.-2021-012.pdf), [FDA CPR 자료](https://www.fda.gov.ph/wp-content/uploads/2023/06/InitialRenewal-Data-Capture-RegularAmendment-Data-Capture-Re-Application-Data-Capture-pg-8-117.pdf) | 제품 분류·현지 LTO·제품별 CPR/표시·성분·시험·광고, 최신 circular·면제 여부 재확인. CPN과 CPR을 같은 인증으로 처리하지 않음 |
| 싱가포르 화장품 | HSA는 공급 전 cosmetic product notification 및 ASEAN Cosmetic Directive에 맞는 규제를 안내한다. [HSA Cosmetics](https://www.hsa.gov.sg/cosmetic-products/) | 현지 신고주체·제품분류·ingredient restriction·라벨·PIF·신고의 유효성. notification을 정부 품질보증으로 광고하지 않음 |
| 싱가포르 health supplements | HSA overview는 일반 health supplement의 사전 제품승인/수입·제조·판매 licensing과 voluntary notification을 구분하고 dealer의 안전·품질 책임을 설명한다. [HSA HS overview](https://www.hsa.gov.sg/health-supplements/overview/), [자발적 신고](https://www.hsa.gov.sg/vns) | 정확한 분류·성분·오염물·라벨·효능표현·보관자료. 모든 supplement에 “FDA 허가 필요” 같은 공통규칙을 만들지 않음; 의약품 등 다른 분류인지 별도 확인 |
| 싱가포르 통관 | Singapore Customs는 permit·GST/duty·controlled 여부와 supporting documents를 안내한다. [Import Procedures](https://www.customs.gov.sg/doing-business/import-operations/import-procedures/import-procedures-overview/), [Permit types](https://www.customs.gov.sg/doing-business/import-operations/import-procedures/types-of-import-permits/) | 실제 HS·value·용도·movement·적용허가·세금·수입자. 개인 소액택배 relief를 상업 도매 전체의 면제로 일반화하지 않음 |
| 항공운송 위험물 | IATA는 shipper의 정확한 위험물분류 책임과 제조사·공급자·전문기관의 분류자료를 안내한다. [IATA Dangerous Goods](https://www.iata.org/en/programs/cargo/dangerous-goods/) | 에어로졸·알코올·향수·배터리 등 후보는 SDS/UN·등급/포장·수량·적용판·state/operator variation 확인. 제품명만으로 위험물/비위험물을 추정하지 않음 |

수입국 관세율·부가세율·HS 코드·원산지는 이번 감사에서 특정 상품에 지정하지 않았다. 원산지를 일본 브랜드 소재국으로 채우거나 판매 이미지로 성분/운송중량을 추정하지 않았다. 실제 duty/customs value/FTA 검토는 세번·원산지증빙·수입형태·가격구성별로 진행한다.

## 필요한 데이터와 최소 운영 gate

제안모델이며 이번에 migration·운영 backfill을 실행하지 않았다.

| 단계 | 최소 데이터·책임 | 상태·스냅샷 후보 |
|---|---|---|
| 상품검토 | JAN/SKU·규제분류·제조사/제조소·실원산지·성분·라벨/기한·출처·검수자 | unknown/needs_verification/reviewed, source URL/file/hash와 검토시각 |
| 규제검토 | product+country+intended_use+IOR·허가/등록·제한·유효기간 | pending/allowed/restricted/blocked; 전문가 확인 증거 |
| 공급확인 | 실제 공급처·확인량·예약·lead time·매입원가 유효기간 | supplier_confirmed_at, availability_status, supply_quote_revision |
| 운임확인 | carton 수·실측 순/총중량·치수·위험물·mode/service·named place·보험 | shipping_quote_id/status/amount/currency/valid_until, surcharge·포함/제외 항목 |
| 견적수락 | 상품/포장/수량/납기·가격/통화/세금/운임·Incoterms 판/장소·책임·유효기간 | revision·buyer acceptance·승인자·시각·terms version; 후속 변경은 재동의 |
| 서류·출하 | EOR/IOR·invoice번호/date/revision·HS/원산지/수량/value/currency·carton mapping·lot/expiry | commercial invoice/packing list/수출허가·AWB/BL·추적번호·보관권한 |
| 예외·사후 | 통관보류·반송·파손·부족·보험·반품·환불·비용 귀책 | 이벤트·담당자·증빙·buyer 동의·금액/재고대사 |

계약·결제 시점을 정한 뒤 `supply_confirmed AND destination_reviewed AND freight_confirmed AND buyer_terms_accepted` 같은 서버 gate를 검토한다. 이것을 현재 시스템에 이미 있는 체크로 보고하지 않는다. 모든 주문에 새 gate를 강제하면 기존 계약·즉시주문에 영향을 주므로 운영 자료·staging 검증·승인 없이 배포하지 않는다.

## 무역 이슈 목록

| ID | 심각도·분류 / 대상·파일 | 증거·원인·사업 영향 | 개선 / 난이도·의존성 | 검증 / 상태 |
|---|---|---|---|---|
| TRADE-001 | P1 Document integrity / `/order/:id/print`, `OrderPrint.tsx` | 가짜 서울주소/번호/도메인, VAT10%·30일·7일 등 고정문구가 저장 주문과 충돌 | 기존 공개 회사명·연락처와 저장 tax/shipping/payment due 사용, 근거없는 조건 제거; 낮음·새 정책 없음 | `order-print.browser` 3/3 PASS, 국내/해외·legacy·실패·mobile/print / **COMPLETED_LOCAL** |
| TRADE-002 | P1 Freight / checkout·quote_order, `20261019_smily_order_price_rules.sql`, en translation `checkout.dutiesNote` | shipping0인데 total은 국제운임을 포함한다고 설명. 운임 동의·결제 연계 미완 | 운임미확정/확정 구분·수락·추가결제/승인시점; 중간~높음, 운송계약·정책 | 운임미확정→확정→수락→결제 실패·변경·중복 / DECISION_REQUIRED |
| TRADE-003 | P1 Terms / order/quote, destination_tax.sql | DAP 고정, 판·named place·EOR/IOR·FCA 없음 | 주문별 Incoterms snapshot·당사자·책임 확인; 중간, 상업/법률/포워더 | FCA/DAP·상차·수입통관·반송·보험 사례 / DECISION_REQUIRED |
| TRADE-004 | P1 Eligibility / Product·checkout | 구조화 성분·규제·위험물·국가별 gate 부재 | 출처기반 regulatory+transport review; 높음, 제조사·현지 전문가·물류사 | 규제보류·항공불가·허가만료·국가변경 / OPEN |
| TRADE-005 | P1 Documentation / OrderPrint·orders | 주문기록은 있어도 commercial/proforma invoice·packing list와 출하자료 관계 없음 | 승인·revision·snapshot·권한·다운로드·archive; 중간~높음, 통관필수항목 | 주소·통화·HS·원산지·carton 합계 대조·수정이력 / OPEN |
| TRADE-006 | P1 Claims / support FAQ·translation | 50+국·carrier·12개월·7일 보장 문구의 계약 증거 없음 | 운영 사실·상품별 약속·언어별 일치 확인; 중간, 사업정책 | 승인자료↔FAQ↔약관↔quote 일치 / DECISION_REQUIRED |
| TRADE-007 | P1 Tax review / tax_rules·_price_order·settlement.ts | 목적국만으로 JP10/그외0 분기, 면세증빙·국내상품별 세율·입금자 연결 없음. 공급처 월정산도 고정10% 집계 | 세무전문가 거래유형 review·증빙상태·승인·snapshot, 높음 | 국내식품/화장품·실수출·일본인도·제3자입금·증빙누락·공급처 invoice 대사 / DECISION_REQUIRED |

TRADE-001은 표시 오류를 고친 것이며 적격 상업송장 생성·법인등기 검증·반품조건 확정이 완료된 것이 아니다. 나머지 정책 관련 이슈는 소스 확인과 의사결정 항목 정리까지 수행했고 임의 해결로 표시하지 않았다.

## 이번 실행과 출시 제한

서버 tax 함수와 PayPal destination parsing의 일부 계산·검증은 로컬 PGlite/mock 테스트에서 PASS했다. 운송사 운임·수출신고·국가별 제품허가·통관·실제 결제·고객알림을 실행하지 않았다. 따라서 “4개국 수입 적격”, “정확한 landed cost”, “배송계약 확정”, “완전한 수출서류”, “전체 자동거래 가능”은 모두 미검증이다.

실제 거래 재개/확대 전 운영자는 공급확인·현지 IOR·규제자료·실측운임·거래조건·면세증빙·환불/반송 처리의 검토책임과 승인시점을 확정해야 한다. 그다음 test DB·sandbox에서 운영자와 바이어의 주문 전체 흐름을 재현한다. 정책·계약·운영 배포의 승인 단계는 별도로 남는다.
