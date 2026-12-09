# Affiliate Production Change Set Review — 2026-12-09

Status: **DRAFT / NOT APPROVED / NOT DEPLOYABLE**. This is a review packet, not a production authorization. Production migration, deployment, policy activation, payout, refund, and transfer were not performed. The 24-hour observation and load testing remain excluded as directed.

## Current source and staging evidence

- Repository base: `main` at `1902ea7bf4a64c048525993066315f8d892a6f8a`, matching `origin/main` when inspected.
- The working tree is not a frozen release candidate. `git status --short` reported 250 changed, renamed, or untracked entries, including unrelated application, test, documentation, and generated evidence changes. Do not deploy this working tree as one unit.
- Intended staging project: Supabase `zkzxrpfmoskwhitkaudu`; Vercel alias `welmes-app-env-staging-welmes0001-8815s-projects.vercel.app`.
- Vercel reported staging deployment `dpl_DENwXTkMMzEwciTtRJberjEdxtNC` as Ready. It predates this local working-tree candidate; it does not prove the candidate is deployed.
- Vercel's latest listed production deployment was `dpl_5kF2d3endUcHDoUSzJYuJKghZ3nk`, Ready, created `2026-12-07 16:10 JST`, with aliases `welmes.business`, `www.welmes.business`, `welmes-app.vercel.app`, and the project production aliases. This is a candidate rollback target; deployment/source correspondence and the actual rollback procedure still require operator review.
- Read-only staging smoke at `2026-12-09T13:13:24Z` passed: all 118 local and remote migration versions matched through `20270113`; public status RPC returned HTTP 200; worker and monitor schedules were active; queue due count, open alerts, undelivered alerts, high-risk reviews, refund reviews, payout ledger entries, and reservations were zero. One failed payout batch remains from rollback-only reconciliation and is not transfer evidence. There are zero approved policies and `commission_return_hold_days` remains `NULL`.
- Artifact: [staging-readonly-smoke-2026-12-09.json](../output/affiliate-release/staging-readonly-smoke-2026-12-09.json). Production was not accessed by this smoke.
- Staging administrator UI smoke passed at `2026-12-09T13:43:56Z` after Chrome DevTools connected and the existing administrator session refreshed successfully. Eleven affiliate sections and the auxiliary FX/support endpoints returned HTTP 200. Release policies and partner clearances were empty, latest scheduled worker run succeeded, existing alert delivery/receipt timestamps were visible, and the failed batch had no transfer reference. No administrative forms or acknowledgments were submitted. See [browser smoke evidence](../output/affiliate-release/staging-admin-smoke-2026-12-09.json).

## Proposed migration delta

The local migration preflight passed with 118 ordered versions. Relative to the current base commit, the working tree contains four migration filename/version corrections followed by these 16 additive migrations. The complete ordered set must be regenerated and reviewed from the frozen release commit before use:

1. `202609169999_supply_pilot.sql` (renamed from `20260916_supply_pilot.sql`)
2. `202609209999_product_name_review.sql` (renamed from `20260920_product_name_review.sql`)
3. `202610039999_hide_source_price_from_buyers.sql` (renamed from `20261003_hide_source_price_from_buyers.sql`)
4. `202610269999_member_information_requests.sql` (renamed from `20261026_member_information_requests.sql`)
5. `20261229_affiliate_admin_attribution_read.sql`
6. `20261230_affiliate_fulfilment_review_guards.sql`
7. `20261231_partial_refund_fulfilment_resume.sql`
8. `20270101_partial_refund_dispatch_status.sql`
9. `20270102_authenticated_notifications_read.sql`
10. `20270103_affiliate_outbox_resolved_refunds.sql`
11. `20270104_affiliate_release_policies.sql`
12. `20270105_affiliate_month_end_cutoff.sql`
13. `20270106_affiliate_worker_monitor.sql`
14. `20270107_affiliate_release_reporting.sql`
15. `20270108_affiliate_policy_guard_consistency.sql`
16. `20270109_affiliate_approved_hold_duration.sql`
17. `20270110_affiliate_cutoff_negative_carry.sql`
18. `20270111_affiliate_snapshot_recovery.sql`
19. `20270112_affiliate_report_time_ranges.sql`
20. `20270113_server_read_grants.sql`

The version corrections are not yet reconciled against production history. Staging alignment does not establish production alignment. Do not use `supabase db push` against production until the exact production project and migration history are reviewed and the release set is frozen.

## Change-set boundary to freeze

The release candidate should contain only the affiliate runtime and user-facing changes, required migration sequence, affiliate worker/runtime code, affiliate-focused tests, migration/read-only verification tooling, the watchdog implementation and its dedicated workflow, deployment packaging rules required by that runtime, and release/operations documentation. Exclude unrelated catalog, registration, audit screenshot, temporary SQL, local QA fixture, and generated output changes unless a reviewed dependency explicitly requires them.

The current local candidate includes a hardened watchdog in `scripts/lib/affiliate-watchdog.mjs` with a separate 10-test suite. The existing [draft PR #1](https://github.com/welmes-git/welmes-app/pull/1) is still open and contains an older, 2-file implementation without that response-schema validation and error handling. It must not be treated as the reviewed copy of the local change. No PR merge, GitHub variable change, or watchdog schedule activation was performed.

## Policy and operations gates

- [AFFILIATE_POLICY_APPROVALS.md](AFFILIATE_POLICY_APPROVALS.md) remains DRAFT / NOT APPROVED. There are zero effective approved release policies. Required accountable owners, reviewed evidence/version, effective dates, and unresolved exceptions are not recorded for settlement, return/claim hold, country eligibility, tax/withholding, privacy, and advertising disclosure.
- No partner-specific independent tax and receiving-account clearances are recorded. Private references and independent reviewer approvals are required for each pilot partner.
- The alert recipient `welmes0001@gmail.com` is already configured. Staging opened/resolved email delivery and actual inbox receipt were verified previously and reconfirmed by the user in this continuation. Treat those as complete. Named operations primary/backup, response-time target, escalation route, and ongoing receipt ownership remain unassigned.
- The external watchdog decision remains pending. Current local workflow targets staging only, is disabled by default, and has no verified scheduled run or alert receipt from the GitHub workflow.
- The 24-hour observation, load tests, and hosted capacity measurement remain skipped, not passed. A release approver must explicitly accept those limits or commission separate tests.

## Environment and rollback review

Before a production change-set can be submitted for approval, record production variable **names and intended scope** in the approved secret store without copying values into this packet. At minimum reconcile the production Supabase project URL and public key, server-only service key, canonical public URL, payment environment and provider configuration, worker secret, scheduler authorization, and alert provider/sender/recipient. Confirm production points only to the production project and live payment settings; do not copy staging keys, Sandbox settings, or recipient test data.

The latest production deployment is identified as a candidate restore target, but it has not been validated as the correct source/configuration baseline for rollback. Production migration history, backup/PITR recovery proof, migration-specific forward-repair steps, and a named rollback operator remain unknown. Database recovery must preserve orders, provider references, immutable ledger, audit records, reservations, and payout reconciliation evidence. Treat migrations as forward-only until a migration-specific recovery plan is reviewed. Record the code rollback target and configuration restoration steps before approval.

Read-only Vercel inventory did identify the existing production variable names and scopes: `CRON_SECRET` (secret), `SUPABASE_SERVICE_ROLE_KEY` (secret), `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (also shared with Preview), `PAYPAL_CLIENT_SECRET` (secret), `PAYPAL_WEBHOOK_ID`, `PAYPAL_ENV`, and `VITE_PAYPAL_CLIENT_ID`, plus unrelated Search Console and traffic-analytics settings. No values were copied or inspected. The inventory does not verify that the Supabase URL points at the intended production project, that `PAYPAL_ENV` is Live, or that the PayPal identifiers belong to the expected app. The inventory also does not inspect Supabase Edge Function secrets for the affiliate worker and Resend. Those target and scope checks remain open.

No pilot country, partner IDs, maximum exposure, start/end window, stop thresholds, or rollout owner is approved. Keep affiliate activity closed for the first approved code/migration deployment; open only an independently approved pilot in the reviewed sequence. Actual money movement needs a separate maker/checker/reconciler workflow and approval.

## Required next evidence

1. Complete the signed policy register and independent partner clearances for the exact pilot.
2. Assign operations primary/backup, coverage, escalation and watchdog ownership; decide whether the staging watchdog PR/workflow should be updated and enabled.
3. Completed: restore Chrome DevTools and the existing admin session, then perform the existing-deployment read-only staging admin UI smoke. Repeat against the frozen candidate after its staging deployment.
4. Freeze an isolated release commit containing only the reviewed changes; rerun full tests, migration preflight, staging deployment and smoke against that exact commit.
5. Inspect production migration history, deployment rollback target, backup/recovery evidence, and variable names/scope. Add migration-specific rollback or forward-repair steps and named operators.
6. Complete the country/partner pilot limits and obtain a separate approval that names this exact commit, migration list, configuration diff, rollout sequence, and abort criteria.

Until those records exist, Production remains **NO GO**. This packet does not authorize staging deployment of the local candidate or any production change.
