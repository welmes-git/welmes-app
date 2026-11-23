# 원문 전체 요구사항 추적표

원문의 모든 비어 있지 않은 문장·목록을 1135개 블록으로 보존하고 보고서에 연결했다. 누락 원문 행 0개. 원문 SHA-256: `10c73c6a5a1ed77af1d46a90901dd414729b0bd45cd1c10ed33952419760359d`. 재생성: `node scripts/audit-requirements.mjs`.

**추적률은 구현 완료율이 아니다.** AUDIT_MAPPED는 해당 검토를 기록한 보고서 위치다. 구현·테스트·운영 반영 여부는 연결 보고서와 [이슈 등록부](ISSUE_REGISTER.md), [최종 수용 기준](PRODUCTION_READINESS.md)을 기준으로 한다. 외부 증빙·사업자 결정·실결제·운영 적용은 미완료 상태를 유지한다. 원문 전체는 [REQUEST.md](REQUEST.md), 행별 텍스트와 매핑은 [JSON](evidence/requirement-coverage.json)에 있다.

| ID | 원문 행 | 요구사항/문맥 | 검토 근거 | 구분 |
|---|---:|---|---|---|
| REQ-00-001 | 1–2 | # WELMES GLOBAL B2B COMMERCE PLATFORM<br># FULL BUSINESS AUDIT, TECHNICAL REVIEW & PRODUCTION OPTIMIZATION | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 지시문 맥락 | AUDIT_MAPPED |
| REQ-00-002 | 4–8 | 당신은 지금부터 WELMES 프로젝트의 Principal Software Engineer,<br>E-Commerce Architect, B2B Commerce Consultant,<br>International Trade Operations Specialist,<br>Security Engineer, UX/UI Director, Technical SEO Specialist,<br>Data Quality Engineer의 역할을 동시에 수행한다. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 지시문 맥락 | AUDIT_MAPPED |
| REQ-00-003 | 10–11 | 이번 작업의 목적은 단순히 웹사이트의 디자인을 개선하거나<br>코드상의 오류를 수정하는 것이 아니다. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 지시문 맥락 | AUDIT_MAPPED |
| REQ-00-004 | 13–16 | 실제 운영 중인 WELMES의 사업 모델을 깊이 이해하고,<br>웹사이트 전체를 비즈니스·기술·운영·보안·마케팅 관점에서 분석하여<br>글로벌 B2B 도매 거래가 안정적으로 이루어질 수 있는<br>상용 수준의 플랫폼으로 고도화하는 것이다. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 지시문 맥락 | AUDIT_MAPPED |
| REQ-00-005 | 18–20 | 가능한 모든 문제점을 구체적으로 찾아내고,<br>검증 가능한 개선안을 수립하며,<br>안전하게 구현할 수 있는 항목은 직접 수정하고 테스트하라. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 지시문 맥락 | AUDIT_MAPPED |
| REQ-00-006 | 22–24 | 단, 실제 결제, 주문, 재고, 고객 데이터, 법률적 의무,<br>물류 계약, 사업 정책 등에 영향을 줄 수 있는 변경은<br>명확한 근거와 검증 없이 임의로 적용하지 않는다. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 지시문 맥락 | AUDIT_MAPPED |
| REQ-00-007 | 26–26 | 모든 분석 및 최종 보고서는 한국어로 작성한다. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 지시문 맥락 | AUDIT_MAPPED |
| REQ-00-008 | 28–29 | 코드, 변수명, 기술 용어, 국제 표준 명칭은<br>필요에 따라 영어 원문을 사용해도 된다. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 지시문 맥락 | AUDIT_MAPPED |
| REQ-01-001 | 33–33 | 01. BUSINESS CONTEXT — WELMES 사업 이해 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-002 | 36–37 | Website:<br>https://www.welmes.business/ | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-003 | 39–40 | Company:<br>Welmes株式会社 (WELMES) | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-004 | 42–43 | Country:<br>Japan | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-005 | 45–46 | Business Model:<br>Cross-border B2B Wholesale Commerce | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-006 | 48–50 | WELMES는 일본에 기반을 둔 기업으로,<br>일본의 화장품, 건강식품, 서플리먼트, 생활용품 및<br>기타 소비재를 해외 사업자에게 도매가격으로 공급한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-007 | 52–52 | 주요 고객은 다음과 같다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-008 | 54–54 | - 해외 화장품 유통업체 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-009 | 55–55 | - 도매업체 및 수입업체 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-010 | 56–56 | - 온라인 쇼핑몰 사업자 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-011 | 57–57 | - 오프라인 소매점 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-012 | 58–58 | - 드러그스토어 및 약국 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-013 | 59–59 | - 뷰티숍 및 살롱 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-014 | 60–60 | - 라이브커머스 판매자 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-015 | 61–61 | - 크로스보더 전자상거래 셀러 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-016 | 62–62 | - 일본 상품 전문 유통업체 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-017 | 64–64 | 주요 목표 시장: | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-018 | 66–66 | - Taiwan | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-019 | 67–67 | - South Korea | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-020 | 68–68 | - Philippines | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-021 | 69–69 | - Singapore | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-022 | 70–70 | - 기타 아시아 국가 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-023 | 71–71 | - 향후 글로벌 시장 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-024 | 73–74 | 현재 약 6,000개 SKU를 취급하며,<br>상품 종류와 공급처는 지속적으로 확대될 수 있다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-025 | 76–76 | 주요 상품 카테고리: | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-026 | 78–78 | - Japanese Cosmetics | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-027 | 79–79 | - Skincare | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-028 | 80–80 | - Makeup | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-029 | 81–81 | - Haircare | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-030 | 82–82 | - Bodycare | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-031 | 83–83 | - Sunscreen | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-032 | 84–84 | - Supplements | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-033 | 85–85 | - Health & Wellness | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-034 | 86–86 | - Personal Care | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-035 | 87–87 | - Household Goods | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-036 | 88–88 | - 기타 일본 소비재 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-037 | 90–90 | 브랜드 및 상품 예시: | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-038 | 92–92 | - Kao | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-039 | 93–93 | - Biore | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-040 | 94–94 | - SMILY METHOD | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-041 | 95–95 | - 기타 일본 브랜드 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-042 | 97–99 | WELMES는 제조사가 아니라<br>다수의 일본 공급처 및 브랜드와 거래하는<br>B2B 도매 플랫폼이라는 점을 반드시 이해해야 한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-043 | 101–102 | 일부 상품은 공급처의 재고와 공급 조건에 따라<br>주문 가능 수량 및 납기가 변동될 수 있다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-044 | 104–105 | 따라서 일반적인 재고 보유형 B2C 쇼핑몰과는<br>다른 운영 구조가 필요할 수 있다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-045 | 107–108 | 현재 운영 방식과 계약 조건은<br>코드, 기존 데이터, 문서 및 운영 정책을 통해 확인하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-046 | 110–110 | 확인되지 않은 정보를 실제 계약 조건으로 간주하지 않는다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-047 | 112–115 | 예를 들어 특정 공급처에서 적용되는<br>35% 공급 가격 조건을<br>모든 상품의 공통 마진율이나 할인율로<br>확대 적용해서는 안 된다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-048 | 117–117 | 본 프로젝트의 최종 목표는 다음과 같다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-049 | 119–126 | "해외 사업자가 WELMES에 접속해<br>상품을 검색하고,<br>사업자 인증을 받고,<br>도매가격과 구매 조건을 확인하고,<br>필요한 상품을 선택하며,<br>견적 및 주문을 진행하고,<br>결제와 국제배송까지<br>일관된 프로세스로 처리할 수 있는 플랫폼." | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-01-050 | 128–128 | 이 목표를 모든 평가와 개발의 기준으로 삼아라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조·고객·공급처 기반 운영 범위 확인 | REFERENCE_CONTEXT |
| REQ-02-001 | 132–132 | 02. ABSOLUTE RULES — 절대 준수 사항 | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-002 | 135–135 | 1. 현재 코드베이스를 먼저 파악한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-003 | 136–136 | 2. 기존 기능을 분석하지 않고 무작정 재작성하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-004 | 137–137 | 3. 확인하지 않은 기능을 구현된 것으로 판단하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-005 | 138–138 | 4. 실존하지 않는 서비스, API, 계약, 물류사를 가정하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-006 | 139–139 | 5. 실제 사업 정책과 기술 구현을 구분한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-007 | 140–140 | 6. 실제 운영 데이터를 임의로 변경하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-008 | 141–141 | 7. 운영 DB에 destructive migration을 실행하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-009 | 142–142 | 8. 운영 환경의 상품, 고객, 주문, 결제 데이터를 삭제하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-010 | 143–143 | 9. 인증·권한·가격 관련 변경은 보안을 최우선으로 고려한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-011 | 144–144 | 10. 테스트 환경에서 검증되지 않은 변경을 운영에 반영하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-012 | 145–145 | 11. 기존 디자인을 반드시 전면 교체할 필요는 없다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-013 | 146–146 | 12. 현재 시스템의 장점을 유지하면서 개선한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-014 | 147–147 | 13. 불필요한 dependency 또는 SaaS 도입을 피한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-015 | 148–148 | 14. 모든 주요 개선은 테스트 가능한 형태로 구현한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-016 | 149–149 | 15. 실제 확인한 사실과 추정 사항을 분리한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-017 | 150–150 | 16. 규제·세금·법률 관련 사항은 검토 필요 여부를 표시한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-018 | 151–151 | 17. 존재하지 않는 사업 실적이나 인증 정보를 생성하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-019 | 152–152 | 18. 외부 API 호출 및 대량 데이터 수정은 비용과 위험을 평가한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-020 | 153–153 | 19. 문제를 숨기기 위해 기존 기능을 제거하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-021 | 154–154 | 20. 개선 결과를 반드시 사용자 관점에서 검증한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-022 | 156–156 | IMPORTANT: | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-023 | 158–159 | 웹사이트가 정상적으로 렌더링되는 것과<br>실제 사업 운영이 가능한 것은 완전히 다르다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-02-024 | 161–161 | 두 가지를 모두 검증해야 한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 운영 변경·실결제·고객 발송 금지 준수, 로컬/운영 증거 분리 | CONSTRAINT_RECORDED |
| REQ-03-001 | 165–165 | 03. INITIAL DISCOVERY — 프로젝트 전체 조사 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-002 | 168–168 | 먼저 다음 항목을 모두 조사하라. | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-003 | 170–170 | A. Repository Architecture | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-004 | 172–172 | - 사용 중인 프레임워크 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-005 | 173–173 | - 프로젝트 디렉터리 구조 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-006 | 174–174 | - Frontend / Backend 구조 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-007 | 175–175 | - API 구조 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-008 | 176–176 | - Database | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-009 | 177–177 | - ORM | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-010 | 178–178 | - Authentication | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-011 | 179–179 | - Authorization | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-012 | 180–180 | - State Management | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-013 | 181–181 | - Caching | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-014 | 182–182 | - Storage | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-015 | 183–183 | - Deployment | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-016 | 184–184 | - CI/CD | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-017 | 185–185 | - Logging | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-018 | 186–186 | - Monitoring | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-019 | 187–187 | - Testing Framework | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-020 | 189–189 | B. Environment | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-021 | 191–191 | - Production 환경 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-022 | 192–192 | - Development 환경 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-023 | 193–193 | - Staging 환경 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-024 | 194–194 | - 환경변수 관리 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-025 | 195–195 | - Secret 관리 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-026 | 196–196 | - 배포 및 롤백 구조 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-027 | 197–197 | - 외부 서비스 연동 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-028 | 199–199 | C. Database | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-029 | 201–201 | - 전체 테이블 및 관계 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-030 | 202–202 | - 상품 데이터 구조 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-031 | 203–203 | - 고객 데이터 구조 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-032 | 204–204 | - 사업자 회원 정보 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-033 | 205–205 | - 가격 정보 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-034 | 206–206 | - 주문 정보 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-035 | 207–207 | - 재고 정보 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-036 | 208–208 | - 공급처 정보 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-037 | 209–209 | - 배송 정보 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-038 | 210–210 | - 결제 정보 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-039 | 211–211 | - 관리자 권한 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-040 | 212–212 | - Audit Log | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-041 | 214–214 | D. Routes & Pages | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-042 | 216–217 | 모든 페이지와 API Endpoint를 조사하고<br>실제 사용자 여정에 맞게 분류하라. | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-043 | 219–219 | 최소한 다음을 확인한다. | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-044 | 221–221 | - Home | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-045 | 222–222 | - Categories | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-046 | 223–223 | - Brand Pages | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-047 | 224–224 | - Search | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-048 | 225–225 | - Product Detail | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-049 | 226–226 | - Registration | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-050 | 227–227 | - Login | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-051 | 228–228 | - Email Verification | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-052 | 229–229 | - Business Verification | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-053 | 230–230 | - Buyer Dashboard | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-054 | 231–231 | - Cart | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-055 | 232–232 | - Quotation | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-056 | 233–233 | - Checkout | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-057 | 234–234 | - Order History | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-058 | 235–235 | - Account Settings | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-059 | 236–236 | - Support | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-060 | 237–237 | - FAQ | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-061 | 238–238 | - Shipping Policy | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-062 | 239–239 | - Returns Policy | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-063 | 240–240 | - Terms | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-064 | 241–241 | - Privacy Policy | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-065 | 242–242 | - Admin Dashboard | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-066 | 244–245 | 실제로 존재하지 않는 페이지나 기능은<br>MISSING으로 표시하라. | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-067 | 247–248 | 페이지가 존재하더라도 정상적으로 동작하지 않으면<br>BROKEN으로 표시하라. | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-068 | 250–251 | 완성되지 않은 기능은<br>PARTIAL로 분류하라. | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-069 | 253–254 | 실제 테스트까지 통과한 기능만<br>VERIFIED로 표시하라. | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-070 | 256–256 | OUTPUT: | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-071 | 258–258 | - 현재 아키텍처 분석 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-072 | 259–259 | - 전체 페이지 및 API 목록 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-073 | 260–260 | - 주요 데이터 흐름 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-074 | 261–261 | - 기술적 부채 목록 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-075 | 262–262 | - 운영상 위험 요소 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-03-076 | 263–263 | - 테스트 및 관측 가능성의 공백 | [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) · 아키텍처·페이지·API·DB·환경·관측 공백 목록 | AUDIT_MAPPED |
| REQ-04-001 | 267–267 | 04. REAL BUSINESS VIABILITY AUDIT | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-002 | 270–271 | WELMES가 실제 해외 도매업체로 운영될 때<br>발생할 수 있는 모든 업무를 분석하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-003 | 273–274 | 일반적인 쇼핑몰이 아니라<br>국제 B2B 도매 사업이라는 점에 집중한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-004 | 276–276 | 다음 질문에 답해야 한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-005 | 278–278 | 1. 해외 바이어가 WELMES를 신뢰할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-006 | 279–279 | 2. 신규 바이어가 실제로 회원가입할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-007 | 280–280 | 3. 사업자 인증 과정이 합리적인가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-008 | 281–281 | 4. 인증이 필요한 이유가 충분히 설명되는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-009 | 282–282 | 5. 바이어가 원하는 상품을 쉽게 찾을 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-010 | 283–283 | 6. 상품 정보만으로 구매 여부를 판단할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-011 | 284–284 | 7. 도매가격과 구매 단위를 명확히 이해할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-012 | 285–285 | 8. 국가별 구매 가능 여부를 확인할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-013 | 286–286 | 9. MOQ와 Case Pack 개념이 명확히 구분되는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-014 | 287–287 | 10. 재고가 없거나 미확정일 때 적절히 대응하는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-015 | 288–288 | 11. 대량구매 시 별도 견적을 요청할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-016 | 289–289 | 12. 주문 이후 구매 진행 상태를 확인할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-017 | 290–290 | 13. 실제 배송비와 납기를 확인할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-018 | 291–291 | 14. 무역 조건과 수입 책임이 명확한가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-019 | 292–292 | 15. 결제 과정에서 문제가 발생하면 복구 가능한가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-020 | 293–293 | 16. 관리자가 주문을 처리할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-021 | 294–294 | 17. 주문량이 증가해도 운영 가능한가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-022 | 295–295 | 18. 공급처가 증가해도 관리 가능한가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-023 | 296–296 | 19. 반복 구매를 유도하는 구조가 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-024 | 297–297 | 20. 고객 문의가 실제 거래로 연결되는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-025 | 299–299 | 각 질문에 대해 다음 항목을 작성한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-026 | 301–301 | - 현재 구현 상태 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-027 | 302–302 | - 실제 확인 근거 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-028 | 303–303 | - 문제점 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-029 | 304–304 | - 비즈니스 영향 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-030 | 305–305 | - 개선 방향 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-031 | 306–306 | - 기술적 해결책 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-032 | 307–307 | - 우선순위 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-033 | 308–308 | - 필요한 테스트 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-04-034 | 310–311 | 사업 운영 자체를 어렵게 만드는 문제는<br>디자인 문제보다 먼저 해결해야 한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업성 질문 20개별 상태·근거·영향·해결·우선순위·테스트 | AUDIT_MAPPED |
| REQ-05-001 | 315–315 | 05. B2B BUYER REGISTRATION & VERIFICATION | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-002 | 318–319 | 사업자 전용 도매 플랫폼에 적합한<br>회원가입 및 인증 구조인지 검토하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-003 | 321–321 | 다음 항목을 확인한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-004 | 323–323 | - 이메일 가입 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-005 | 324–324 | - 이메일 인증 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-006 | 325–325 | - 로그인 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-007 | 326–326 | - 비밀번호 재설정 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-008 | 327–327 | - OAuth 사용 여부 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-009 | 328–328 | - 사업자 회원 신청 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-010 | 329–329 | - 회사명 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-011 | 330–330 | - 국가 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-012 | 331–331 | - 회사 주소 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-013 | 332–332 | - 담당자 이름 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-014 | 333–333 | - 사업자등록번호 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-015 | 334–334 | - 연락처 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-016 | 335–335 | - 회사 웹사이트 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-017 | 336–336 | - 사업 유형 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-018 | 337–337 | - 판매 채널 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-019 | 338–338 | - 취급 희망 상품 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-020 | 339–339 | - 예상 구매 규모 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-021 | 340–340 | - 관리자 심사 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-022 | 341–341 | - 승인 / 거절 / 보류 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-023 | 342–342 | - 승인 결과 안내 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-024 | 343–343 | - 계정 상태 관리 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-025 | 344–344 | - 중복 신청 방지 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-026 | 345–345 | - 스팸 가입 방지 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-027 | 346–346 | - 개인정보 보호 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-028 | 348–349 | 단, 모든 국가의 사업자등록 체계가<br>동일하다고 가정하지 않는다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-029 | 351–352 | 국가별 사업자 식별 정보를<br>확장 가능한 구조로 설계하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-030 | 354–356 | 불필요하게 많은 필수 입력 항목은<br>가입 전환율을 떨어뜨릴 수 있으므로<br>필요성과 비용을 평가한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-031 | 358–358 | 회원 상태 예시: | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-032 | 360–364 | PENDING_EMAIL_VERIFICATION<br>PENDING_BUSINESS_REVIEW<br>APPROVED<br>REJECTED<br>SUSPENDED | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-033 | 366–367 | 기존 상태값과 호환성을 확인하고<br>필요한 경우에만 개선한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-034 | 369–369 | 특히 검증할 항목: | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-035 | 371–371 | - 비승인 회원의 가격 접근 가능 여부 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-036 | 372–372 | - 비승인 회원의 주문 가능 여부 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-037 | 373–373 | - 승인 후 권한 갱신 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-038 | 374–374 | - 관리자 권한 위조 가능성 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-039 | 375–375 | - API 직접 호출을 통한 접근 우회 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-040 | 376–376 | - 사용자 간 데이터 접근 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-041 | 377–377 | - 세션 만료 및 계정 정지 처리 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-042 | 379–380 | Frontend에서 가격을 숨기는 것만으로<br>보안이 확보되었다고 판단하지 않는다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-05-043 | 382–382 | 반드시 Backend Authorization을 검증하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 가입·인증·신청·심사·승인 및 서버 권한 검증 | AUDIT_MAPPED |
| REQ-06-001 | 386–386 | 06. WHOLESALE PRICING SYSTEM | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-002 | 389–390 | WELMES는 B2B 플랫폼이므로<br>가격 시스템을 매우 엄격하게 점검해야 한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-003 | 392–392 | 다음 개념을 구분하라. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-004 | 394–394 | - Supplier Cost | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-005 | 395–395 | - Wholesale Selling Price | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-006 | 396–396 | - Reference Retail Price | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-007 | 397–397 | - Buyer-specific Price | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-008 | 398–398 | - Volume Discount | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-009 | 399–399 | - Promotional Price | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-010 | 400–400 | - Case Price | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-011 | 401–401 | - Unit Price | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-012 | 402–402 | - Currency | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-013 | 403–403 | - Tax | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-014 | 404–404 | - Shipping Cost | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-015 | 405–405 | - Gross Margin | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-016 | 407–407 | 다음 문제를 검증한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-017 | 409–409 | 1. 비승인 회원에게 도매가격이 노출되는가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-018 | 410–410 | 2. API 또는 HTML에 민감한 가격이 포함되는가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-019 | 411–411 | 3. 할인율 계산이 정확한가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-020 | 412–412 | 4. 케이스 가격과 개별 가격이 구분되는가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-021 | 413–413 | 5. 수량 변경 시 가격 계산이 정확한가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-022 | 414–414 | 6. 통화 표시는 일관적인가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-023 | 415–415 | 7. 환율 변경에 따른 오류 가능성이 있는가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-024 | 416–416 | 8. 세금 포함 여부가 명확한가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-025 | 417–417 | 9. 주문 시점의 가격이 보존되는가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-026 | 418–418 | 10. 기존 주문 가격이 이후 변경될 가능성이 있는가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-027 | 419–419 | 11. 관리자가 가격을 실수로 변경할 위험은 없는가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-028 | 420–420 | 12. 공급 원가가 고객에게 노출될 가능성은 없는가? | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-029 | 422–422 | 추가 검토 기능: | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-030 | 424–424 | - Buyer Tier Pricing | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-031 | 425–425 | - Quantity-based Pricing | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-032 | 426–426 | - Custom Quote | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-033 | 427–427 | - Negotiated Price | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-034 | 428–428 | - Price Validity Period | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-035 | 429–429 | - Price Approval | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-036 | 430–430 | - Order Price Snapshot | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-037 | 432–432 | 이 기능들은 무조건 도입하지 않는다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-038 | 434–436 | WELMES의 실제 주문 규모,<br>현재 운영 정책 및 복잡성을 평가한 뒤<br>도입 필요성과 우선순위를 결정하라. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-039 | 438–439 | 가격 계산은 서버 측에서 검증하고,<br>클라이언트 가격을 신뢰하지 않는다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-06-040 | 441–442 | 통화 단위와 반올림 정책도<br>명확하고 재현 가능해야 한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 서버 가격·통화·반올림·고정 스냅샷·원가 비노출 검증 | AUDIT_MAPPED |
| REQ-07-001 | 446–446 | 07. PRODUCT DATA & CATALOGUE AUDIT | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-002 | 449–450 | 약 6,000개 SKU 전체를 대상으로<br>상품 데이터 품질을 체계적으로 검사하라. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-003 | 452–453 | 가능하면 데이터베이스 또는<br>공식 데이터 소스를 기준으로 조사한다. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-004 | 455–456 | 단순히 홈페이지에 보이는 상품만<br>점검해서는 안 된다. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-005 | 458–458 | 다음 항목을 확인한다. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-006 | 460–460 | - Internal Product ID | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-007 | 461–461 | - SKU | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-008 | 462–462 | - JAN / EAN / GTIN | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-009 | 463–463 | - Brand | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-010 | 464–464 | - Product Name | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-011 | 465–465 | - Original Japanese Name | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-012 | 466–466 | - English Name | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-013 | 467–467 | - Category | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-014 | 468–468 | - Subcategory | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-015 | 469–469 | - Description | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-016 | 470–470 | - Ingredients | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-017 | 471–471 | - Specifications | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-018 | 472–472 | - Product Images | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-019 | 473–473 | - Product Variants | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-020 | 474–474 | - Net Weight | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-021 | 475–475 | - Gross Weight | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-022 | 476–476 | - Dimensions | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-023 | 477–477 | - Country of Origin | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-024 | 478–478 | - Manufacturer | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-025 | 479–479 | - Supplier | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-026 | 480–480 | - Units per Case | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-027 | 481–481 | - MOQ | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-028 | 482–482 | - Stock Status | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-029 | 483–483 | - Lead Time | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-030 | 484–484 | - Purchase Restrictions | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-031 | 485–485 | - Export Restrictions | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-032 | 486–486 | - Product Status | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-033 | 487–487 | - Pricing | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-034 | 489–489 | 검출 대상: | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-035 | 491–491 | - 중복 SKU | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-036 | 492–492 | - 중복 JAN | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-037 | 493–493 | - 상품명 불일치 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-038 | 494–494 | - 브랜드명 오류 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-039 | 495–495 | - 잘못된 카테고리 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-040 | 496–496 | - 누락된 이미지 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-041 | 497–497 | - 깨진 이미지 URL | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-042 | 498–498 | - 잘못된 단위 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-043 | 499–499 | - 빈 설명 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-044 | 500–500 | - 잘못된 번역 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-045 | 501–501 | - 일본어 원문 불일치 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-046 | 502–502 | - 품절 상품의 판매 가능 표시 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-047 | 503–503 | - 실제 상품과 다른 이미지 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-048 | 504–504 | - 잘못된 Case Pack | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-049 | 505–505 | - MOQ 데이터 오류 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-050 | 506–506 | - 원산지와 브랜드 소재국 혼동 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-051 | 507–507 | - 상품 유형별 필수 정보 누락 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-052 | 508–508 | - 임시 데이터 및 Placeholder | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-053 | 509–509 | - 판매 불가능한 초안 상품 노출 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-054 | 510–510 | - 수입 규제가 필요한 상품의 분류 오류 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-055 | 512–512 | IMPORTANT: | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-056 | 514–515 | 데이터가 없다는 이유만으로<br>임의의 값을 생성하지 않는다. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-057 | 517–517 | 특히 다음 정보는 절대로 추정해 채우지 않는다. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-058 | 519–519 | - 재고 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-059 | 520–520 | - JAN | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-060 | 521–521 | - 원산지 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-061 | 522–522 | - 성분 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-062 | 523–523 | - 유통기한 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-063 | 524–524 | - 인증 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-064 | 525–525 | - 판매 허가 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-065 | 526–526 | - 공급 원가 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-066 | 527–527 | - 도매가격 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-067 | 528–528 | - MOQ | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-068 | 529–529 | - 운송 중량 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-069 | 531–532 | 확인할 수 없는 정보는<br>UNKNOWN 또는 NEEDS_VERIFICATION으로 구분한다. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-070 | 534–534 | 상품 상태 관리 구조도 분석하라. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-071 | 536–536 | 예시: | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-072 | 538–544 | DRAFT<br>PENDING_REVIEW<br>ACTIVE<br>OUT_OF_STOCK<br>SUPPLY_CONFIRMATION_REQUIRED<br>DISCONTINUED<br>RESTRICTED | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-073 | 546–548 | 필요한 경우<br>현재 데이터 구조와 호환되는<br>실용적인 상태 모델을 제안하라. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-074 | 550–550 | 최종적으로 다음을 제공한다. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-075 | 552–552 | - 전체 SKU 진단 통계 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-076 | 553–553 | - 오류 유형별 개수 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-077 | 554–554 | - 심각도 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-078 | 555–555 | - 문제 상품 식별자 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-079 | 556–556 | - 자동 수정 가능 항목 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-080 | 557–557 | - 수동 검증 필요 항목 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-081 | 558–558 | - 재발 방지 검증 로직 | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-07-082 | 560–561 | 대량 수정 전에는<br>반드시 Dry Run을 실시한다. | [PRODUCT_DATA_AUDIT.md](PRODUCT_DATA_AUDIT.md) · 공개 저장본 전체 검사와 인증된 운영 5,990행 읽기 전용 대조; 진위 미확인은 UNKNOWN | AUDIT_MAPPED |
| REQ-08-001 | 565–565 | 08. INVENTORY & SUPPLIER OPERATIONS | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-002 | 568–569 | WELMES는 모든 상품을 직접 보유한<br>일반적인 소매 쇼핑몰이 아닐 수 있다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-003 | 571–571 | 공급처 기반 주문 구조를 고려하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-004 | 573–573 | 검토 대상: | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-005 | 575–575 | - Physical Stock | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-006 | 576–576 | - Supplier Stock | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-007 | 577–577 | - Available to Promise | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-008 | 578–578 | - Reserved Stock | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-009 | 579–579 | - Incoming Stock | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-010 | 580–580 | - Unknown Availability | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-011 | 581–581 | - Supplier Lead Time | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-012 | 582–582 | - Backorder | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-013 | 583–583 | - Partial Fulfillment | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-014 | 584–584 | - Stock Synchronization | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-015 | 586–586 | 특히 다음 상황을 검증한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-016 | 588–588 | A. 공급처 재고가 확인되지 않은 상품 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-017 | 590–591 | B. 공급처는 재고가 있으나<br>   WELMES가 직접 보유하지 않은 상품 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-018 | 593–593 | C. 주문 후 공급처에 발주해야 하는 상품 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-019 | 595–595 | D. 여러 공급처에서 동일 상품을 취급하는 경우 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-020 | 597–597 | E. 공급처 가격이 갑자기 변경된 경우 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-021 | 599–599 | F. 공급처가 주문을 취소한 경우 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-022 | 601–601 | G. 상품의 생산 또는 판매가 중단된 경우 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-023 | 603–603 | H. 바이어 주문 수량이 공급 가능 수량을 초과한 경우 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-024 | 605–607 | 이러한 상황에서<br>웹사이트가 확정되지 않은 정보를<br>확정된 재고 또는 납기로 표시하지 않도록 하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-025 | 609–610 | 공급처 데이터와 판매 가능 수량을<br>어떻게 관리할지 분석하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-026 | 612–612 | 필요한 경우 Supplier Management 구조를 제안한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-08-027 | 614–615 | 단, 실제 공급처 계약이나 API가 존재한다고<br>가정해서는 안 된다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 공급처·발주·부분입고 로컬 구현, 실물/공급 계약·납기 증빙 별도 필요 | AUDIT_MAPPED |
| REQ-09-001 | 619–619 | 09. CART, QUOTATION & ORDER WORKFLOW | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-002 | 622–623 | 해외 B2B 바이어의 실제 구매 과정을<br>처음부터 끝까지 검증하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-003 | 625–625 | 전체 구매 흐름: | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-004 | 627–642 | Product Discovery<br>→ Business Registration<br>→ Verification<br>→ Product Selection<br>→ Quantity Selection<br>→ Cart / Buying List<br>→ Quotation Request<br>→ Price & Availability Confirmation<br>→ Shipping Terms Confirmation<br>→ Payment<br>→ Order Confirmation<br>→ Supplier Procurement<br>→ Export Preparation<br>→ International Shipment<br>→ Delivery<br>→ After-sales Support | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-005 | 644–645 | 현재 시스템에 구현된 흐름과<br>구현되지 않은 흐름을 구분하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-006 | 647–647 | 특히 다음을 검토한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-007 | 649–649 | - Add to Cart | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-008 | 650–650 | - Quantity Validation | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-009 | 651–651 | - MOQ Validation | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-010 | 652–652 | - Case Multiple Validation | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-011 | 653–653 | - Cart Persistence | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-012 | 654–654 | - Product Availability Recheck | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-013 | 655–655 | - Quotation Request | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-014 | 656–656 | - Quote Revision | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-015 | 657–657 | - Quote Approval | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-016 | 658–658 | - Proforma Invoice | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-017 | 659–659 | - Order Confirmation | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-018 | 660–660 | - Payment Status | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-019 | 661–661 | - Order Status | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-020 | 662–662 | - Cancellation | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-021 | 663–663 | - Partial Shipment | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-022 | 664–664 | - Refund | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-023 | 665–665 | - Tracking Information | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-024 | 666–666 | - Order History | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-025 | 667–667 | - Reorder | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-026 | 669–671 | WELMES에서 일반적인 즉시 결제 방식과<br>견적 기반 거래 방식 중<br>어떤 구조가 적합한지도 분석하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-027 | 673–673 | 권장 후보: | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-028 | 675–675 | 1. Direct Wholesale Checkout | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-029 | 676–676 | 2. Request for Quotation | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-030 | 677–677 | 3. Hybrid Checkout + RFQ | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-031 | 679–679 | 다음 요소를 고려해 비교한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-032 | 681–681 | - 소액 주문 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-033 | 682–682 | - 대량 주문 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-034 | 683–683 | - 공급처 재고 미확정 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-035 | 684–684 | - 국가별 배송비 변동 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-036 | 685–685 | - 수입 제한 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-037 | 686–686 | - 바이어별 가격 협상 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-038 | 687–687 | - 주문 취소 위험 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-039 | 688–688 | - 관리자 운영 부담 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-040 | 690–691 | 현재 운영 방식과 충돌하지 않는<br>실현 가능한 구조를 우선한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-041 | 693–693 | 중요: | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-042 | 695–698 | 이미 확정된 주문의 금액,<br>세금, 수량, 통화, 배송 조건은<br>후속 데이터 변경으로 인해<br>의도치 않게 변하지 않아야 한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-09-043 | 700–702 | 동일 요청의 중복 처리로<br>주문 또는 결제가 두 번 생성되지 않도록<br>Idempotency도 검토하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · 기존 직접주문+정식 RFQ 개정/수락/주문 전환·재주문·불변 가격 검증 | AUDIT_MAPPED |
| REQ-10-001 | 706–706 | 10. INTERNATIONAL TRADE & LOGISTICS | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-002 | 709–710 | WELMES의 핵심 사업은 일본 상품의<br>해외 B2B 도매 수출이다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-003 | 712–713 | 따라서 국제 무역에 필요한 정보와<br>플랫폼 기능을 반드시 검토해야 한다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-004 | 715–715 | 주요 대상 국가: | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-005 | 717–717 | - Taiwan | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-006 | 718–718 | - South Korea | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-007 | 719–719 | - Philippines | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-008 | 720–720 | - Singapore | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-009 | 722–722 | 다음 항목을 조사한다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-010 | 724–724 | - Exporter of Record | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-011 | 725–725 | - Importer of Record | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-012 | 726–726 | - Incoterms | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-013 | 727–727 | - FCA | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-014 | 728–728 | - DAP | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-015 | 729–729 | - 필요 시 EXW, FOB 등 | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-016 | 730–730 | - Air Freight | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-017 | 731–731 | - Sea Freight | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-018 | 732–732 | - Courier | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-019 | 733–733 | - Commercial Invoice | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-020 | 734–734 | - Packing List | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-021 | 735–735 | - HS Code | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-022 | 736–736 | - Customs Value | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-023 | 737–737 | - Country of Origin | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-024 | 738–738 | - Shipping Weight | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-025 | 739–739 | - Carton Dimensions | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-026 | 740–740 | - Restricted Goods | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-027 | 741–741 | - Customs Documentation | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-028 | 742–742 | - Import Duties | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-029 | 743–743 | - Import Taxes | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-030 | 745–745 | IMPORTANT: | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-031 | 747–748 | FCA, DAP 등은<br>단순 배송 옵션이 아니다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-032 | 750–756 | 선택된 Incoterms 버전과<br>Named Place를 명확히 해야 하며,<br>위험 이전 시점,<br>운송 비용,<br>통관 책임,<br>보험,<br>수입세 부담 등을 구분해야 한다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-033 | 758–761 | 해당 국가에서<br>상품을 수입할 수 있는지와<br>물류사가 운송할 수 있는지는<br>별개의 문제라는 점도 고려한다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-034 | 763–766 | WELMES의 일반적인 사업 구조에서는<br>해외 바이어가 현지 수입자가 되는<br>모델을 우선 검토할 수 있으나,<br>실제 계약 조건을 확인해야 한다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-035 | 768–768 | 다음 질문에 답하라. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-036 | 770–770 | 1. 바이어가 수입 책임을 이해할 수 있는가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-037 | 771–771 | 2. 국가별 구매 제한이 필요한가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-038 | 772–772 | 3. 배송 가능 국가를 설정할 수 있는가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-039 | 773–773 | 4. 운송비 확정 전 주문이 잘못 확정될 위험은 없는가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-040 | 774–774 | 5. 국제배송 서류 작성에 필요한 데이터가 충분한가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-041 | 775–775 | 6. 위험물 및 항공 운송 제한 상품을 구분할 수 있는가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-042 | 776–776 | 7. 수입 규제 검토가 필요한 상품을 식별할 수 있는가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-043 | 777–777 | 8. 배송 방식에 따라 주문 처리가 달라지는가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-044 | 778–778 | 9. 통관 지연이나 반송 시 책임 범위가 명확한가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-045 | 779–779 | 10. 배송비 견적은 어떤 단계에서 확정해야 하는가? | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-046 | 781–781 | 규제 검토: | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-047 | 783–783 | - 일본 수출 관련 의무 | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-048 | 784–784 | - 한국 화장품 및 건강식품 수입 규정 | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-049 | 785–785 | - 대만 화장품 및 식품 수입 규정 | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-050 | 786–786 | - 필리핀 FDA 관련 요건 | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-051 | 787–787 | - 싱가포르 관련 수입 요건 | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-052 | 789–789 | 단, 국가별 규제를 단정하지 않는다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-053 | 791–794 | 공식 기관 자료를 바탕으로<br>상품 유형별 검토 항목을 정리하고,<br>실제 법률 판단이 필요한 부분은<br>전문가 확인 대상으로 표시한다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-10-054 | 796–797 | 사이트에 잘못된 법률 안내를<br>자동 게시하지 않는다. | [INTERNATIONAL_TRADE_REVIEW.md](INTERNATIONAL_TRADE_REVIEW.md) · 공식 기관 근거·조건 확인·무역서류; 실제 통관/법률·물류 계약 검증 별도 | AUDIT_MAPPED |
| REQ-11-001 | 801–801 | 11. PAYMENT & FINANCIAL OPERATIONS | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-002 | 804–805 | 현재 구현된 결제 시스템과<br>실제 사업 운영 방식을 확인하라. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-003 | 807–807 | 다음 항목을 검토한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-004 | 809–809 | - Supported Payment Methods | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-005 | 810–810 | - Bank Transfer | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-006 | 811–811 | - Payment Gateway | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-007 | 812–812 | - Multi-currency | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-008 | 813–813 | - Payment Confirmation | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-009 | 814–814 | - Payment Reconciliation | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-010 | 815–815 | - Invoice | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-011 | 816–816 | - Proforma Invoice | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-012 | 817–817 | - Refund | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-013 | 818–818 | - Partial Refund | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-014 | 819–819 | - Chargeback | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-015 | 820–820 | - Payment Failure | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-016 | 821–821 | - Payment Status | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-017 | 822–822 | - Tax Handling | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-018 | 823–823 | - Accounting Export | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-019 | 825–826 | B2B 국제 거래에서<br>결제 비용과 운영 위험을 고려하라. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-020 | 828–828 | 특히 다음을 검증한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-021 | 830–830 | - 주문 금액과 결제 금액 일치 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-022 | 831–831 | - 통화 불일치 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-023 | 832–832 | - 중복 결제 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-024 | 833–833 | - 결제 성공 후 주문 생성 실패 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-025 | 834–834 | - 결제 실패 후 주문 확정 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-026 | 835–835 | - 관리자 수동 입금 확인 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-027 | 836–836 | - 환불 권한 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-028 | 837–837 | - 가격 변경에 따른 재결제 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-029 | 838–838 | - 결제 정보 보안 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-030 | 840–841 | 기존 결제 서비스가 있다면<br>공식 문서와 현재 구현 방식을 대조한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-031 | 843–844 | 실제 결제 테스트는<br>Sandbox 또는 테스트 모드에서만 실시한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-11-032 | 846–847 | 실제 자금을 이동시키는 테스트는<br>실행하지 않는다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 원자 결제/환불/분쟁·미확정 hold·대사; 실제 제공자 Sandbox/은행 대사 미실행 | AUDIT_MAPPED |
| REQ-12-001 | 851–851 | 12. ADMIN MANAGEMENT SYSTEM | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-002 | 854–855 | WELMES의 운영자가<br>지속적으로 사업을 관리할 수 있는지 평가하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-003 | 857–858 | 관리자에게 필요한 기능을<br>실제 운영 업무 기준으로 검토한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-004 | 860–860 | A. Product Management | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-005 | 862–862 | - 상품 등록 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-006 | 863–863 | - 상품 수정 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-007 | 864–864 | - 대량 업로드 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-008 | 865–865 | - 상품 승인 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-009 | 866–866 | - 상품 상태 변경 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-010 | 867–867 | - 카테고리 관리 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-011 | 868–868 | - 브랜드 관리 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-012 | 869–869 | - 상품 중복 검사 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-013 | 871–871 | B. Buyer Management | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-014 | 873–873 | - 회원 목록 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-015 | 874–874 | - 사업자 승인 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-016 | 875–875 | - 국가별 필터 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-017 | 876–876 | - 구매 이력 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-018 | 877–877 | - 고객 상태 관리 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-019 | 878–878 | - 문의 이력 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-020 | 879–879 | - 계정 정지 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-021 | 881–881 | C. Order Management | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-022 | 883–883 | - 주문 확인 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-023 | 884–884 | - 견적 작성 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-024 | 885–885 | - 입금 확인 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-025 | 886–886 | - 발주 상태 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-026 | 887–887 | - 배송 상태 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-027 | 888–888 | - 취소 및 환불 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-028 | 889–889 | - 주문 메모 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-029 | 890–890 | - 관련 문서 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-030 | 892–892 | D. Supplier Management | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-031 | 894–894 | - 공급처 정보 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-032 | 895–895 | - 공급 조건 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-033 | 896–896 | - 공급 가능 상품 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-034 | 897–897 | - 공급 원가 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-035 | 898–898 | - 리드타임 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-036 | 899–899 | - 발주 이력 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-037 | 901–901 | E. Business Analytics | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-038 | 903–903 | - 신규 가입자 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-039 | 904–904 | - 승인율 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-040 | 905–905 | - 국가별 바이어 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-041 | 906–906 | - 견적 요청 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-042 | 907–907 | - 주문 수 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-043 | 908–908 | - 거래액 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-044 | 909–909 | - 객단가 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-045 | 910–910 | - 반복 구매율 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-046 | 911–911 | - 상품별 판매량 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-047 | 912–912 | - 카테고리별 매출 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-048 | 914–914 | F. Access Control | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-049 | 916–916 | - Super Admin | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-050 | 917–917 | - Admin | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-051 | 918–918 | - Operations | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-052 | 919–919 | - Sales | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-053 | 920–920 | - Support | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-054 | 922–923 | 실제 조직 규모에 비해<br>지나치게 복잡한 역할 체계는 피한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-055 | 925–927 | 관리자 기능의 접근 제어,<br>중요 작업 기록,<br>실수 방지 장치도 검증하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-12-056 | 929–931 | 가격 변경, 회원 승인, 환불,<br>대량 상품 변경에는<br>Audit Trail이 필요한지 평가한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 기존 관리자 기능/공급처/정산/RFQ와 잔여 운영 결정 구분 | AUDIT_MAPPED |
| REQ-13-001 | 935–935 | 13. UX/UI & CONVERSION OPTIMIZATION | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-002 | 938–939 | 현재 웹사이트를<br>글로벌 B2B 커머스 관점에서 평가하라. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-003 | 941–941 | 평가 기준: | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-004 | 943–943 | - Professionalism | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-005 | 944–944 | - Trust | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-006 | 945–945 | - Clarity | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-007 | 946–946 | - Usability | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-008 | 947–947 | - Navigation | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-009 | 948–948 | - Product Discovery | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-010 | 949–949 | - Accessibility | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-011 | 950–950 | - Mobile Experience | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-012 | 951–951 | - Conversion | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-013 | 952–952 | - Visual Consistency | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-014 | 954–954 | 특히 다음 질문에 답한다. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-015 | 956–956 | 1. 처음 방문한 사람이 WELMES의 사업을 즉시 이해하는가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-016 | 957–957 | 2. 일반 소비자용 쇼핑몰과 B2B 도매몰이 구분되는가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-017 | 958–958 | 3. 회원가입의 가치가 충분히 전달되는가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-018 | 959–959 | 4. 상품 검색이 효율적인가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-019 | 960–960 | 5. 브랜드별 탐색이 쉬운가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-020 | 961–961 | 6. 가격 비공개 이유가 명확한가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-021 | 962–962 | 7. 신뢰를 주는 기업 정보가 제공되는가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-022 | 963–963 | 8. 모바일에서도 주요 기능을 쉽게 사용할 수 있는가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-023 | 964–964 | 9. 페이지별 디자인 일관성이 유지되는가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-024 | 965–965 | 10. 거래 문의를 쉽게 보낼 수 있는가? | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-025 | 967–967 | 전체 페이지에 대해 다음을 검사한다. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-026 | 969–969 | - Typography | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-027 | 970–970 | - Color | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-028 | 971–971 | - Spacing | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-029 | 972–972 | - Grid | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-030 | 973–973 | - Alignment | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-031 | 974–974 | - Buttons | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-032 | 975–975 | - Forms | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-033 | 976–976 | - Modal | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-034 | 977–977 | - Dropdown | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-035 | 978–978 | - Navigation | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-036 | 979–979 | - Product Cards | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-037 | 980–980 | - Product Images | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-038 | 981–981 | - Error Messages | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-039 | 982–982 | - Loading States | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-040 | 983–983 | - Empty States | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-041 | 984–984 | - Responsive Layout | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-042 | 985–985 | - Keyboard Accessibility | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-043 | 987–987 | 디자인 방향: | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-044 | 989–989 | - Professional | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-045 | 990–990 | - Modern | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-046 | 991–991 | - Premium | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-047 | 992–992 | - Reliable | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-048 | 993–993 | - International | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-049 | 994–994 | - Clean | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-050 | 995–995 | - Business-oriented | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-051 | 997–998 | 단, 고급스러운 디자인이 반드시<br>복잡한 애니메이션을 의미하지는 않는다. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-052 | 1000–1002 | 기존 브랜드 아이덴티티를 존중하고<br>전면적인 리디자인이 필요한지<br>부분 개선으로 충분한지 판단하라. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-13-053 | 1004–1005 | 실제 구매 전환율에 영향을 미치는<br>사용성 문제를 우선 해결한다. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-14-001 | 1009–1009 | 14. TRUST & COMPANY CREDIBILITY | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-002 | 1012–1014 | 해외 바이어 입장에서<br>WELMES가 신뢰할 수 있는<br>일본 도매회사로 보이는지 분석하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-003 | 1016–1016 | 다음 항목을 확인한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-004 | 1018–1018 | - 회사명 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-005 | 1019–1019 | - 회사 소재지 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-006 | 1020–1020 | - 법인 관련 정보 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-007 | 1021–1021 | - 담당자 정보 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-008 | 1022–1022 | - 고객지원 연락처 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-009 | 1023–1023 | - 회사 이메일 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-010 | 1024–1024 | - 회사 소개 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-011 | 1025–1025 | - 사업 모델 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-012 | 1026–1026 | - 거래 절차 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-013 | 1027–1027 | - 배송 정책 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-014 | 1028–1028 | - 환불 정책 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-015 | 1029–1029 | - 개인정보 처리방침 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-016 | 1030–1030 | - 이용약관 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-017 | 1031–1031 | - 사업자 인증 절차 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-018 | 1032–1032 | - 상품 정품 관련 표현 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-019 | 1033–1033 | - 브랜드 및 공급처 관계에 관한 표현 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-020 | 1035–1036 | 사업자 신뢰도에 영향을 주는 요소를<br>정량적·정성적으로 평가한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-021 | 1038–1038 | IMPORTANT: | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-022 | 1040–1040 | 실제로 취득하지 않은 인증을 표시하지 않는다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-023 | 1042–1043 | 확인되지 않은 제조사 공식 대리점 지위를<br>암시하지 않는다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-024 | 1045–1047 | 거래 이력이 확인되지 않은 고객사 로고,<br>가짜 리뷰, 허위 수치, 허위 거래 실적을<br>생성하지 않는다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-025 | 1049–1050 | 실제 회사 이메일 도메인을<br>사용할 필요성도 평가하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-026 | 1052–1053 | 신뢰도 강화 방안을 제안하되<br>반드시 사실에 근거해야 한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-15-001 | 1057–1057 | 15. MULTILINGUAL & INTERNATIONAL UX | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-002 | 1060–1061 | 현재 지원하는 언어와<br>국가별 사용 경험을 조사하라. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-003 | 1063–1063 | 대상 언어 후보: | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-004 | 1065–1065 | - English | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-005 | 1066–1066 | - Japanese | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-006 | 1067–1067 | - Korean | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-007 | 1068–1068 | - Traditional Chinese | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-008 | 1069–1069 | - Simplified Chinese | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-009 | 1070–1070 | - Filipino | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-010 | 1072–1072 | 모든 언어를 무조건 추가하지 않는다. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-011 | 1074–1075 | 사업 우선순위와 실제 운영 가능성을<br>기준으로 언어별 필요성을 평가한다. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-012 | 1077–1077 | 검토 대상: | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-013 | 1079–1079 | - Locale Routing | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-014 | 1080–1080 | - Language Switcher | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-015 | 1081–1081 | - Translation Completeness | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-016 | 1082–1082 | - Product Translation | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-017 | 1083–1083 | - Metadata Translation | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-018 | 1084–1084 | - Currency Display | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-019 | 1085–1085 | - Date Format | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-020 | 1086–1086 | - Address Format | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-021 | 1087–1087 | - Validation Messages | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-022 | 1088–1088 | - Email Templates | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-023 | 1089–1089 | - Checkout Language | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-024 | 1090–1090 | - Search Language | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-025 | 1091–1091 | - Customer Support Language | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-026 | 1093–1093 | 특히 다음을 주의하라. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-027 | 1095–1095 | - 대만과 중국의 언어적 차이 | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-028 | 1096–1096 | - 일본 상품명의 고유 표기 | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-029 | 1097–1097 | - 브랜드명 번역 오류 | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-030 | 1098–1098 | - 상품 성분의 부정확한 번역 | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-031 | 1099–1099 | - 국가별 주소 입력 방식 | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-032 | 1100–1100 | - 무역 용어의 오역 | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-033 | 1102–1103 | 번역이 없을 때의<br>Fallback 동작도 확인하라. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-15-034 | 1105–1106 | 상품 관련 규제 정보나 성분 정보는<br>부정확한 자동 번역으로 게시하지 않는다. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-16-001 | 1110–1110 | 16. TECHNICAL SEO & ORGANIC ACQUISITION | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-002 | 1113–1115 | 해외 바이어가 검색엔진을 통해<br>WELMES를 발견할 수 있도록<br>전체 SEO 구조를 분석하라. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-003 | 1117–1117 | 점검 항목: | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-004 | 1119–1119 | - robots.txt | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-005 | 1120–1120 | - sitemap.xml | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-006 | 1121–1121 | - Canonical URL | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-007 | 1122–1122 | - hreflang | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-008 | 1123–1123 | - Meta Title | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-009 | 1124–1124 | - Meta Description | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-010 | 1125–1125 | - Open Graph | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-011 | 1126–1126 | - Structured Data | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-012 | 1127–1127 | - Product Schema | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-013 | 1128–1128 | - Organization Schema | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-014 | 1129–1129 | - Breadcrumb Schema | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-015 | 1130–1130 | - Indexation | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-016 | 1131–1131 | - Redirect | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-017 | 1132–1132 | - Pagination | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-018 | 1133–1133 | - Duplicate Content | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-019 | 1134–1134 | - Thin Content | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-020 | 1135–1135 | - Broken Links | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-021 | 1136–1136 | - Crawl Budget | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-022 | 1137–1137 | - Server Rendering | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-023 | 1138–1138 | - Internal Linking | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-024 | 1139–1139 | - Image Alt Text | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-025 | 1141–1142 | SEO 전략은 일반 소비자 검색어보다<br>B2B 구매 의도에 집중한다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-026 | 1144–1144 | 예시: | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-027 | 1146–1151 | Japanese cosmetics wholesale<br>Japan beauty products distributor<br>Japanese skincare bulk supplier<br>Wholesale Japanese sunscreen<br>Japanese personal care wholesale<br>Japan cosmetics export supplier | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-028 | 1153–1154 | 브랜드 관련 키워드는<br>상표 및 사실 관계를 고려한다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-029 | 1156–1157 | 상품 수가 많다는 이유만으로<br>저품질 SEO 페이지를 대량 생성하지 않는다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-030 | 1159–1161 | 검색 유입 이후<br>사업자 회원가입이나 거래 문의로<br>연결되는지를 평가한다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-031 | 1163–1163 | SEO 성과 지표: | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-032 | 1165–1165 | - Organic Traffic | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-033 | 1166–1166 | - Buyer Registration Conversion | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-034 | 1167–1167 | - Qualified Leads | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-035 | 1168–1168 | - RFQ Conversion | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-036 | 1169–1169 | - Order Conversion | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-16-037 | 1171–1173 | 단순 트래픽 증가가 아니라<br>실제 거래 가능성이 높은 바이어 확보를<br>목표로 한다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 색인/메타/구조화/robots/sitemap·검색 성과 측정 공백 | AUDIT_MAPPED |
| REQ-17-001 | 1177–1177 | 17. PERFORMANCE & SCALABILITY | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-002 | 1180–1180 | 전체 사이트의 성능을 측정하라. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-003 | 1182–1182 | Core Web Vitals: | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-004 | 1184–1184 | - LCP | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-005 | 1185–1185 | - INP | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-006 | 1186–1186 | - CLS | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-007 | 1188–1188 | 추가 항목: | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-008 | 1190–1190 | - TTFB | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-009 | 1191–1191 | - JavaScript Bundle Size | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-010 | 1192–1192 | - Image Optimization | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-011 | 1193–1193 | - API Latency | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-012 | 1194–1194 | - Database Query Performance | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-013 | 1195–1195 | - Cache Efficiency | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-014 | 1196–1196 | - Search Performance | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-015 | 1197–1197 | - Server Resource Usage | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-016 | 1198–1198 | - Error Rate | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-017 | 1200–1201 | 실제 페이지 및 API를 기준으로<br>측정값을 확보한다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-018 | 1203–1203 | 다음 환경을 고려한다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-019 | 1205–1205 | - Desktop | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-020 | 1206–1206 | - Mobile | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-021 | 1207–1207 | - Slow Network | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-022 | 1208–1208 | - Taiwan | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-023 | 1209–1209 | - South Korea | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-024 | 1210–1210 | - Philippines | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-025 | 1211–1211 | - Singapore | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-026 | 1213–1215 | 단, 해당 국가의 네트워크 환경을<br>실제 측정하지 못했다면<br>측정한 것처럼 보고하지 않는다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-027 | 1217–1218 | 약 6,000개 SKU를 기준으로<br>현재 성능을 평가하고, | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-028 | 1220–1220 | 향후 다음 규모도 검토한다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-029 | 1222–1222 | - 10,000 SKU | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-030 | 1223–1223 | - 30,000 SKU | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-031 | 1224–1224 | - 100,000 SKU | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-032 | 1226–1227 | 다만 현재 규모에서 불필요한<br>과도한 인프라 도입은 피한다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-17-033 | 1229–1230 | 성능 개선은 반드시<br>변경 전후의 측정값으로 검증한다. | [SEO_PERFORMANCE_AUDIT.md](SEO_PERFORMANCE_AUDIT.md) · 변경 전후 번들·실험실 성능·캐시·DB쿼리·확장성 한계 | AUDIT_MAPPED |
| REQ-18-001 | 1234–1234 | 18. SECURITY AUDIT | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-002 | 1237–1238 | WELMES는 사업자 정보,<br>도매가격, 주문정보 등을 취급한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-003 | 1240–1240 | 따라서 보안을 핵심 우선순위로 평가하라. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-004 | 1242–1242 | 검토 항목: | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-005 | 1244–1244 | - Authentication | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-006 | 1245–1245 | - Authorization | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-007 | 1246–1246 | - RBAC | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-008 | 1247–1247 | - IDOR | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-009 | 1248–1248 | - SQL Injection | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-010 | 1249–1249 | - XSS | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-011 | 1250–1250 | - CSRF | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-012 | 1251–1251 | - SSRF | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-013 | 1252–1252 | - Rate Limiting | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-014 | 1253–1253 | - Input Validation | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-015 | 1254–1254 | - Session Security | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-016 | 1255–1255 | - Cookie Security | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-017 | 1256–1256 | - CORS | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-018 | 1257–1257 | - Security Headers | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-019 | 1258–1258 | - File Upload Security | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-020 | 1259–1259 | - API Security | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-021 | 1260–1260 | - Secrets Management | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-022 | 1261–1261 | - Dependency Vulnerabilities | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-023 | 1262–1262 | - Database Permissions | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-024 | 1263–1263 | - Logging | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-025 | 1264–1264 | - Backup Security | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-026 | 1266–1266 | 특히 다음 공격 시나리오를 검증한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-027 | 1268–1268 | - 비승인 회원의 도매가격 접근 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-028 | 1269–1269 | - 일반 회원의 관리자 API 접근 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-029 | 1270–1270 | - 다른 바이어 주문정보 열람 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-030 | 1271–1271 | - 다른 바이어 견적서 접근 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-031 | 1272–1272 | - 주문 금액 조작 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-032 | 1273–1273 | - 수량 검증 우회 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-033 | 1274–1274 | - 관리자 승인 상태 변조 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-034 | 1275–1275 | - 비밀번호 재설정 악용 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-035 | 1276–1276 | - 파일 업로드를 통한 공격 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-036 | 1277–1277 | - 고객 데이터 노출 | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-037 | 1279–1281 | 프로젝트 소유자가 승인한<br>로컬·테스트 환경 범위에서만<br>보안 테스트를 수행한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-038 | 1283–1287 | 운영 사이트에 대해<br>파괴적 테스트,<br>무차별 대입,<br>서비스 장애를 유발하는 부하 테스트는<br>실행하지 않는다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-039 | 1289–1291 | 보안 취약점은<br>영향도와 재현 가능성을 기준으로<br>우선순위를 정한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-18-040 | 1293–1294 | 심각한 취약점은<br>기능 개발보다 우선 해결한다. | [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · 로컬 권한 행렬·웹훅·결제·비밀·의존성 검증; 운영 침투 테스트 미실행 | AUDIT_MAPPED |
| REQ-19-001 | 1298–1298 | 19. END-TO-END TESTING | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-002 | 1301–1302 | 실제 사용자를 가정해<br>구매 여정 전체를 테스트하라. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-003 | 1304–1304 | 최소 테스트 시나리오: | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-004 | 1306–1307 | SCENARIO A:<br>비회원 방문 → 상품 검색 → 상세 페이지 확인 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-005 | 1309–1310 | SCENARIO B:<br>신규 회원가입 → 이메일 인증 → 사업자 신청 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-006 | 1312–1313 | SCENARIO C:<br>관리자 로그인 → 사업자 승인 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-007 | 1315–1316 | SCENARIO D:<br>승인된 회원 → 도매가격 확인 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-008 | 1318–1319 | SCENARIO E:<br>승인되지 않은 회원 → 가격 및 주문 접근 차단 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-009 | 1321–1322 | SCENARIO F:<br>상품 선택 → 수량 입력 → 장바구니 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-010 | 1324–1325 | SCENARIO G:<br>MOQ 미충족 및 잘못된 구매 단위 입력 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-011 | 1327–1328 | SCENARIO H:<br>견적 요청 → 관리자 검토 → 견적 확인 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-012 | 1330–1331 | SCENARIO I:<br>주문 생성 → 결제 테스트 → 주문 상태 변경 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-013 | 1333–1334 | SCENARIO J:<br>품절 또는 공급 확인 필요 상품 주문 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-014 | 1336–1337 | SCENARIO K:<br>잘못된 통화 및 가격 조작 시도 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-015 | 1339–1340 | SCENARIO L:<br>다른 사용자 계정의 주문정보 접근 차단 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-016 | 1342–1343 | SCENARIO M:<br>모바일 환경 전체 구매 여정 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-017 | 1345–1346 | SCENARIO N:<br>다국어 전환 후 상품 및 주문 진행 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-018 | 1348–1349 | SCENARIO O:<br>결제 실패, 세션 만료, API 오류 후 복구 | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-019 | 1351–1352 | 존재하지 않는 기능은<br>테스트를 통과한 것으로 간주하지 않는다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-020 | 1354–1355 | 외부 API나 실제 결제가 필요한 테스트는<br>Mock, Sandbox, Test Database를 활용한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-021 | 1357–1357 | 각 테스트의 결과를 기록한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-022 | 1359–1359 | - PASS | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-023 | 1360–1360 | - FAIL | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-024 | 1361–1361 | - BLOCKED | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-025 | 1362–1362 | - NOT_IMPLEMENTED | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-19-026 | 1364–1365 | 가능하면 자동화 테스트를 추가하고<br>이후에도 반복 실행할 수 있도록 한다. | [B2B_WORKFLOW_AUDIT.md](B2B_WORKFLOW_AUDIT.md) · A–O 시나리오별 로컬 테스트와 외부 통합 BLOCKED 구분 | AUDIT_MAPPED |
| REQ-20-001 | 1369–1369 | 20. ANALYTICS & BUSINESS KPI | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-002 | 1372–1373 | WELMES의 실제 사업 성과를 측정할 수 있는지<br>분석하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-003 | 1375–1375 | 다음 Funnel을 기준으로 한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-004 | 1377–1386 | Visitor<br>→ Product View<br>→ Registration Start<br>→ Registration Complete<br>→ Business Approval<br>→ Price View<br>→ Add to Cart / RFQ<br>→ Order<br>→ Payment<br>→ Repeat Purchase | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-005 | 1388–1388 | 필요한 이벤트를 정의하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-006 | 1390–1390 | 예시: | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-007 | 1392–1403 | product_viewed<br>registration_started<br>registration_completed<br>business_application_submitted<br>business_account_approved<br>wholesale_price_viewed<br>add_to_cart<br>quotation_requested<br>checkout_started<br>order_created<br>payment_completed<br>repeat_order_created | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-008 | 1405–1406 | 기존 분석 도구가 있다면<br>이벤트 중복과 데이터 정확성을 확인한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-009 | 1408–1410 | 추적 이벤트에<br>개인정보나 민감한 가격 정보가<br>불필요하게 포함되지 않도록 한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-010 | 1412–1412 | 중요 KPI: | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-011 | 1414–1414 | - Qualified Buyer Leads | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-012 | 1415–1415 | - Registration Completion Rate | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-013 | 1416–1416 | - Approval Rate | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-014 | 1417–1417 | - First Order Conversion | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-015 | 1418–1418 | - RFQ to Order Conversion | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-016 | 1419–1419 | - Average Order Value | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-017 | 1420–1420 | - Repeat Purchase Rate | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-018 | 1421–1421 | - Gross Merchandise Value | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-019 | 1422–1422 | - Gross Margin | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-020 | 1423–1423 | - Customer Acquisition Cost | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-021 | 1424–1424 | - Revenue by Country | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-20-022 | 1426–1427 | 측정할 수 없는 지표는<br>필요한 데이터 구조부터 제안한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 퍼널·이벤트·KPI 정의/기존 구현/필요 데이터·동의/정확성 공백 | AUDIT_MAPPED |
| REQ-21-001 | 1431–1431 | 21. CRITICAL THINKING — 사업 구조 자체 검증 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-002 | 1434–1435 | 현재 WELMES의 운영 방식이<br>반드시 최선이라고 가정하지 않는다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-003 | 1437–1438 | 전체 시스템을 조사한 뒤<br>사업 모델 자체의 비효율도 분석하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-004 | 1440–1440 | 다음 사항을 검토한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-005 | 1442–1442 | 1. 모든 바이어에게 회원가입을 요구하는 방식이 최선인가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-006 | 1444–1445 | 2. 도매가격을 전부 비공개하는 것이<br>   신규 바이어 확보에 유리한가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-007 | 1447–1447 | 3. 즉시 주문과 견적 요청을 병행해야 하는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-008 | 1449–1450 | 4. 일반적인 장바구니 구조가<br>   국제 B2B 도매에 적합한가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-009 | 1452–1453 | 5. 약 6,000개 상품을 모두 판매 가능하게<br>   표시하는 전략이 합리적인가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-010 | 1455–1457 | 6. 공급 가능한 상품과<br>   공급 확인이 필요한 상품을<br>   명확히 구분해야 하는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-011 | 1459–1460 | 7. 국가별 상품 판매 가능 여부를<br>   다르게 운영해야 하는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-012 | 1462–1462 | 8. 대량 주문을 위한 별도 영업 프로세스가 필요한가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-013 | 1464–1465 | 9. WhatsApp, Email 등 외부 문의 채널과<br>   플랫폼 내 견적 시스템을 어떻게 연결해야 하는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-014 | 1467–1469 | 10. 신규 바이어 확보보다<br>    기존 바이어의 반복 구매 기능을<br>    먼저 개선해야 하는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-015 | 1471–1472 | 11. 상품별 마진 및 물류비를 고려할 때<br>    수익성이 낮은 거래를 방지할 장치가 필요한가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-016 | 1474–1475 | 12. 현재 운영 인력으로<br>    예상 주문량을 처리할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-017 | 1477–1479 | 13. 상품 수 증가보다<br>    공급 안정성과 구매 전환율 개선이<br>    더 중요한 단계인가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-018 | 1481–1482 | 14. 거래 국가별 운영을<br>    어디까지 표준화할 수 있는가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-019 | 1484–1485 | 15. 향후 공급처와 바이어가 증가할 때<br>    가장 먼저 병목이 발생할 부분은 어디인가? | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-21-020 | 1487–1489 | 각 항목을 비판적으로 평가하되<br>확인되지 않은 데이터를 근거로<br>단정적인 결론을 내리지 않는다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 사업 구조 질문 15개와 검증 가능한 가설/대안 | AUDIT_MAPPED |
| REQ-22-001 | 1493–1493 | 22. ISSUE CLASSIFICATION & PRIORITIZATION | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-002 | 1496–1496 | 발견한 문제를 다음 기준으로 분류한다. | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-003 | 1498–1498 | P0 — CRITICAL | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-004 | 1500–1500 | - 심각한 보안 취약점 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-005 | 1501–1501 | - 개인정보 유출 위험 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-006 | 1502–1502 | - 가격 및 결제 금액 변조 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-007 | 1503–1503 | - 주문 데이터 손상 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-008 | 1504–1504 | - 정상적인 거래가 불가능한 장애 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-009 | 1505–1505 | - 실제 금전적 피해 가능성이 높은 오류 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-010 | 1507–1507 | P1 — HIGH | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-011 | 1509–1509 | - 회원가입 실패 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-012 | 1510–1510 | - 사업자 승인 오류 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-013 | 1511–1511 | - 상품 검색 장애 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-014 | 1512–1512 | - 주문 프로세스 오류 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-015 | 1513–1513 | - 잘못된 상품 가격 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-016 | 1514–1514 | - 잘못된 재고 표시 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-017 | 1515–1515 | - 중요한 운영 기능 부재 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-018 | 1517–1517 | P2 — MEDIUM | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-019 | 1519–1519 | - 사용성 저하 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-020 | 1520–1520 | - 데이터 품질 문제 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-021 | 1521–1521 | - 불완전한 번역 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-022 | 1522–1522 | - SEO 구조 문제 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-023 | 1523–1523 | - 관리자 업무 비효율 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-024 | 1524–1524 | - 일부 반응형 레이아웃 문제 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-025 | 1526–1526 | P3 — LOW | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-026 | 1528–1528 | - 경미한 시각적 불일치 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-027 | 1529–1529 | - 낮은 영향도의 문구 개선 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-028 | 1530–1530 | - 부가적인 UX 개선 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-029 | 1531–1531 | - 선택적 기능 제안 | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-030 | 1533–1533 | 각 이슈에 다음 정보를 포함한다. | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-031 | 1535–1535 | - Issue ID | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-032 | 1536–1536 | - Severity | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-033 | 1537–1537 | - Category | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-034 | 1538–1538 | - Affected Page / API | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-035 | 1539–1539 | - Related Files | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-036 | 1540–1540 | - Description | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-037 | 1541–1541 | - Evidence | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-038 | 1542–1542 | - Business Impact | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-039 | 1543–1543 | - Root Cause | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-040 | 1544–1544 | - Proposed Fix | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-041 | 1545–1545 | - Implementation Complexity | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-042 | 1546–1546 | - Dependencies | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-043 | 1547–1547 | - Verification Method | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-044 | 1548–1548 | - Status | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-22-045 | 1550–1551 | 우선순위는 단순한 개발 편의성이 아니라<br>실제 사업 위험과 기대효과를 기준으로 정한다. | [ISSUE_REGISTER.md](ISSUE_REGISTER.md) · 추적 ID별 우선순위·근거·영향·원인·해결·복잡도·의존성·검증·상태 | AUDIT_MAPPED |
| REQ-23-001 | 1555–1555 | 23. IMPLEMENTATION STRATEGY | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-002 | 1558–1558 | 문제점을 정리하는 데서 작업을 끝내지 않는다. | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-003 | 1560–1561 | 안전하게 수정할 수 있는 항목부터<br>실제 코드 개선을 진행한다. | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-004 | 1563–1563 | 권장 작업 순서: | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-005 | 1565–1565 | PHASE 1 — DISCOVERY | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-006 | 1566–1566 | - 코드베이스 파악 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-007 | 1567–1567 | - 사이트 전체 분석 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-008 | 1568–1568 | - DB 및 API 분석 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-009 | 1569–1569 | - 운영 구조 파악 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-010 | 1570–1570 | - 이슈 목록 작성 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-011 | 1572–1572 | PHASE 2 — CRITICAL FIXES | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-012 | 1573–1573 | - 보안 문제 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-013 | 1574–1574 | - 가격 및 주문 무결성 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-014 | 1575–1575 | - 인증 및 권한 오류 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-015 | 1576–1576 | - 주요 기능 장애 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-016 | 1577–1577 | - 데이터 손상 위험 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-017 | 1579–1579 | PHASE 3 — BUSINESS WORKFLOW | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-018 | 1580–1580 | - 바이어 가입 및 승인 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-019 | 1581–1581 | - 가격 확인 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-020 | 1582–1582 | - 견적 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-021 | 1583–1583 | - 주문 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-022 | 1584–1584 | - 결제 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-023 | 1585–1585 | - 재고 및 공급처 관리 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-024 | 1587–1587 | PHASE 4 — DATA QUALITY | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-025 | 1588–1588 | - 상품 데이터 검증 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-026 | 1589–1589 | - 카테고리 정리 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-027 | 1590–1590 | - 브랜드 정리 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-028 | 1591–1591 | - 상품 상태 관리 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-029 | 1592–1592 | - 데이터 관리 자동화 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-030 | 1594–1594 | PHASE 5 — UX & INTERNATIONALIZATION | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-031 | 1595–1595 | - UI/UX 개선 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-032 | 1596–1596 | - 반응형 개선 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-033 | 1597–1597 | - 다국어 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-034 | 1598–1598 | - 기업 신뢰도 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-035 | 1599–1599 | - 고객 문의 전환 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-036 | 1601–1601 | PHASE 6 — PERFORMANCE & SEO | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-037 | 1602–1602 | - 성능 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-038 | 1603–1603 | - 검색 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-039 | 1604–1604 | - SEO | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-040 | 1605–1605 | - 캐싱 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-041 | 1606–1606 | - 접근성 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-042 | 1607–1607 | - 구조 개선 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-043 | 1609–1609 | PHASE 7 — VALIDATION | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-044 | 1610–1610 | - Unit Tests | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-045 | 1611–1611 | - Integration Tests | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-046 | 1612–1612 | - E2E Tests | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-047 | 1613–1613 | - Security Tests | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-048 | 1614–1614 | - Regression Tests | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-049 | 1615–1615 | - Build Validation | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-050 | 1617–1617 | PHASE 8 — RELEASE READINESS | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-051 | 1618–1618 | - 변경 내역 검토 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-052 | 1619–1619 | - 배포 위험 분석 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-053 | 1620–1620 | - DB Migration 계획 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-054 | 1621–1621 | - 롤백 방법 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-055 | 1622–1622 | - 운영 체크리스트 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-056 | 1623–1623 | - 남은 문제 보고 | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-057 | 1625–1627 | 각 Phase를 작은 작업 단위로 나누고,<br>관련 파일과 의존성을 파악한 뒤<br>순차적으로 수행한다. | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-058 | 1629–1629 | 대규모 변경을 한 번에 적용하지 않는다. | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-059 | 1631–1633 | 독립적인 변경은<br>가능한 한 작은 Commit 또는<br>검토 가능한 변경 단위로 관리한다. | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-23-060 | 1635–1636 | 기존 사용자 데이터와<br>현재 서비스의 동작을 보호한다. | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) · 사업 영향 순 단계·안전한 로컬 구현·금지된 운영 변경 구분 | AUDIT_MAPPED |
| REQ-24-001 | 1640–1640 | 24. DOCUMENTATION & DELIVERABLES | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-002 | 1643–1643 | 작업 결과는 다음 문서로 정리하라. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-003 | 1645–1645 | 문서 경로는 프로젝트 구조에 맞게 조정해도 된다. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-004 | 1647–1647 | docs/audit/EXECUTIVE_SUMMARY.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-005 | 1649–1649 | - 전체 진단 요약 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-006 | 1650–1650 | - 주요 사업 위험 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-007 | 1651–1651 | - 기술적 문제 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-008 | 1652–1652 | - 가장 중요한 개선 사항 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-009 | 1653–1653 | - 종합 평가 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-010 | 1655–1655 | docs/audit/BUSINESS_AUDIT.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-011 | 1657–1657 | - 사업 모델 분석 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-012 | 1658–1658 | - B2B 거래 구조 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-013 | 1659–1659 | - 운영상 문제 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-014 | 1660–1660 | - 수익성 관련 위험 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-015 | 1661–1661 | - 사업 개선 제안 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-016 | 1663–1663 | docs/audit/TECHNICAL_AUDIT.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-017 | 1665–1665 | - 아키텍처 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-018 | 1666–1666 | - 코드 품질 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-019 | 1667–1667 | - API | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-020 | 1668–1668 | - 데이터베이스 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-021 | 1669–1669 | - 성능 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-022 | 1670–1670 | - 테스트 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-023 | 1672–1672 | docs/audit/SECURITY_AUDIT.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-024 | 1674–1674 | - 보안 점검 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-025 | 1675–1675 | - 취약점 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-026 | 1676–1676 | - 영향도 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-027 | 1677–1677 | - 해결 상태 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-028 | 1678–1678 | - 추가 검증 사항 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-029 | 1680–1680 | docs/audit/PRODUCT_DATA_AUDIT.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-030 | 1682–1682 | - SKU 검사 결과 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-031 | 1683–1683 | - 데이터 누락 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-032 | 1684–1684 | - 중복 상품 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-033 | 1685–1685 | - 브랜드 및 카테고리 오류 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-034 | 1686–1686 | - 자동 수정 가능 항목 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-035 | 1688–1688 | docs/audit/B2B_WORKFLOW_AUDIT.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-036 | 1690–1690 | - 회원가입 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-037 | 1691–1691 | - 승인 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-038 | 1692–1692 | - 가격 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-039 | 1693–1693 | - 견적 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-040 | 1694–1694 | - 주문 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-041 | 1695–1695 | - 결제 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-042 | 1696–1696 | - 배송 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-043 | 1697–1697 | - 관리자 운영 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-044 | 1699–1699 | docs/audit/UX_UI_AUDIT.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-045 | 1701–1701 | - 전체 페이지 리뷰 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-046 | 1702–1702 | - UI 일관성 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-047 | 1703–1703 | - 사용자 경험 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-048 | 1704–1704 | - 구매 전환 개선 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-049 | 1705–1705 | - 모바일 사용성 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-050 | 1707–1707 | docs/audit/INTERNATIONAL_TRADE_REVIEW.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-051 | 1709–1709 | - 수출입 업무 구조 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-052 | 1710–1710 | - 배송 및 통관 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-053 | 1711–1711 | - Incoterms | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-054 | 1712–1712 | - 국가별 확인 사항 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-055 | 1713–1713 | - 사업 정책 결정 필요 항목 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-056 | 1715–1715 | docs/audit/SEO_PERFORMANCE_AUDIT.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-057 | 1717–1717 | - SEO 분석 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-058 | 1718–1718 | - 성능 측정 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-059 | 1719–1719 | - 검색 노출 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-060 | 1720–1720 | - 최적화 결과 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-061 | 1722–1722 | docs/audit/ISSUE_REGISTER.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-062 | 1724–1724 | - 모든 문제점 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-063 | 1725–1725 | - 심각도 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-064 | 1726–1726 | - 우선순위 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-065 | 1727–1727 | - 진행 상태 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-066 | 1728–1728 | - 수정 여부 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-067 | 1730–1730 | docs/audit/IMPLEMENTATION_ROADMAP.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-068 | 1732–1732 | - 단계별 개선 계획 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-069 | 1733–1733 | - 예상 난이도 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-070 | 1734–1734 | - 의존성 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-071 | 1735–1735 | - 검증 방법 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-072 | 1736–1736 | - 남은 작업 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-073 | 1738–1738 | docs/audit/CHANGELOG.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-074 | 1740–1740 | - 수정한 파일 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-075 | 1741–1741 | - 변경 목적 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-076 | 1742–1742 | - 주요 구현 내용 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-077 | 1743–1743 | - 테스트 결과 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-078 | 1744–1744 | - 배포 영향 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-079 | 1746–1746 | docs/audit/PRODUCTION_READINESS.md | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-080 | 1748–1748 | - 상용 운영 준비도 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-081 | 1749–1749 | - 미해결 P0/P1 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-082 | 1750–1750 | - 주문 및 결제 검증 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-083 | 1751–1751 | - 보안 검증 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-084 | 1752–1752 | - 데이터 검증 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-24-085 | 1753–1753 | - 배포 전 필수 확인 사항 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 13종 한국어 보고서 및 증거 파일 | AUDIT_MAPPED |
| REQ-25-001 | 1757–1757 | 25. FINAL ACCEPTANCE CRITERIA | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-002 | 1760–1760 | 다음 조건을 기준으로 결과를 평가한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-003 | 1762–1762 | 1. 주요 사용자 여정이 정상 작동한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-004 | 1764–1765 | 2. 회원 승인 및 가격 접근 권한이<br>   서버 측에서 검증된다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-005 | 1767–1768 | 3. 상품 가격과 주문 금액의<br>   무결성이 확보된다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-006 | 1770–1771 | 4. 상품 데이터 오류가 식별되고<br>   필요한 검증 절차가 마련된다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-007 | 1773–1774 | 5. 실제 재고와 공급 미확정 상태가<br>   혼동되지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-008 | 1776–1777 | 6. 국제 B2B 주문에 필요한 정보가<br>   적절한 시점에 수집된다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-009 | 1779–1780 | 7. 관리자에게 필요한<br>   핵심 업무 기능이 정리된다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-010 | 1782–1783 | 8. 모바일과 데스크톱에서<br>   주요 기능이 정상 작동한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-011 | 1785–1786 | 9. 주요 보안 취약점이 해결되거나<br>   명확하게 차단 및 보고된다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-012 | 1788–1788 | 10. 기존 기능에 대한 회귀 테스트가 통과한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-013 | 1790–1790 | 11. 변경 전후의 주요 성능을 비교한다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-014 | 1792–1793 | 12. 실제 구현되지 않은 기능을<br>    완료된 것으로 보고하지 않는다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-015 | 1795–1796 | 13. 미해결 이슈와 운영상 위험이<br>    명확하게 문서화된다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-25-016 | 1798–1799 | 14. 운영 환경 배포에 필요한<br>    위험 평가 및 롤백 계획이 마련된다. | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) · 최종 기준 15개별 제한과 출시 gate. 문서 존재만으로 완료 판정하지 않음 | AUDIT_MAPPED |
| REQ-15-035 | 1801–1802 | 15. WELMES의 실제 사업 구조에 적합한<br>    플랫폼 개선 방향이 제시된다. | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 13언어 로딩/SSR 격리/실패 fallback·국가 식별·숫자/통화·번역 진위 한계 | AUDIT_MAPPED |
| REQ-26-001 | 1806–1806 | 26. EXECUTION INSTRUCTIONS | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-002 | 1809–1809 | 지금부터 실제 프로젝트를 조사하고 작업을 시작하라. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-003 | 1811–1811 | STEP 1. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-004 | 1813–1815 | 프로젝트의 모든 주요 파일,<br>설정, 라우트, 데이터 모델,<br>API 및 비즈니스 로직을 분석한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-005 | 1817–1817 | STEP 2. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-006 | 1819–1820 | 현재 구현된 기능을 정확히 파악하고<br>웹사이트의 실제 동작과 대조한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-007 | 1822–1822 | STEP 3. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-008 | 1824–1825 | 전체 사이트 및 주요 구매 여정에서<br>발견한 문제를 기록한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-009 | 1827–1827 | STEP 4. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-010 | 1829–1831 | P0/P1 문제와<br>실제 거래를 방해하는 문제를<br>최우선으로 분류한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-011 | 1833–1833 | STEP 5. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-012 | 1835–1836 | 개선 작업을 독립적인 단위로 나누고<br>의존성과 위험을 평가한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-013 | 1838–1838 | STEP 6. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-014 | 1840–1840 | 안전하고 검증 가능한 변경부터 구현한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-015 | 1842–1842 | STEP 7. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-016 | 1844–1845 | 수정한 코드는 테스트하고<br>기존 기능에 문제가 발생하지 않는지 확인한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-017 | 1847–1847 | STEP 8. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-018 | 1849–1849 | 다음 우선순위 작업을 계속 진행한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-019 | 1851–1851 | STEP 9. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-020 | 1853–1854 | 현재 환경에서 안전하게 진행할 수 있는<br>작업이 완료되면 결과를 종합한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-021 | 1856–1856 | STEP 10. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-022 | 1858–1862 | 남은 작업,<br>외부 서비스 의존성,<br>사업자의 정책 결정이 필요한 사항,<br>운영 환경에서만 검증 가능한 사항을<br>명확히 구분해 보고한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-023 | 1864–1864 | IMPORTANT: | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-024 | 1866–1867 | 단순한 분석 보고서 작성으로<br>프로젝트를 종료하지 않는다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-025 | 1869–1870 | 분석 결과를 바탕으로<br>실제 개선과 검증을 수행한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-026 | 1872–1872 | 다만 다음 작업은 사전 승인 없이 수행하지 않는다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-027 | 1874–1874 | - Production Deployment | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-028 | 1875–1875 | - Production Database Mutation | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-029 | 1876–1876 | - Destructive Migration | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-030 | 1877–1877 | - Live Payment | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-031 | 1878–1878 | - Real Customer Notification | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-032 | 1879–1879 | - External Service Subscription | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-033 | 1880–1880 | - Purchase of Paid Services | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-034 | 1881–1881 | - Large-scale Product Data Replacement | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-035 | 1882–1882 | - Changes to Legal Policies | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-036 | 1883–1883 | - Changes to Confirmed Commercial Terms | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-037 | 1885–1886 | 작업 중 발견한 모든 문제를<br>임의로 해결되었다고 표시하지 않는다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-038 | 1888–1889 | 실제로 수정하고 검증한 항목만<br>COMPLETED로 기록한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-039 | 1891–1893 | 외부 접근, 인증 정보 또는<br>사업적 의사결정이 필요한 경우<br>BLOCKED 또는 DECISION_REQUIRED로 분류한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-26-040 | 1895–1897 | 단순한 사소한 질문으로<br>작업을 반복해서 중단하지 말고,<br>독립적으로 진행 가능한 작업은 계속 수행한다. | [CHANGELOG.md](CHANGELOG.md) · 조사→가설→수정→검증→보고의 수행 기록 및 미수행 조건 | AUDIT_MAPPED |
| REQ-27-001 | 1901–1901 | 27. FINAL REPORT FORMAT | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-002 | 1904–1904 | 최종 보고서에는 다음 내용을 포함한다. | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-003 | 1906–1906 | 1. WELMES 종합 진단 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-004 | 1908–1908 | 2. 현재 실제 구현되어 있는 기능 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-005 | 1910–1910 | 3. 실제 작동하지 않는 기능 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-006 | 1912–1912 | 4. 구현이 필요한 핵심 기능 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-007 | 1914–1914 | 5. 발견한 문제 전체 요약 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-008 | 1916–1916 | 6. P0/P1 주요 이슈 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-009 | 1918–1918 | 7. 직접 수정한 사항 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-010 | 1920–1920 | 8. 수정한 코드 및 파일 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-011 | 1922–1922 | 9. 테스트 결과 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-012 | 1924–1924 | 10. 상품 데이터 검증 결과 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-013 | 1926–1926 | 11. 보안 점검 결과 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-27-014 | 1928–1928 | 12. 성능 및 SEO 점검 결과 | [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) · 요청된 최종 보고 항목 20개와 실제 거래 가능 수준 평가 | AUDIT_MAPPED |
| REQ-13-054 | 1930–1930 | 13. UX/UI 개선 결과 | [UX_UI_AUDIT.md](UX_UI_AUDIT.md) · 화면·모바일·접근성·동선·오류 복구 실제 브라우저 회귀 | AUDIT_MAPPED |
| REQ-14-027 | 1932–1932 | 14. B2B 거래 프로세스 개선 결과 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-028 | 1934–1934 | 15. 관리자 운영 효율화 결과 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-029 | 1936–1936 | 16. 배포 전 필수 확인 사항 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-030 | 1938–1938 | 17. 아직 해결하지 못한 문제 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-031 | 1940–1940 | 18. 사업자 결정이 필요한 정책 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-032 | 1942–1942 | 19. 향후 개발 로드맵 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-033 | 1944–1944 | 20. 실제 거래 가능 수준에 대한 최종 평가 | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-034 | 1946–1947 | 평가 결과는 단순한 칭찬이나<br>모호한 표현으로 작성하지 않는다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-035 | 1949–1949 | 객관적인 근거를 제시한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-036 | 1951–1952 | 확인할 수 없는 내용은<br>확인하지 못했다고 명시한다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-037 | 1954–1954 | 최종 목표는 단 하나다. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-038 | 1956–1958 | "WELMES를 단순한 일본 상품 카탈로그가 아니라,<br>해외 바이어가 신뢰하고 반복적으로 거래할 수 있는<br>실제 글로벌 B2B 도매 플랫폼으로 만드는 것." | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
| REQ-14-039 | 1960–1961 | 이 목표를 기준으로 모든 문제를 분석하고,<br>필요한 개선을 실질적으로 수행하라. | [BUSINESS_AUDIT.md](BUSINESS_AUDIT.md) · 신뢰 정보·가짜 주소/조건 제거·회사 및 계약 서류 미확인 | AUDIT_MAPPED |
