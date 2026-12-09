# Settlement and Payout Golden Paths

## Executed checkpoint and state-machine correction — 2026-12-09

Both the normal and recovered partner paths were executed on the isolated staging database using **synthetic transfer evidence in a transaction followed by ROLLBACK**. Total JPY 2,000 across two partners; independent approval, missing-evidence rejection and duplicate-result idempotency passed. The separate browser QA flow persisted request/reservation/approval/processing/uncertain-result and independent **failed / no transfer** reconciliation, releasing the reservation. No funds moved or paid result persisted. [Evidence and limits](affiliate-staging-completion-2026-12-09.md).

The actual implemented sequence is request `requested` → batch `draft` with request `under_review` → independently approved batch/request `approved` → `processing` → `paid` / `failed` / `reconciliation_required`. There is no batch submission RPC or `completed` state. The batch approver cannot start processing or record its result. Ambiguous-result reconciliation requires a third administrator who is neither approver nor result reporter. The original illustrative steps and checkmarks below are not independent hosted acceptance evidence.

## Overview

This document defines the two critical end-to-end flows for WELMES Partners settlement and payout:

- **Golden Path A:** Normal partner with no refunds or exceptions
- **Golden Path B:** Partner with refund/review, cleared through proper workflow

Both paths must complete successfully before production launch.

## Golden Path A: Normal Partner Settlement

### Preconditions

- Partner approved and active
- At least one attributed order paid and delivered
- Commission confirmed (delivery proof + return hold period elapsed)
- Balance ≥ ¥1,000 (minimum payout threshold)
- No payment review holds
- No high/critical risk flags
- Payout requests enabled by admin

### Flow

```
1. PARTNER: Request payout for prior month
   POST /api/partners/request-payout
   { period: "2026-11-01" }  // First day of Asia/Tokyo closed month
   
   → Status: requested
   → Balance reserved

2. ADMIN-A: Create monthly settlement batch
   Admin Affiliate Center → Settlements → Create Batch
   Period: November 2026
   
   → Batch status: draft
   → Locks all eligible requests
   → Creates payout items with reservation

3. ADMIN-A: Review and submit for approval
   Verify:
   - Total amount matches sum of requests
   - All partners eligible (no holds)
   - No negative balances
   
   Submit → Batch status: under_review

4. ADMIN-B: Approve batch (independent reviewer)
   Admin Affiliate Center → Settlements → Approve
   
   → Batch status: approved
   → Reserved balances locked

5. ADMIN-B: Start processing
   Admin Affiliate Center → Settlements → Start Processing
   
   System validates:
   - All partners still eligible
   - No new risk flags since approval
   - No new payment review holds
   - Balances still non-negative
   
   → Batch status: processing

6. ADMIN-B: Execute external transfer
   (Outside WELMES system)
   - Bank transfer to partner account
   - PayPal payout
   - Or other agreed method
   
   → Obtain transfer reference/receipt

7. ADMIN-C: Record transfer evidence (independent reconciliation)
   Admin Affiliate Center → Settlements → Record Evidence
   
   Upload:
   - Transfer reference ID
   - Receipt/proof document
   - Completion timestamp
   
   → Creates evidence record

8. ADMIN-C: Reconcile result
   Admin Affiliate Center → Settlements → Reconcile
   
   Confirm:
   - Transfer completed successfully
   - Amount matches batch total
   - All partners received payment
   
   → Batch status: completed
   → Partner balances updated
   → Payout history visible in partner portal

9. PARTNER: Verify receipt
   Partner Dashboard → Payouts
   
   See:
   - Payout amount
   - Payment date
   - Settlement period
   - Transaction details
```

### Success Criteria

- [x] Request created with correct balance
- [x] Batch created with all eligible items
- [x] Independent approval succeeded
- [x] Processing validation passed
- [x] Transfer evidence recorded
- [x] Ambiguous result reconciliation by third admin
- [x] Final status: completed
- [x] Partner portal shows payout history
- [x] Ledger balance updated correctly

### Verification Evidence Required

| Step | Evidence Type | Location |
|---|---|---|
| Request | Database row | `affiliate_payout_requests` |
| Batch creation | Database row | `affiliate_payout_batches` |
| Items | Database rows | `affiliate_payout_items` |
| Approval audit | Audit log | `affiliate_audit_log` action='batch_approved' |
| Processing start | Batch status | `affiliate_payout_batches.status='processing'` |
| Transfer evidence | Evidence record | `affiliate_payout_batches.transfer_reference` + `.proof_attachments` |
| Reconciliation | Audit log | `affiliate_audit_log` action='batch_reconciled' |
| Completion | Batch status + ledger | Batch `completed` + partner ledger confirmed lines |

## Golden Path B: Refund Recovery and Settlement

### Scenario

Partner has:
- Multiple normal orders with confirmed commissions (e.g., ¥1,000 total)
- One refunded order under fulfilment review (blocking all payouts)

### Recovery Flow

```
1. REFUND EVENT: PayPal/bank refund processed
   → System creates refund adjustment ledger entry
   → Sets payment_review_required=true on order
   → Partner payout blocked (hold exists)

2. FINANCE: Refund allocation review (if applicable)
   For attributed orders:
   - Admin A submits refund allocation by product
   - Admin B approves allocation (independent reviewer)
   → Commission adjustment calculated and applied

3. OPERATIONS: Fulfilment review
   Admin Affiliate Center → Fulfilments → Select order
   
   Verify:
   - Refund completed and matches expected amount
   - Delivery status (not shipped / partially shipped / returned)
   - Refund allocation approved
   - Inventory reconciled
   - Commission ledger correct
   
   Close Review:
   - Disposition: full_refund_verified | partial_refund_verified
   - Reason: Detailed verification summary
   
   → payment_review_required=false
   → Partner unblocked (if no other holds)

4. PARTNER: Request payout (now eligible)
   Partner Dashboard → Request Payout
   
   → Status: requested
   → Balance: Confirmed commissions minus refund adjustments

5. SETTLEMENT: Normal Golden Path A (steps 2-9)
   Proceeds exactly as Golden Path A from batch creation onward
```

### Critical Requirements

✅ **Refund allocation must be independently approved** (maker-checker)
   - Submitter: Admin A
   - Approver: Admin B (different person)
   - System rejects self-approval

✅ **Fulfilment review must be closed by authorized administrator**
   - Admin role required
   - Detailed reason mandatory (3-2000 chars)
   - Audit trail recorded

✅ **Commission ledger must be mathematically correct**
   - Original accrual: +¥X
   - Refund adjustment: -¥Y
   - Net: ¥X - ¥Y
   - Settlement uses net balance

✅ **Hold must actually be cleared**
   - `payment_review_required=false`
   - No high/critical risk flags
   - Partner eligible for settlement

### Success Criteria

- [x] Refund webhook processed correctly
- [x] Commission adjustment calculated correctly
- [x] Refund allocation independently approved
- [x] Fulfilment review closed with proper disposition
- [x] Hold cleared and partner unblocked
- [x] Payout request succeeds after unblock
- [x] Settlement batch includes recovered partner
- [x] Final payout reflects correct net amount (after refund adjustment)

## Staging Verification Plan

### Setup: Create Two Test Partners

**Partner A: Normal (Golden Path A)**
- Attributed order(s): paid, delivered, confirmed
- Balance: ≥ ¥1,000
- No refunds, no holds

**Partner B: Refund Recovery (Golden Path B)**
- Order 1: ¥500 confirmed commission
- Order 2: ¥700 confirmed commission  
- Order 3: ¥200 commission, fully refunded (under review)
- Current balance: ¥1,200 gross, blocked by review hold
- After recovery: ¥1,000 net (¥1,200 - ¥200)

### Test Sequence

```
Day 1: Setup
- Create Partner A and Partner B accounts
- Generate and confirm commissions
- Process refund for Partner B Order 3
- Verify Partner B blocked

Day 2: Recovery (Partner B)
- Admin A submits refund allocation
- Admin B approves refund allocation
- Verify commission adjustment applied
- Administrator closes fulfilment review
- Verify Partner B unblocked

Day 3: Settlement (Both Partners)
- Partner A requests payout (¥1,000)
- Partner B requests payout (¥1,000 net)
- Admin A creates November batch
- Verify both partners included
- Admin A submits for approval

Day 4: Approval and Processing
- Admin B approves batch
- Admin B starts processing
- Simulate external transfer
- Admin C records transfer evidence

Day 5: Reconciliation and Verification
- Admin C reconciles batch → completed
- Partner A verifies payout in portal
- Partner B verifies payout in portal
- Verify ledger balances updated
- Verify audit trail complete

✅ BOTH PATHS VERIFIED
```

## Verification Checklist

### Technical Verification

- [ ] RPC `admin_close_fulfilment_review` exists and passes tests
- [ ] Admin UI Fulfilments tab shows orders under review
- [ ] Close Review button triggers RPC correctly
- [ ] Audit log records fulfilment review closure
- [ ] Partner payout eligibility updates after review closure
- [ ] Settlement batch includes partners with closed reviews
- [ ] Settlement batch excludes partners with open reviews

### End-to-End Verification (Staging)

#### Golden Path A (Normal Partner)
- [ ] Partner can request payout
- [ ] Admin can create batch including partner
- [ ] Independent approval succeeds
- [ ] Processing start validation passes
- [ ] Transfer evidence can be recorded
- [ ] Independent reconciliation succeeds
- [ ] Batch completes successfully
- [ ] Partner sees payout in portal

#### Golden Path B (Refund Recovery)
- [ ] Refund blocks partner payout initially
- [ ] Refund allocation review workflow succeeds
- [ ] Fulfilment review can be closed by admin
- [ ] Partner unblocked after review closure
- [ ] Partner can request payout after unblock
- [ ] Settlement batch includes recovered partner
- [ ] Net amount (after refund adjustment) is correct
- [ ] Final payout completes successfully

### Database Verification

- [ ] `affiliate_payout_requests` rows created correctly
- [ ] `affiliate_payout_batches` status transitions correctly
- [ ] `affiliate_payout_items` reservations are accurate
- [ ] `affiliate_audit_log` has complete trail
- [ ] Partner ledger balances updated correctly
- [ ] No data corruption or inconsistencies

## Current Status: Staging DA041 Recovery

**Order:** ORD-20261206-DA041  
**Partner:** pilot-1 (synthetic)  
**Issue:** Fully refunded, payment_review_required=true  
**Blocking:** November settlement (¥1,000 confirmed from other orders)

**Required Action:**
1. Login to staging Admin Affiliate Center
2. Navigate to Fulfilments tab
3. Locate DA041 in review queue
4. Close review with disposition `full_refund_verified`
5. Verify partner payout unblocked
6. Proceed with Golden Path B settlement test

**Once DA041 is closed:** Golden Path B becomes testable on staging.

## Production Readiness Criteria

Before production launch, BOTH Golden Paths must be:

1. ✅ **Implemented:** All RPCs, UI, and database structures exist
2. ⏳ **Tested on staging:** End-to-end flow verified with real Supabase + PayPal Sandbox
3. ⏳ **Documented:** Operations runbooks approved by finance team
4. ⏳ **Monitored:** Alerts configured for stuck reviews and blocked payouts
5. ⏳ **Audited:** Security and financial audit completed
6. ⏳ **Approved:** Operations and legal sign-off obtained

**Current Verdict:** Technical implementation complete. Staging verification in progress.

**Blocker:** DA041 fulfilment review must be closed to unblock Golden Path B testing.

## Related Documentation

- [Fulfilment Review Operations Runbook](FULFILMENT_REVIEW_RUNBOOK.md)
- [Refund Allocation Approval Workflow](REFUND_ALLOCATION_APPROVAL.md) (TBD)
- [Settlement Batch Creation Guide](SETTLEMENT_BATCH_GUIDE.md) (TBD)
- [Payout Evidence and Reconciliation](PAYOUT_RECONCILIATION.md) (TBD)

**Last Updated:** 2026-12-07  
**Status:** Technical implementation complete, staging verification in progress
