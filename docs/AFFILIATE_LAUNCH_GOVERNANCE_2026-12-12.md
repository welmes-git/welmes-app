# WELMES Affiliate operating authorization — 2026-12-12

공개 범위: **일본 사업자 참여 신청·신청 상태·소개/FAQ·공개 이용 안내·기존 관리자 파트너 관리**. 수익 활동과 실제 지급은 별도입니다. 운영자가 명시적으로 위임한 관리자 한 명이 새 운영 정책을 승인할 수 있고, 승인 방식은 `authorized_operator`로 기록합니다. 공동대표나 전문가의 이름을 대신 넣지 않습니다. 전문가 서면 의견과 모든 정책의2인 승인은 모든 제휴 프로그램에 일률적으로 적용되는 법적 요건이 아닙니다. 실제 개인정보 보호·광고 표시·계약 및 지급기한·금융 무결성 의무는 유지합니다.

Authority: the operator explicitly approved governance simplification and staged Production publication in this conversation. This policy replaces the earlier blanket expert-letter/two-admin prerequisite **for ordinary operating-policy adoption, information and application intake**. It does not assert any absent expert opinion or co-representative review. Earlier pending/synthetic approvals remain unchanged.

## What is actually mandatory

| Category | Requirement and scope | Launch treatment |
|---|---|---|
| A — law/contract | Truthful availability, clear contract terms before compensated activity, applicable advertising disclosure; APPI purpose notice before application collection, appropriate safeguards/processor oversight and lawful foreign handling; applicable statutory/contract payment deadlines | Applies to the activity actually offered. New application notice publishes the operator, purpose, fields, processing destinations, retention and rights contact. Application is a review request with no appointment, promotion authorization, permanent referral or remuneration promise. No fee, bank details or tax documents. |
| B — security/financial integrity | Auth and RLS, private records, admin-only mutations, immutable financial/referral snapshots, exactly-once accrual/refund, self-referral controls, provider webhook signatures, audit trail, backup, healthy service | Kept. No new customer referral, order, ledger or transfer for testing. Keep monetary flags OFF during intake. |
| C — company policy | Expert written opinion as universal launch acceptance; independent reviewer for every release-policy row; requiring tax/payout clearance before a public guide; coupling portal visibility to all earning approvals | These are project acceptance choices, not laws requiring every affiliate site to obtain a lawyer's letter or two approvals. Public/application flags already have an audited single-admin RPC, so no security predicate or old review row needs rewriting to publish intake. |
| D — before actual payout, or earlier if necessary for lawful obligations | Payee/tax/bank verification; true month-end/virtual-payout/post-payout-refund evidence; separate first-payment authorization and independent payout/batch approval | Actual payouts remain OFF. A payment gate cannot extend an already accrued legal debt. Before earning opens, the operator must be able to satisfy each eligible contract/payment deadline, including any small-balance/hold exception. |
| E — maintenance | Physically delete revoked Staging HS256 after2027-01-11, routine policy review and backup maintenance | Not a publication blocker. The key is already revoked and rejected. |

The evidence supports classifying the **universal expert letter** as C: the APPI purpose-notice and safeguards rules, Japanese stealth-advertising rules, and applicable remuneration statutes regulate conduct and outcomes; the cited project sources do not establish a requirement for every affiliate programme to obtain a written professional opinion before publishing guidance or receiving applications. Advice remains useful for ambiguous business-specific conclusions. Do not describe its absence as a universal statutory prohibition.

Primary sources already reviewed: [APPI general guidance](https://www.ppc.go.jp/personalinfo/legal/guidelines_tsusoku/), [foreign handling](https://www.ppc.go.jp/personalinfo/legal/guidelines_offshore/), [advertising](https://www.caa.go.jp/policies/policy/representation/fair_labeling/stealth_marketing/), [Freelance Act](https://laws.e-gov.go.jp/law/505AC0000000025), [取適法](https://laws.e-gov.go.jp/law/331AC0000000120). New narrowly relevant authority: [Companies Act349](https://laws.e-gov.go.jp/law/417AC0000000086) describes representative authority; it does not make every operational website change a joint-signature act. Registry evidence identifies 金居大太郎 and 金旻奎 as representative directors. The available articles PDF is only its final page, so this work does not certify all private governance restrictions. The operator's explicit delegated authorization is sufficient for the non-remunerative operational change executed here; financial/contract acts outside that scope are not inferred.

## Code, flag and policy boundaries

| Existing condition | Classification | Current treatment |
|---|---|---|
| `program_public`, `applications_open`, portal visibility | C | Single real operator/admin authorization; ON for intake. |
| Authenticated applicant, admin-only mutations, owner-only application/report RLS | B | Required and unchanged. |
| JP/business-only scope;1% rate;¥1,000 minimum;JST month end/15th/30-dayhold;24-hour attribution | C business choices, with A mandatory deadlines taking precedence | Intake JP/business guard active. Earning choices are not a universal law; no active earning rights created. |
| Country/privacy/disclosure/tax release-policy records, universal professional letter and two-reviewer rule | C evidence/approval architecture; actual applicable privacy/advertising/tax duties are A | New OPERATOR- policies may use explicitly authorized single-admin mode. No professional-review fiction. Existing independent records retained. |
| Approved account and actual eligible product/one-percent rate boundary | C eligibility and B snapshot integrity | No fabricated eligible account/product. Existing active snapshots and historical rates preserved. |
| Payee/tax/bank clearance, independent payout batch/refund review | B/D; legal tax/payment obligations are A | Retained for money-sensitive activity. Not required for reading guidance or submitting an application. |
| `link_creation_enabled`, `invitation_links_enabled`, `lifetime_acquisition_enabled`, `attribution_enabled`, `direct_commission_enabled` | C staged release controls over A contract/privacy obligations and B financial history | OFF until the actual compensated agreement, participant/product scope and payment-deadline route are ready. |
| Indirect commission, campaign, cross-device and B2B quote flags | C product/scope decisions, with any additional data duties A | OFF; no new feature development. |
| `payout_requests_enabled`, `international_payouts_enabled`, first-payout acceptance | B/D and C scope; applicable legal payment deadlines A | OFF; intake creates no remuneration debt. No blanket exemption from debts once earning begins. |
| JWT revocation/RLS/webhook signatures/idempotence/immutable ledger and referrals | B | Kept. No credential/security weakening. |
| Purpose/retention/rights notice and processor safeguards; actual secure backups | A/B | Scoped intake notice published and90-day active-application cleanup scheduled; consent receipts/backups accurately distinguished. |
| Physical removal of already-revoked Staging signing key | E | Separate maintenance after2027-01-11. |
|713regression/12,000load/Pilot/Watchdog acceptance | C internal quality acceptance | Completed evidence reused; no full rerun. |

## Operating decisions and controls

- **Information, application intake and guide publication:** one authorized operator/admin, named version, effective date and reason. Use existing `admin_set_affiliate_flags` under the real logged-in administrator. Its audit entry is the new operative intake decision; new operating policies use their own explicit authorization mode. Do not relabel it as independent review. `program_public` and `applications_open` may be ON with every monetary flag OFF.
- **Application workspace:** authenticated applicant sees only their own application under existing RLS. Pending/unapproved users get status and guidance, not invented earnings. Guides are public. Existing approved-partner reports remain private.
- **Compensated activity:** keep one-percent rate boundary, exact product eligibility, no duplicate/self-referral, existing relationship protection and applicable contract/privacy/payment readiness. A new `admin_authorize_affiliate_operating_policy` route permits the company-authorized administrator to adopt NEW OPERATOR- policy versions with `approval_mode=authorized_operator`, recording that same real administrator as authorizer. It reuses the existing policy validation and hold-setting behavior. Old pending/independent records remain unchanged; it never labels the decision independent or professional. Tax/payee clearance and actual payout/refund controls remain separate. No earning policy is authorized by an information-only intake decision.
- **Funds and payee changes:** existing independent payout review, reconciliation and `FIRST PAYOUT GATE` remain. No actual transfer or payout request is authorized by public intake.

## Executed publication boundary

New application version `application-2026-12-12` covers Japan/business intake only; the server validates that scope, so editing the form cannot expand it. Submission creates only an application and notice receipt. Active partner accounts, links, referrals and commissions require their existing separate actions.

Unconverted records of **this new intake version only** expire after90days without update. Scheduled deletion leaves prior applications, immutable notice receipts, converted partners, referrals and financial history intact. Receipts contain the account/version/time and are retained with the account; they are not a monetary programme agreement. Existing encrypted backups retain their actual separate process: no false promise of immediate backup erasure. Withdrawal/correction/deletion contact: welmes0001@gmail.com.

New notices are available in English/Japanese/Korean; other interface languages use clearly identified English. The earlier full-store legal draft is not represented as an approved final earning contract.

## Minimum decisions before earning opens

1. State the actual party/partner/product scope and binding earning/termination/refund/privacy terms, including rights retention. Obtain participant acceptance; a professional signature is not a universal requirement.
2. Establish actual country/processor oversight and referral-data deletion handling for the additional referral processing. Intake authorization does not authorize permanent tracking.
3. Have a documented route to meet the earliest applicable payment deadline while first payment remains gated. Where the current minimum/hold guards cannot meet a mandatory deadline, exclude that partner/contract until a lawful route exists.
4. Record the authorized decision under the applicable genuine governance method and approve actual eligible partners/products. No synthetic customer, false reviewer or arbitrary product eligibility.

No whole-suite,load,Pilot or Watchdog acceptance rerun is required. Focused intake boundary/retention checks,build and bounded deployed smoke suffice.
