# Affiliate production rollout review checklist

Current status: **PRODUCTION CODE AND SCHEMA DEPLOYED / AFFILIATE ACTIVATION CLOSED**. The user authorized actual Production deployment and deferred the policy, operations, protected-secret and Watchdog work below. Candidate `f40ac796` and the rehearsed 32-file migration bundle are now deployed. See [the deployment record and deferred work](AFFILIATE_PRODUCTION_DEPLOYMENT_2026-12-10.md). This does not approve the missing policies, activate a pilot or authorize money movement.

## Historical pre-deployment review state — 2026-12-09

- A fresh read-only staging smoke passed at `2026-12-09T13:13:24Z`: 118/118 local and remote migration versions match, public status RPC is HTTP 200, worker/monitor schedules are active, and no due queue items, open/undelivered alerts, high-risk/refund reviews, payout ledger entries, or reservations were observed. One failed rollback-only reconciliation batch remains; it is not payment evidence. See [latest smoke artifact](../output/affiliate-release/staging-readonly-smoke-2026-12-09.json).
- Staging administrator UI smoke passed on the frozen staging candidate at `2026-12-09T14:00:24Z`: Chrome DevTools connected, the existing session refreshed with HTTP 200, and eleven affiliate sections loaded successfully. No administrative forms or receipt acknowledgments were submitted. See [browser smoke evidence](../output/affiliate-release/staging-admin-smoke-2026-12-09.json).
- Migration preflight passes with 118 ordered local migrations. The frozen candidate is deployed to staging as `dpl_2sAmM1FfcqLo6Zx1zKmzeLop4cv2`, Ready, with post-deployment smoke evidence.
- Production metadata showed no migration ledger and no affiliate RPC. The production site uses the expected Supabase ref and `PAYPAL_ENV=live`; the Vercel CLI withheld protected secrets, so service-key scope and credential ownership still require an approved check. A fresh native DB dump plus all 8,979 Storage objects was sealed locally, verified and plaintext-cleaned. Its exact 32-file migration bundle passed in one transaction with all 133 prior table row hashes preserved.
- An isolated source candidate is frozen at `f40ac79627dd9fb268b18b8aedf3093ecedcfb3d` (89 changed files), with verified Git bundle, patch and file-hash manifest. All candidate tests passed and it was deployed to staging, where read-only DB and admin smoke passed. See [candidate verification](../output/affiliate-release/candidate-verification-2026-12-09.json).
- Written policy/partner approvals, named operations coverage, protected-secret scope verification, and separate rollout approval remain outstanding. The fresh encrypted backup is uploaded to iCloud Drive and its archive hash matches. The review packet is [AFFILIATE_PRODUCTION_CHANGESET_2026-12-09.md](AFFILIATE_PRODUCTION_CHANGESET_2026-12-09.md).
- Completed: alert recipient `welmes0001@gmail.com` is configured and staging test failure/recovery email delivery plus actual receipt have already been verified and reconfirmed by the user. No new email test is required for this completed item.

At that checkpoint Production was **NO GO** and had received no code/schema changes. The subsequent Production deployment is recorded above; every affiliate activation flag remains closed.

## Deferred evidence before affiliate activation

- [ ] Every global policy and intended launch-country policy has a named accountable owner, reviewed evidence/version, effective date, and explicit unresolved exceptions in [the policy register](AFFILIATE_POLICY_APPROVALS.md). Required exceptions are closed or explicitly accepted by the accountable reviewer.
- [ ] Each pilot partner has independently approved tax and receiving-account references, country/type eligibility, and effective policy coverage through the existing Release policies and Partner clearances RPCs.
- [ ] Named operations primary and backup, response times, escalation route, and inbox receipt responsibility are assigned.
- [ ] A specific external-watchdog enablement decision identifies the owner, target, credentials, schedule, and failure-alert receipt validation. Draft PR #1 merge, GitHub variable changes, and schedule activation each remain outside this change.
- [ ] The release approver accepts the documented absence of a completed 24-hour observation, load test, and hosted-capacity measurement; these remain `skipped_by_user`, not passed.

## Concrete change set and rollback review

- [x] Freeze the source commit, ordered proposed migration list and staging deployment artifact; re-run functional/preflight checks. Candidate `f40ac796`, staging `dpl_2sAmM1FfcqLo6Zx1zKmzeLop4cv2`, all checks passed. Final production configuration diff/current-schema comparison still required.
- [ ] Verify the fresh encrypted backup off-device; finalize migration-specific rollback/forward-repair steps and name the operator/backup and abort criteria. Preserve orders, provider references, immutable ledger and audit history.
- [ ] Record the prior deployment and environment values through the approved secret store. The rollback plan restores the reviewed deployment/configuration, disables new affiliate activity in the reviewed order, and drains/reconciles existing financial work without deleting evidence.
- [ ] Check production environment variable **names and intended scope** without copying secret values into evidence: Supabase URL/keys, canonical public URL, payment environment, affiliate worker secret, scheduler authentication, and alert sender/recipient. Bind production to its explicitly reviewed project; do not copy staging secrets or Sandbox provider settings.
- [ ] Name the deployment owner, backup, rollback authority, pilot start/end, allowed countries/partner IDs, maximum exposure and stop conditions. Obtain separate production rollout approval for this exact set.

## Proposed enablement sequence for that future review

1. Keep affiliate activation closed while applying only the separately approved migration/deployment set; verify read-only health and policy state.
2. Confirm worker/monitor authentication and schedule execution, alert delivery and actual receipt, and the approved external-watchdog decision.
3. Record effective human policy decisions through the existing independent approval workflow; retain evidence references and per-partner clearance checks.
4. Open only the approved pilot flags in the reviewed order: recruitment/application intake, approved link creation and attribution, approved commission paths, then payout requests after the finance owner signs off.
5. Review pilot queue, alerts, risk/reviews, ledger/batch reconciliation and rollback triggers before any wider enablement. Actual payout/refund/transfer requires its own authorized operational workflow and evidence.

The initial closed-feature code/schema deployment in step 1 is complete. Remaining enablement and operations work is deferred in the current deployment record; the historical unchecked items above must not be interpreted as completed approvals.
