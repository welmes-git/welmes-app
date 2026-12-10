# WELMES Partners Functional Verification Plan - 2026-12-09

## Objective

Verify that the implemented affiliate flows behave correctly in the current source tree and preserve the staging-only boundary. Use repository tests and the previously recorded isolated staging and PayPal Sandbox evidence. Do not write to production, enable unapproved policies, move real funds, or deploy to production.

The current verification is functional. It does not establish load capacity, continuous operational reliability, or production approval.

## Verification Sequence

1. Run the full Node test suite, including fresh-schema migrations and affiliate finance/outbox/worker behavior.
2. Run affiliate partner-portal and administrator browser tests against the local test fixtures, including consent/link, report, payout-request, and admin review behavior.
3. Run lint, API and project TypeScript checks, migration validation, and a production build.
4. Record pass/fail results and preserve the prior hosted staging evidence. If a functional failure appears, fix it and rerun the affected checks.

## Acceptance

- All functional tests pass without unexpected skips; any environment-dependent test is identified explicitly.
- Affiliate browser flows pass at their existing desktop/mobile scenarios.
- Lint, types, migration checks, and production build pass.
- Staging QA and Sandbox evidence remain explicitly labeled as synthetic/provider-test evidence, with no claim of real transfer or production readiness.

## Deferred Gates

- Two-hour 3x data load soak and hosted 50/150-concurrency capacity test.
- Fresh 24-hour scheduled worker/monitor observation (skipped per user direction; not treated as passed).
- Independent GitHub watchdog scheduled run and received failure alert; its existing draft change is not integrated.
- Staging admin authenticated browser smoke after the Chrome access host and staging admin authentication recover.
- Accountable legal, tax, privacy, return-window, advertising, country-eligibility, and incident-coverage approvals.
- Separate production deployment and pilot activation approval.

Deferred gates remain open in the release record. Functional test success does not close them or change the production NO GO status.

## Run Results

Verified 2026-12-09 Asia/Tokyo (final local rerun after the approved implementation changes):

- Affiliate fresh-schema integration: 9/9 passed; the run installed all 118 migrations.
- Affiliate partner/admin browser flows: 3/3 passed against local mocked fixtures.
- Full Node suite initial checkpoint: 685 passed, 0 failed, 1 expected PostgreSQL-environment skip. Final rerun after the approved watchdog and evidence changes passed 695, failed 0, skipped 1; see the final result below.
- Affiliate fresh-schema integration: 9/9 passed with all 118 migrations. Affiliate partner/admin browser suite: 3/3 passed using local mocked fixtures.
- Migration preflight, lint, API typecheck, and production build passed. Build warnings are existing bundle-size and mixed dynamic-import warnings.
- Supabase remote migration history matches all 118 local migrations. The Vercel custom staging deployment is Ready and the public affiliate status RPC returned HTTP 200 using the current staging anon key.
- Existing Chrome access failed with `The browser access host is unavailable`; a staging admin password login also returned HTTP 401. Therefore the signed-in staging admin screen was not rechecked. No admin data was changed during the verification.
- The prior set of 11 unresolved application receipt markers are all resolved historical alerts; Gmail search confirmed the matching messages arrived at the configured staging inbox. Admin acknowledgment could not be recorded with the expired staging login. The clean observer records these as a baseline and fails only on new unacknowledged deliveries.
- The 24-hour observation was started and then stopped at the user's direction. Its incomplete artifact is preserved with `passed=false`; the temporary staging QA cron job and recorder table were removed, and the original worker/monitor schedules remain active. This omission is not a Technical GO signal.
- Independent watchdog mock unit test: 9/9 passed. It runs separately from the general browser audit workflow and validates the pinned target, credentials, response schema, 401/403, timeout, unhealthy response, missing configuration and redacted failures.
- Read-only staging smoke: 118/118 local and remote migrations match; public affiliate status RPC returned HTTP 200; worker/monitor schedules are active; no unprocessed queue, open/undelivered alert, refund or fulfilment review, high-risk review, paid batch or reconciliation-required batch. Payout ledger is empty and reservation net is zero. One failed rollback-only reconciliation row is not payment evidence. See [read-only smoke](../output/affiliate-release/staging-readonly-smoke-2026-12-09.json).
- Watchdog PR #1 remains draft and unmerged. Its existing `npm run verify` step passed and the separate browser audit step failed; that failure is not attributed to the watchdog. No branch merge, GitHub variable activation or schedule enablement was performed.
- Signed-in staging admin screen smoke remains deferred because the Chrome access host is unavailable and the saved staging admin login previously returned HTTP 401.
- The accepted result is **CONDITIONAL GO FUNCTIONAL ONLY**. The 24-hour observation, load testing, hosted capacity and actual external watchdog schedule/alert receipt remain unverified and are explicitly excluded; none is counted as a pass. Production remains **NO GO** pending policy and separate rollout approval.
- Final local rerun: `npm test` 695 passed / 0 failed / 1 environment-dependent skip; affiliate fresh-schema integration 9/9; affiliate browser 3/3; watchdog mock unit tests 10/10; lint, API typecheck, project TypeScript/build, migration preflight and production build passed. Machine-readable results were refreshed in [functional verification](../output/affiliate-release/functional-verification-2026-12-09.json) and [release status](../output/affiliate-release/release-status.json).
- Load and hosted-capacity tests were skipped per user direction. Full machine-readable results are in [functional-verification-2026-12-09.json](../output/affiliate-release/functional-verification-2026-12-09.json).
