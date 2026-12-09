# WELMES Partners — independent staging completion, 2026-12-09

This checkpoint supersedes the earlier completion/GO statements. It records what was executed, rather than inferring completion from a file or test count.

## Readiness

| Area | Result | Practical limit |
|---|---|---|
| Implementation Completeness | Core affiliate, review and settlement paths implemented and integrated | Existing working features were preserved. The fixes are additive migrations, UI connections, permission repairs and React lifecycle corrections. |
| Technical Readiness | Core Golden Paths verified on isolated staging; overall release acceptance remains pending | Paid-result evidence is a rollback-only simulation. A fresh Sandbox capture after this deployment, observed scheduler/alert delivery and representative service performance acceptance remain unverified. No unconditional Technical GO is issued. |
| Production Launch Readiness | NO GO / approval pending | Return-hold duration remains NULL. Country eligibility, tax/withholding, disclosure/privacy policy and the production rollout/real transfer require their own approval. These are separate from the resolved implementation defects. |

## Verified target and deployment

- Supabase: `welmes-staging`, ref `zkzxrpfmoskwhitkaudu`.
- Vercel: custom **staging** environment, deployment `dpl_GqT29gK1R9Y2VKtcSpiu7uxyHFHj`, observed Ready.
- Existing staging alias: https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app/admin?tab=affiliates
- Staging configuration matches that Supabase project and PayPal Sandbox. Production environments, APIs, funds and deployment were excluded.
- All 108 local migration versions are represented on staging, through `20270103_affiliate_outbox_resolved_refunds.sql`. This establishes history alignment; the fresh installs and post-apply checks provide the functional evidence.

## Structural defects resolved

1. The invoker review view joined an attribution table without an admin SELECT policy. HTTP 200 with an empty array hid real review rows. Migration 20261229 adds the staff policy and compatibility for older clients sorting by `id`; non-admin and anonymous regression checks remain denied.
2. The original closure RPC accepted a disposition without verifying its payment, delivery, refund allocation or commission evidence, and rejected every no-refund delivery exception. Migration 20261230 validates the disposition, disputes/capture status, provider refund, independent allocation, ledger target, delivery and returns before clearing the order review.
3. A pre-shipment partial refund could deadlock operations: closure required delivery while shipping rejected any review hold. Migrations 20261231 and 20270101 permit evidenced dispatch after verified independent refund allocation, expose that decision to the admin UI, and retain the payment/commission/payout hold until final review closure.
4. Hosted notifications had recipient/admin RLS but lacked the table read grant. Migration 20270102 restores SELECT without expanding the row policy or content-write permissions.
5. A delayed refund outbox event could create a new risk hold after independent allocation was already complete. Migration 20270103 recognizes reconciled allocations and the corresponding ledger target. Verified full refunds supersede stale paid events. No ledger record is overwritten.
6. The remaining 30 React Hooks diagnostics were resolved. Identity-bound forms remount when their owner changes; media/carousel state uses external-store subscriptions; initial async loads are cancellable; history exhaustion and order results are scoped to the current selection. Order filters hide prior-query results immediately. Lint rules remain enabled.
7. An absent optional list price rendered `¥NaN`. The product page now omits the missing comparison price and preserves the authoritative wholesale amount.

## Hosted financial evidence

The existing Sandbox full refund for `ORD-20261206-DA041` was independently checked: JPY 10,000 completed refund, approved principal allocation, +200/-200 commission net zero, cancelled order and no shipment. Admin A closed its review through the browser RPC; the order and audit record agree.

The existing JPY 3,000 Sandbox refunds for `ORD-20261207-8BFFD` and `ORD-20261207-E8FCC` had approved independent allocations. A premature closure was rejected with `FULFILMENT_DELIVERY_EVIDENCE_REQUIRED`. The QA recovery then used explicitly synthetic supply, dispatch and delivery evidence before closing each review through the guarded RPC. These records do not assert physical shipment or delivery.

The earlier `TEST-FR-20261208` visibility fixture was malformed: paid amount without items, payment reference, refund or shipment. It was retained and corrected to cancelled/unpaid with `staging_fixture_retired` audit evidence. No refund or delivery evidence was invented for it.

New QA partner `828fbd20-e168-4937-9b08-7fcdb76f48c8` issued product link `CvH5AIFoEDqJBacR`. Browser referral consent, cart and bank-transfer checkout created `ORD-20261208-4D115`, a JPY 50,000 order with one 200-bps attribution line. Its receipt reference is explicitly `STAGING-SIMULATED-WIRE-4D115`; delivery evidence is marked simulation. A temporary zero-day hold was used only for the QA confirmation and restored to NULL. The portal displayed JPY 1,000 available commission.

The partner submitted request `39169708-e9bc-4048-a7b7-5aa3ecdffef5` in the portal. Admin A reserved it in existing empty batch `2956c495-c6d0-49e8-946c-7b2b32f55a09`; the old partner's held request was excluded. Admin B independently approved. Admin A started processing and recorded an uncertain result. A third existing staging administrator reconciled the result as **failed / no transfer initiated**, releasing the reservation. The failed batch and all audit records remain. No persistent paid result or external transfer was recorded.

The current settlement month identifies a processing cycle: the request engine uses the available confirmed balance at request/batch time and does not filter commission confirmations by that month's end. The QA deliberately exercised that existing behavior. Before launch, approve whether this is the intended cycle policy or whether earnings must be cut off at month end; the latter requires a dated eligibility/reservation implementation and corresponding UI/fixtures. Do not describe the current month label as proof of an earnings-period cutoff.

Both the normal and recovered partner then passed `request → reservation → independent approval → processing → paid ledger` inside one staging transaction with explicitly simulated transfer evidence, followed by **ROLLBACK**. Total: JPY 2,000 across two partners. Self-approval and missing evidence were rejected; repeated paid recording was idempotent. This verifies the database transition, not actual receipt of money.

## Hosted worker evidence

Added `CRON_SECRET` only to Vercel staging as a Secret and redeployed. An authenticated worker POST returned HTTP 200 with `claimed=5, processed=5, deferred=0`; a second invocation returned all zero. Missing worker authorization returned HTTP 401. All 18 hosted outbox records are now processed; no high/critical risk flag is open, no fulfilment review remains and reservation net is zero. Return-hold days remain NULL and persistent payout ledger entries remain zero.

These were direct authenticated invocations through deployment protection. A scheduled invocation and delivery of an operational alert were not observed. Do not equate a configured cron expression with a running production scheduler.

## Regression evidence

| Check | Observed result |
|---|---|
| Fresh PostgreSQL 17.6 full suite, independent sessions | 675 passed, 0 failed, 0 skipped |
| Fresh PGlite affiliate integration, 108 migrations | 9 passed |
| Affiliate browser suite | 3 passed |
| Full browser audit | 127 passed, 0 failed; 1 optional analytics SSR build-variant test skipped |
| Account browser after query-scope repair | 13 passed |
| SSR HTTP | 13 passed |
| Full lint | Passed, no diagnostics |
| API TypeScript, project TypeScript, client/SSR/catalog build | Passed |
| Migration preflight and whitespace check | Passed |

Browser-test corrections preserve the user's removal of the Quick Links footer column. Navigation checks now use retained support/wholesale links; checkout fixtures target the actual `/api/affiliate-order` endpoint. A selected route's content is awaited before its loaded chunk is asserted. No failing assertion was suppressed.

Evidence: [machine-readable summary](../output/affiliate-phase-iii/2026-12-09-final/verification-summary.json), [staging DB snapshot](../output/affiliate-phase-iii/2026-12-09-final/staging-state.json), [full PostgreSQL log](../output/affiliate-phase-iii/2026-12-09-final/postgres-full-suite.log), [browser log](../output/affiliate-phase-iii/2026-12-09-final/browser-audit.log), and the remaining logs in that directory. QA scripts are in `scripts/staging-affiliate-*.sql`; they are not general-purpose migration installers.

## Remaining launch work

- Obtain written return/claim hold, country eligibility, tax/withholding, disclosure/privacy and payout-account collection policy. Keep automatic commission confirmation disabled by NULL policy until approved.
- Confirm the monthly processing-cycle versus earnings-cutoff policy. Preserve the current ledger behavior until that policy is decided; implement a cutoff if one is required.
- Complete the remaining technical acceptance evidence: a fresh PayPal Sandbox capture on the final deployment, provider replay/chargeback ordering as required by the release specification, observed schedule and alert delivery, and agreed service performance thresholds. Existing Sandbox records and local fixtures must retain their respective labels.
- Rehearse the approved manual-transfer procedure with the assigned maker/checker/reconciler and verifiable transfer proof. This continuation performed no actual transfer.
- Review the concrete staging change set and rollback procedure before separately authorizing production configuration, migrations, deployment and pilot activation. No further speculative SQL repair is needed for the resolved queue/migration issues.
