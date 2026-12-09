# Affiliate production rollout review checklist

Current decision: **NO GO / POLICY_AND_ROLLOUT_APPROVAL_PENDING**. The approved functional-only Technical GO does not authorize a production migration, deployment, policy activation, payout, refund, or transfer. This checklist prepares a future change review; it is not an execution approval.

## Current review state — 2026-12-09

- A fresh read-only staging smoke passed at `2026-12-09T13:13:24Z`: 118/118 local and remote migration versions match, public status RPC is HTTP 200, worker/monitor schedules are active, and no due queue items, open/undelivered alerts, high-risk/refund reviews, payout ledger entries, or reservations were observed. One failed rollback-only reconciliation batch remains; it is not payment evidence. See [latest smoke artifact](../output/affiliate-release/staging-readonly-smoke-2026-12-09.json).
- Staging administrator UI smoke passed at `2026-12-09T13:43:56Z`: Chrome DevTools connected, the existing session refreshed with HTTP 200, and eleven affiliate sections loaded successfully. No administrative forms or receipt acknowledgments were submitted. See [browser smoke evidence](../output/affiliate-release/staging-admin-smoke-2026-12-09.json).
- Migration preflight passes with 118 ordered local migrations. The existing staging Vercel deployment is Ready but predates the dirty local source tree; it is not deployment evidence for that source.
- Read-only Vercel inventory identified the latest listed production deployment (`dpl_5kF2d3endUcHDoUSzJYuJKghZ3nk`, Ready) and production variable names/scopes without inspecting their values. The actual Supabase project URL, payment mode, Edge Function secrets, source/configuration rollback correspondence, production migration history, and backup recovery are still unverified. See the [change-set review packet](AFFILIATE_PRODUCTION_CHANGESET_2026-12-09.md).
- The local source is not an isolated candidate. It contains 250 changed, renamed, or untracked entries, including unrelated changes. The exact candidate and production migration-history delta are not frozen.
- Written policy/partner approvals, named operations coverage, production backup/recovery evidence, production migration history, and separate rollout approval remain outstanding. The review packet is [AFFILIATE_PRODUCTION_CHANGESET_2026-12-09.md](AFFILIATE_PRODUCTION_CHANGESET_2026-12-09.md).
- Completed: alert recipient `welmes0001@gmail.com` is configured and staging test failure/recovery email delivery plus actual receipt have already been verified and reconfirmed by the user. No new email test is required for this completed item.

Production remains **NO GO**. No production setting, policy, migration, deployment, or money movement was changed.

## Required approval evidence

- [ ] Every global policy and intended launch-country policy has a named accountable owner, reviewed evidence/version, effective date, and explicit unresolved exceptions in [the policy register](AFFILIATE_POLICY_APPROVALS.md). Required exceptions are closed or explicitly accepted by the accountable reviewer.
- [ ] Each pilot partner has independently approved tax and receiving-account references, country/type eligibility, and effective policy coverage through the existing Release policies and Partner clearances RPCs.
- [ ] Named operations primary and backup, response times, escalation route, and inbox receipt responsibility are assigned.
- [ ] A specific external-watchdog enablement decision identifies the owner, target, credentials, schedule, and failure-alert receipt validation. Draft PR #1 merge, GitHub variable changes, and schedule activation each remain outside this change.
- [ ] The release approver accepts the documented absence of a completed 24-hour observation, load test, and hosted-capacity measurement; these remain `skipped_by_user`, not passed.

## Concrete change set and rollback review

- [ ] Freeze the source commit, exact ordered migration list, deployment artifact and configuration diff in a separate production change set. Re-run preflight against that reviewed set.
- [ ] Review database backup/recovery evidence and a migration-specific rollback or forward-repair plan. Name the operator and abort criteria; preserve orders, provider references, immutable ledger and audit history.
- [ ] Record the prior deployment and environment values through the approved secret store. The rollback plan restores the reviewed deployment/configuration, disables new affiliate activity in the reviewed order, and drains/reconciles existing financial work without deleting evidence.
- [ ] Check production environment variable **names and intended scope** without copying secret values into evidence: Supabase URL/keys, canonical public URL, payment environment, affiliate worker secret, scheduler authentication, and alert sender/recipient. Bind production to its explicitly reviewed project; do not copy staging secrets or Sandbox provider settings.
- [ ] Name the deployment owner, backup, rollback authority, pilot start/end, allowed countries/partner IDs, maximum exposure and stop conditions. Obtain separate production rollout approval for this exact set.

## Proposed enablement sequence for that future review

1. Keep affiliate activation closed while applying only the separately approved migration/deployment set; verify read-only health and policy state.
2. Confirm worker/monitor authentication and schedule execution, alert delivery and actual receipt, and the approved external-watchdog decision.
3. Record effective human policy decisions through the existing independent approval workflow; retain evidence references and per-partner clearance checks.
4. Open only the approved pilot flags in the reviewed order: recruitment/application intake, approved link creation and attribution, approved commission paths, then payout requests after the finance owner signs off.
5. Review pilot queue, alerts, risk/reviews, ledger/batch reconciliation and rollback triggers before any wider enablement. Actual payout/refund/transfer requires its own authorized operational workflow and evidence.

No item was executed as part of this implementation. A rollout approval must reference the completed checklist and concrete change set.
