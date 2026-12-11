# Affiliate launch policy approval register

Status: **DRAFT / NOT APPROVED**. These proposals are implementation inputs for company review, not legal or tax conclusions. No country, recipient or operational return policy is approved by this document.

## Current Production approval boundary — 2026-12-11

Read-only Production check13:40UTC: minimum payout¥1,000/JPY/Asia-Tokyo; return holdNULL; effective approved policies0 and partner clearances0; international/payout/acquisition/invitationsOFF. Active product rules0; dormant pilot-1 defaults direct200bps/indirect100bps do not mean active commission. Lifetime remains fixed100bps; first activation also locks future eligible product100bps, with prior snapshots/ledger protected. Settlement cutoff exists; a contractual transfer date/processing SLA/fee policy has not been approved.30-day hold and JP-first Pilot are proposals, not approvals. There is no approved payout country, including JP, and no approved withholding default.

Review the actual deployed Legal sources [terms](../src/content/legal/terms-ko.md) and [privacy](../src/content/legal/privacy-ko.md), especially their Lifetime appendices; older docs/legal copies omit that appendix. Named counsel/privacy/tax evidence, final version/language/effective date and independent administrative approval remain required. Do not publish these drafts as effective terms. The operational, professional and Pilot decisions are consolidated into [one final activation checklist](LIFETIME_AFFILIATE_RUNBOOK.md#operator-approval-checklist); this register is its evidence record, not a second activation authorization.

## Launch choices already supplied

- Public multi-country recruitment; only approved countries and cleared partners activate contract/link/accrual/payout boundaries.
- Initial capacity: 100 active partners, 50 concurrent users, 10,000 daily clicks; validate a threefold peak.
- Proposed return hold: 30 days after final evidenced delivery, or a longer applicable contract/claim window. Approval is required before the operational NULL setting changes.
- Existing hosting/scheduler resources first. No paid service purchase is authorized.
- The Lifetime member-referral rate is fixed at 100bps. The earlier 200bps direct and 100–300bps product pilot values are historical assumptions and are not Lifetime terms. Migration `20270117` also fixes future eligible product rules at 100bps on first activation while preserving prior order snapshots and financial entries. A finance/business owner must review and explicitly approve this existing boundary before activation; no current approval is recorded.
- Operations alert recipient: **welmes0001@gmail.com**, explicitly supplied by the user. Staging uses **WELMES Operations <alerts@welmes.business>**, from the Resend-verified `welmes.business` domain. Matching opened/resolved delivery IDs were observed in that Gmail inbox. The Resend credential is stored only in staging Supabase Secrets. Named backup ownership and incident response times still require an operations decision.
- The user reconfirmed receipt of the prior test messages in this continuation. Inbox configuration and staging delivery/actual receipt are **complete**; no new test email or recipient setup is required. The authenticated staging admin smoke also showed the existing opened/resolved delivery and receipt timestamps. Remaining operations decisions concern named primary/backup, coverage and escalation. GitHub external fault/dedup/recovery notifications are now verified; only native scheduled execution/recovery remains unaccepted.

## Latest operations evidence

The new external Watchdog sender key is Sending-access only for welmes.business and stored in GitHub Secrets; no existing mail credentials changed. Real external opened/resolved alerts reached operator Gmail, duplicate suppression and incident close passed. Native scheduled-run evidence is still missing and is not approved by receipt of dispatch alarms. Appoint primary/backup/escalation; human legal/privacy/tax/business approvals remain pending.

## Decisions requiring accountable approval

| Decision | Proposed behavior | Accountable owner | Evidence document | Effective date | Unresolved exceptions | State |
|---|---|---|---|---|---|---|
| Settlement cutoff | Confirmed before next month 00:00 JST, carry unpaid prior earnings; newer confirmations excluded; later negative adjustments can reduce payable | Finance/operations owner (name unassigned) | Worked examples and signed policy decision reference not recorded | Not set | Owner assignment, final examples, and independent approval | Pending |
| Payout minimum / transfer service | Retain ¥1,000/JPY threshold and carry-forward; monthly cutoff is not an automatic transfer date | Finance/operations owner (name unassigned) | Approved actual transfer day/processing SLA, payout rail and fee handling not recorded | Not set | Truthful deferred-first-payment disclosure and accrual-liability review before enrollment | Pending |
| Return/claim hold | 30-day proposal, longer contractual window wins; unresolved claim/dispute still holds payout | Legal/operations owner (name unassigned) | Buyer terms and partner contract review not recorded | Not set | Jurisdiction and product-specific claim periods | Pending |
| Country eligibility | Explicit two-letter country policy and permitted partner types; unknown countries held | Legal and finance owners (names unassigned) | Per-country eligibility and payout feasibility review not recorded | Not set | Residence/type, contract language, and payout rail for each launch country | Pending |
| Tax/withholding | Record applicable tax basis and required private documentation; do not hard-code an unreviewed tax rate | Licensed tax adviser and finance owner (names unassigned) | Signed tax decision and private-document handling reference not recorded | Not set | Invoice, withholding, reporting, and remittance responsibilities by country | Pending |
| Privacy | Exact data inventory, purposes, processor/cross-border transfer review, access controls, retention/deletion schedule and accounting exceptions | Privacy/legal owner (name unassigned) | Reviewed data inventory and retention decision not recorded | Not set | Processor, cross-border, deletion, and accounting exceptions | Pending |
| Advertising disclosure | Reviewed economic-interest wording, placement and channel/language requirements for each launch country | Legal and marketing owners (names unassigned) | Approved wording and placement reference not recorded | Not set | Country, channel, and language coverage | Pending |
| Receiving account | Private payout profile reference; no bank account/tax document in public or analytics data | Independent finance reviewer (name unassigned) | Private account verification evidence not recorded per partner | Not set | Partner-specific verification and secure evidence-store access | Pending per partner |
| Alert ownership | Supplied primary address and verified sender are configured; separate delivery/receipt records | Operations primary and backup (names unassigned) | Gmail receipt evidence exists; backup and response-coverage record not recorded | Not set | Named backup, response time, and escalation coverage | Primary delivery verified; backup/coverage pending |
| Lifetime/product rate boundary | 100bps on eligible Lifetime purchases; first activation also fixes subsequent eligible product rules at 100bps; historical order rates and ledger stay unchanged | Finance/product owner (name unassigned) | Migration `20270117_affiliate_lifetime_rate_boundary.sql`, SHA recorded in the current release report; decision document/signature absent | Not set | Confirm this forward product-affiliate rate impact, its effective date, affected active rules and partner notice | Pending before activation |

## Final terms review matrix

The existing Korean legal appendix and privacy appendix are the review drafts; do not publish them or assign an effective date until the named owners approve.

| Topic | Current draft / implementation match | Required decision |
|---|---|---|
| Lifetime meaning and 1% | No inactivity/time expiry; direct member referral, eligible item amount, JPY line-level floor; shipping/tax/duties excluded | Definition and jurisdiction wording; no unconditional payout on every order |
| Attribution and duplication | First valid new-account referral, existing-member backfill forbidden, valid product-line attribution first, one economic commission | Exact eligibility/exclusions and link consent copy |
| Cancel/refund/chargeback | Existing append-only adjustment, holds, independent allocation/review; paid history retained | Contractual offset/recovery and claim window, including negative balances after termination |
| Account change / re-registration | Auth member identity carries referral; email/device/cookie changes do not reassign it; no business-wide account merger or organization referral exists | Deletion/re-registration, fraud identity review, account transfer/succession, duplicate accounts of one business and appeals |
| Privacy retention and cross-border processing | Signed first-party cookie, hashed touch, opaque referral IDs and aggregate reports; no customer contact/order contents shown to partners | Data purposes, legal basis, retention/deletion schedule, processors and international transfers, statutory exceptions |
| Rights / program termination | Existing relation and finance facts remain protected when acquisition is disabled | Surviving lifetime rights if company/program/service ends; termination notice, accrued balances and remedy/appeals |
| Advertising and overseas payouts | Disclosure examples are drafts; country/type policy and independent tax/account clearance guards exist | Approved channel/language text, launch countries/JPY rail, invoicing, withholding/reporting and private evidence storage |

All rows remain **PENDING HUMAN REVIEW**. UI or database approval fixtures are not legal/privacy/tax approval. The fixed 1% Lifetime policy does not authorize retroactively rewriting a 2% or 1–3% historical order snapshot.

## Recording approved decisions

Before submitting or approving each policy, complete every register field above: named accountable owner, evidence document/version, effective date, and explicit unresolved exceptions (write “None” only when the reviewer confirms none). Use Affiliate Center → Release policies to submit the kind, country/global scope, version, effective/expiry time, private document reference and decision JSON. Record the human approver and signed evidence in the referenced document. Another administrator approves; self-approval is denied. Country decisions contain `partner_types` and `payout_currency: "JPY"`; settlement basis is `confirmed_before_month_end`; return-hold decision uses `days: 30` only after approval. If a required register field is missing, keep the decision pending and do not infer approval from an RPC record.

Use Partner clearances to submit a country-policy ID plus private tax/payout-profile references, then require independent approval. Reference stores must have staff-only access; the affiliate application must never become a repository for bank or tax documents.

Record named human approvers and signed/reviewed evidence in the referenced document. An administrator clicking Approve is not a substitute for the legal/tax review. Suspension or expiry blocks new activity and payout eligibility without deleting historical orders, adjustments or audit rows.

Do not issue a production GO until every intended launch country and every required global policy has an effective approval and the operations recipient has confirmed receipt.

## Review packet — proposed, not approved

Finance should approve concrete month-end examples: a November confirmation before December 1 00:00 JST is eligible for the November batch; a confirmation after that instant waits for a later batch; unpaid earlier earnings carry forward; a later refund or negative balance reduces the next payable amount. Immutable batch allocations prevent a line from being reserved twice. The implemented cutoff is available for review, but its company policy remains pending.

Operations/legal should determine whether 30 days from the last evidenced delivery covers each product, contract and destination. Longer contractual claim periods and unresolved returns/disputes must continue to hold the affected partner. No physical delivery is inferred from payment. NULL remains the staging operational hold until this decision has written approval.

For each proposed country, record the permitted individual/business partner types, contract language, advertising disclosure wording, payout rail and JPY acceptance, recipient verification, required tax documents, withholding/invoice responsibilities, and restrictions determined by the responsible adviser. A public recruitment page does not approve link issuance, commission confirmation or payout for an unapproved country. Do not fill unknown rates or eligibility with a default.

The privacy reviewer should approve the following actual inventory and retention schedule before activation:

| Data | Purpose and access | Retention decision needed |
|---|---|---|
| Partner contact, business/country and channel details | Enrollment/contract review; owner and authorized staff | Rejected-application deletion window and active/terminated contract retention |
| Opaque referral cookie and qualified session hash | Consented attribution; cookie uses a signed HttpOnly token; browser report excludes buyer identity | Cookie/session expiry versus evidence retention and consent revocation handling |
| Order-line rate snapshot, ledger and payout allocation | Accounting and reconciliation; scoped partner reporting and staff access | Statutory accounting retention, dispute holds and deletion exceptions |
| Tax and receiving-account document references | Private finance review; underlying documents must remain staff-only | Approved secure document store, access review, deletion and cross-border processing |
| Worker/alert/audit identifiers | Operational response and accountability; administrators only | Log retention and primary/backup access. Alert emails omit partner/payment details |

Human review evidence must identify the accountable person, reviewed document version, effective date, jurisdictions and remaining exceptions. Submit that evidence reference through Release policies and obtain an independent administrator decision. Test-account approval and synthetic test fixtures are never company legal/tax approval.
