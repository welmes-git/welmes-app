# Affiliate Production deployment — 2026-12-10

The user authorized actual Production code and database deployment in the current conversation, and directed that the policy, operations, protected-secret scope and Watchdog items below be documented for later work. This supersedes the earlier staging-only deployment boundary for this code/migration release. It does not record legal, tax, privacy, partner or financial approvals that have not occurred.

## Deployment scope

- Source: `f40ac79627dd9fb268b18b8aedf3093ecedcfb3d`, the previously verified and staging-deployed candidate.
- Production: Vercel `welmes-app` / `prj_nW7n2bWxPnOPwFWJ8zlNBL7RqF8r`; Supabase `thookpcnwjbtjoiyzesh`.
- SQL: the 32 canonical migrations `20261213` through `20270113`, applied as the rehearsed single transaction. Bundle SHA-256: `63d435733d2e00ea304637b856a7a6731a9252789d28b7b83191480d33089773`. All 32 source-file hashes were rechecked before application.
- Database application completed with exit code 0. Post-application check at `2026-12-09T16:18:12Z` confirmed 123 public tables, public affiliate status RPC HTTP 200, every affiliate activation flag false, zero approved policies and `commission_return_hold_days=NULL`.
- The production migration ledger was absent before this release and remains absent. The explicit, hash-pinned bundle and deployment evidence are the application record; replaying the entire migration directory is not an authorized follow-up.
- Code deployment completed: `dpl_FppTdME7PwZ4uvdbYFVBobMYGx88`, Production `READY`, alias [www.welmes.business](https://www.welmes.business), deployment URL `welmes-cxfml0a67-welmes0001-8815s-projects.vercel.app`.
- Post-deployment HTTP smoke passed: home and `/partners` HTTP 200; unauthenticated `/api/affiliate-outbox` HTTP 401; `welmes-app.vercel.app` HTTP 200; apex domain HTTP 308. The deployed entry script includes the expected production Supabase origin and no staging Supabase origin. A final database read confirmed every affiliate flag remained closed, zero approved policies and NULL return hold. See [machine-readable deployment evidence](../output/affiliate-release/production-deployment-2026-12-10.json).
- No new application source corrections were needed in this continuation. The deployment used the frozen candidate directory; its remaining dirty files were excluded documentation/output images. The original working tree and branch were preserved. The candidate was deployed directly through the Vercel CLI; it was not merged into `origin/main`. A future deployment from the older `main` branch would replace this code, so reconcile the source branch before the next release.

## Recovery

The existing AES-256-GCM production database and Storage backup, authenticated-decryption rehearsal and iCloud upload evidence remain available. Local and iCloud archive SHA-256 were rechecked and match `a519416f0a1b30abbce17aa7192a8434d460234f53a7b6902f884424c9172628`. Recovery keys remain in macOS Keychain; no secret values are included here.

Previous Production deployment: `dpl_5kF2d3endUcHDoUSzJYuJKghZ3nk`, URL `welmes-g2a4wgbdl-welmes0001-8815s-projects.vercel.app`, source `1902ea7bf4a64c048525993066315f8d892a6f8a`. If code smoke fails, restore that deployment. Keep affiliate activity closed and preserve the additive schema and all ledger/audit history. A database-wide restore must account for later commerce transactions; never overwrite them with an older snapshot without a specific recovery decision.

## Deferred by the user

- Define launch countries, partner IDs, exposure limits, launch period and stop thresholds before opening a pilot.
- Assign accountable owners and record versioned approval evidence, effective dates and unresolved exceptions for legal/disclosure, tax, settlement, return hold and privacy policies. Record independent partner tax and receiving-account clearances.
- Assign operations primary and backup, response times, escalation, recovery responsibility and alert receipt ownership.
- Complete protected Production secret scope and credential ownership review. Vercel metadata shows `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` and `PAYPAL_CLIENT_SECRET` scoped to Production; `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are scoped to Production and Preview. Values remain protected. The deployed site uses the expected production Supabase project and live PayPal mode, but the service-key JWT/project binding and credential ownership were not verified. No secret was exported, replaced or copied from staging.
- Watchdog PR #1 remains draft and unmerged. Its dedicated push/PR tests passed 10/10. Merge, scheduled execution, enablement and actual GitHub watchdog alert receipt remain unverified and deferred.
- Production authenticated worker execution, first scheduled cron run, Supabase worker/monitor installation and Production alert delivery/receipt are not established by the unauthenticated HTTP smoke. The deployed Vercel configuration includes the daily `/api/affiliate-outbox` cron at `15 20 * * *` UTC; its first Production execution remains unverified. This is separate from GitHub Watchdog PR #1. No staging scheduler or secrets were copied into Production.
- The 24-hour observation, load tests and hosted capacity measurements remain excluded by user direction. They are skipped, not passed.

The configured alert recipient is already `welmes0001@gmail.com`, and prior staging test email delivery/receipt was verified. No new email confirmation is required for that completed staging item.

Policy and pilot activation, actual payouts, refunds and transfers remain separate future work. The deployed affiliate program stays closed until its effective policy and operational configuration is completed.
