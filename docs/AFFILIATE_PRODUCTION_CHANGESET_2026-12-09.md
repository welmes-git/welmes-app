# Affiliate Production Change Set Review — 2026-12-09

Historical review status on 2026-12-09: **DRAFT / NOT APPROVED / NOT DEPLOYABLE**. The review record below describes that checkpoint. The user subsequently authorized the closed-feature Production code/migration deployment and deferred the listed policy/operations reviews. That deployment is now complete; current status and follow-up work are recorded in [the 2026-12-10 deployment record](AFFILIATE_PRODUCTION_DEPLOYMENT_2026-12-10.md). Policy/pilot activation and money movement remain separate future work.

## Current source and staging evidence

- Repository base: `main` at `1902ea7bf4a64c048525993066315f8d892a6f8a`, matching `origin/main` when inspected.
- The original working tree contained 250 changed, renamed, or untracked entries, including generated evidence and temporary SQL. An isolated local candidate is now frozen at `f40ac79627dd9fb268b18b8aedf3093ecedcfb3d` in `/tmp/welmes-affiliate-release-candidate-7uwytko2`. It has 89 changed files relative to the base. The original working-tree index and branch were preserved. Review [the hash manifest](../output/affiliate-release/candidate-manifest-2026-12-09.json) and [exact patch](../output/affiliate-release/candidate-2026-12-09.patch); the [Git bundle](../output/affiliate-release/candidate-2026-12-09.bundle) was verified successfully.
- Intended staging project: Supabase `zkzxrpfmoskwhitkaudu`; Vercel alias `welmes-app-env-staging-welmes0001-8815s-projects.vercel.app`.
- The frozen candidate was deployed to Vercel **staging** as `dpl_2sAmM1FfcqLo6Zx1zKmzeLop4cv2` (`welmes-j28vm528k-welmes0001-8815s-projects.vercel.app`), Ready, with the existing staging alias. Production aliases were unchanged.
- Vercel's latest listed production deployment was `dpl_5kF2d3endUcHDoUSzJYuJKghZ3nk`, Ready, created `2026-12-07 16:10 JST`, with aliases `welmes.business`, `www.welmes.business`, `welmes-app.vercel.app`, and the project production aliases. This is a candidate rollback target; deployment/source correspondence and the actual rollback procedure still require operator review.
- Read-only staging smoke was rerun after candidate deployment and passed: all 118 local and remote migration versions matched through `20270113`; public status RPC returned HTTP 200; worker and monitor schedules were active; queue due count, open alerts, undelivered alerts, high-risk reviews, refund reviews, payout ledger entries, and reservations were zero. One failed payout batch remains from rollback-only reconciliation and is not transfer evidence. There are zero approved policies and `commission_return_hold_days` remains `NULL`.
- Artifact: [staging-readonly-smoke-2026-12-09.json](../output/affiliate-release/staging-readonly-smoke-2026-12-09.json). Production was not accessed by this smoke.
- Staging administrator UI smoke was repeated on the deployed candidate at `2026-12-09T14:00:24Z` after Chrome DevTools connected and the existing administrator session refreshed successfully. Eleven affiliate sections and the auxiliary FX/support endpoints returned HTTP 200. Release policies and partner clearances were empty, latest scheduled worker run succeeded, existing alert delivery/receipt timestamps were visible, and the failed batch had no transfer reference. No administrative forms or acknowledgments were submitted. An unauthenticated `/api/affiliate-outbox` request correctly returned HTTP 401. See [browser smoke evidence](../output/affiliate-release/staging-admin-smoke-2026-12-09.json).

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

This is the source-control delta, not the production SQL delta. Production ref `thookpcnwjbtjoiyzesh` has 96 public tables including existing commerce tables, but the migration ledger and checked affiliate tables/functions are absent. Historical approved 2026-12-05 evidence lists ten already-applied migrations through `20261212`; every recorded file hash still matches. The proposed production dependency sequence is therefore **32 migrations from `20261213` through `20270113`**, recorded with ordered hashes in [proposed-production-migrations-2026-12-09.json](../output/affiliate-release/proposed-production-migrations-2026-12-09.json). Do not replay all 118 files or apply only the final 16.

The hash-pinned 32-migration bundle was applied successfully in one transaction to the private current 2026-12-09 native production dump. The existing `affiliate_fulfilment_reviews` view was replaced as intended. Before/after hashes for **all 133 existing tables / 71,165 rows** match; orders, items, members, products and storage metadata counts remain unchanged. All affiliate flags remain closed, approved policies are zero, and return hold is NULL. See [current snapshot migration rehearsal](../output/affiliate-release/current-snapshot-bundle-rehearsal-2026-12-09.json) and [proposed SQL bundle](../output/affiliate-release/proposed-production-apply-2026-12-09.sql).

A fresh production native database dump used a single consistent PostgreSQL snapshot. **8,979 Storage objects** were downloaded and individually hash/size checked; their manifest remained stable and matched the database dump. The dump, objects, schema metadata and rehearsal evidence were sealed into an AES-256-GCM archive; authenticated decrypt verification passed. Plaintext database/storage exports, local restore cluster and copied DB connection file were removed. The archive SHA-256 was verified after copying it to iCloud Drive, and File Provider reports it uploaded, current and downloaded. Archive: [backup evidence](../output/affiliate-release/fresh-production-backup-2026-12-09.json).

## Frozen local change-set boundary

The candidate includes the affiliate runtime and user-facing changes, required migration sequence, worker/runtime code, affiliate tests, migration/read-only verification tooling, watchdog and its dedicated workflows, deployment packaging rules, and release/operations documentation. It also carries the previously verified shared React Hooks/authentication/query-state corrections, missing comparison-price correction, and browser regression fixture fixes required for the full-project lint/build and commerce checks. Those dependencies are explicit in the patch. Generated images, output artifacts, credentials, temporary SQL, Sandbox mutation helpers, and deferred load/soak tooling were excluded.

The current local candidate includes a hardened watchdog in `scripts/lib/affiliate-watchdog.mjs` with a separate 10-test suite. The existing [draft PR #1](https://github.com/welmes-git/welmes-app/pull/1) was updated to commit `a178be756ed73d5d5bd1a2b0359a5fc689e24104`, and its four updated files were verified against the local tested sources. Dedicated Node 24 watchdog tests passed on GitHub for push (run `48320753933`) and PR (run `48320760773`). No PR merge, GitHub variable change, or watchdog schedule activation was performed.

## Policy and operations gates

- [AFFILIATE_POLICY_APPROVALS.md](AFFILIATE_POLICY_APPROVALS.md) remains DRAFT / NOT APPROVED. There are zero effective approved release policies. Required accountable owners, reviewed evidence/version, effective dates, and unresolved exceptions are not recorded for settlement, return/claim hold, country eligibility, tax/withholding, privacy, and advertising disclosure.
- No partner-specific independent tax and receiving-account clearances are recorded. Private references and independent reviewer approvals are required for each pilot partner.
- The alert recipient `welmes0001@gmail.com` is already configured. Staging opened/resolved email delivery and actual inbox receipt were verified previously and reconfirmed by the user in this continuation. Treat those as complete. Named operations primary/backup, response-time target, escalation route, and ongoing receipt ownership remain unassigned.
- The external watchdog decision remains pending. Current local workflow targets staging only, is disabled by default, and has no verified scheduled run or alert receipt from the GitHub workflow.
- The 24-hour observation, load tests, and hosted capacity measurement remain skipped, not passed. A release approver must explicitly accept those limits or commission separate tests.

## Environment and rollback review

Before a production change-set can be submitted for approval, record production variable **names and intended scope** in the approved secret store without copying values into this packet. At minimum reconcile the production Supabase project URL and public key, server-only service key, canonical public URL, payment environment and provider configuration, worker secret, scheduler authorization, and alert provider/sender/recipient. Confirm production points only to the production project and live payment settings; do not copy staging keys, Sandbox settings, or recipient test data.

The latest production deployment is identified as a candidate code rollback target. Production has no Supabase migration ledger. Supabase Free does not include provider scheduled backups or PITR. The older 2026-12-05 encrypted snapshot has an independently verified external copy and was restored for an initial 32-file rehearsal. The new current 2026-12-09 native dump and all Storage objects are now sealed locally; its latest restore/migration rehearsal preserved all original table row hashes. The recovery used a private Unix socket, disabled HTTP/cron/vault extensions, and did not start Auth services. The temporary plaintext copy was removed after sealing. See [backup restore evidence](../output/affiliate-release/backup-restore-rehearsal-2026-12-09.json), [fresh backup evidence](../output/affiliate-release/fresh-production-backup-2026-12-09.json), and [production review](../output/affiliate-release/production-readonly-review-2026-12-09.json).

A verified off-device copy of the fresh archive, named recovery operator/backup, and approved migration-specific recovery procedure are still required. Proposed recovery is: keep all new affiliate flags closed; stop new intake/link issuance/attribution/commission/payout requests through audited controls; retain ledger/audit/history; reconcile in-flight work; restore the reviewed Vercel deployment/configuration only after compatibility review; use a forward repair for SQL unless a reviewed database restore is necessary. Never delete financial evidence or blindly restore the older snapshot over subsequent commerce records. A database-wide restore requires a reviewed plan for transactions since that snapshot and a separate maintenance decision.

Read-only Vercel inventory identified production variable names/scopes: `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`, `PAYPAL_ENV`, and `VITE_PAYPAL_CLIENT_ID`, plus unrelated Search Console and traffic-analytics settings. Production site's live runtime used `thookpcnwjbtjoiyzesh.supabase.co`; the public affiliate status RPC returned 404/PGRST202, while unauthenticated `/api/affiliate-outbox` returned 401 and `/api/fx` returned 200. The Vercel CLI would not export protected Secret values, so their deployed Supabase project binding, payment secret ownership, service-role JWT scope, worker credential and canonical URL could not be directly confirmed. `PAYPAL_ENV=live` was observed in the isolated production environment check. Resend and worker Edge Function secrets were not read. No secret value was copied to logs or artifacts.

No pilot country, partner IDs, maximum exposure, start/end window, stop thresholds, or rollout owner is approved. Keep affiliate activity closed for the first approved code/migration deployment; open only an independently approved pilot in the reviewed sequence. Actual money movement needs a separate maker/checker/reconciler workflow and approval.

## Required next evidence

1. Complete the signed policy register and independent partner clearances for the exact pilot.
2. Assign operations primary/backup, coverage, escalation and watchdog ownership; decide whether to merge and enable the updated staging watchdog PR. The update and independent CI are complete.
3. Completed: Chrome DevTools, current administrator authentication, and eleven-screen smoke on the frozen candidate after staging deployment.
4. Completed: isolated release commit `f40ac79627dd9fb268b18b8aedf3093ecedcfb3d`, migration preflight, bundle verification, staging deployment and smoke. Candidate verification passed: lint/types/build; 695 full-suite tests (one expected skip); SSR 13/13; affiliate browser 3/3; browser audit 127 passed (one optional skip). The final packaging-only commit excludes local tool settings; functional sources match verified commit `54c836a2eb3ea9cd73adae1714943543330f37fc`. See [candidate verification](../output/affiliate-release/candidate-verification-2026-12-09.json).
5. Production metadata, code rollback candidate, fresh encrypted off-device backup and exact 32-migration single-transaction rehearsal are complete. Remaining: confirm protected production secret scope through an approved method and assign recovery operators.
6. Complete the country/partner pilot limits and obtain a separate approval that names this exact commit, migration list, configuration diff, rollout sequence, and abort criteria.

Production remains **NO GO** pending the human policy/operations decisions, verified off-device backup copy and exact rollout approval. Staging deployment and smoke are complete; production received read-only metadata checks and a fresh native backup, but no production schema/code/policy/financial changes or transfers were made. This continuation evidence supplements the documentation snapshot in the immutable candidate commit.
