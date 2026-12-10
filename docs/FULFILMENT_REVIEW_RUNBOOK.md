# Fulfilment Review Operations Runbook

## Current implementation checkpoint — 2026-12-09

The [staging completion record](affiliate-staging-completion-2026-12-09.md) supersedes the original examples below. DA041 and the two partial-refund QA orders were closed and the malformed visibility fixture was retired with an audit correction. An empty queue now means no pending review was returned, rather than the former missing attribution RLS policy.

The server validates the requested disposition against paid/refunded values, provider evidence, unresolved disputes/capture, independent product refund allocations, ledger target and applicable shipment/return evidence. A reason alone cannot override these checks. For approved partial refunds awaiting delivery, record the remaining dispatch and delivery through the fulfilment screen while the financial hold remains. Closing that review is a subsequent operation. No-refund delivery exceptions require complete evidenced delivery; full refunds after dispatch require recorded return receipt and closure.

## Purpose

After a refund or delivery exception, the system automatically sets `payment_review_required=true` on the order. This runbook documents the administrator workflow to verify fulfilment, approve the disposition, and close the review to unblock settlement.

## When Fulfilment Review is Required

The system automatically creates a fulfilment review hold when:

1. **Any refund is processed** (partial or full)
2. **A delivery exception occurs**
3. **A dispute is opened**

The review ensures that:
- Refund allocation is correct
- Inventory adjustments are verified
- Remaining items (if any) are properly fulfilled
- Commission ledger reflects the actual business outcome

## Review Dispositions

| Disposition | Use Case | Requirements |
|---|---|---|
| `delivery_confirmed` | No refund, delivery exception resolved | - Original order fully delivered<br>- No refunds<br>- Exception documented and resolved |
| `full_refund_verified` | Full refund before delivery | - 100% refunded<br>- No shipment or shipment recalled<br>- Stock returned to inventory<br>- Commission ledger adjusted to ¥0 |
| `partial_refund_verified` | Partial refund (some items delivered) | - Refund allocation approved<br>- Remaining items delivered (or verified as non-deliverable)<br>- Commission ledger adjusted<br>- Stock reconciliation complete |

## Administrator Workflow

### Step 1: Identify Orders Under Review

**Admin Affiliate Center** → **Fulfilments** tab

Orders with `payment_review_required=true` appear in the review queue with:
- Order ID
- Payment status
- Refunded amount / Paid amount
- Current hold status
- Review reason

### Step 2: Verify Supporting Evidence

Before closing a review, verify:

#### For Full Refund (before delivery)
- [ ] Payment refunded matches captured amount
- [ ] No shipment created OR shipment canceled/returned
- [ ] Stock reservation released or inventory adjusted
- [ ] Refund allocation approved (if affiliate-attributed)
- [ ] Commission ledger shows ¥0 net or negative adjustment

#### For Partial Refund
- [ ] Refund allocation approved by independent reviewer
- [ ] Refunded items identified by SKU and quantity
- [ ] Remaining items delivery status confirmed
- [ ] Stock reconciliation for returned/undelivered items
- [ ] Commission recalculated correctly

#### For Delivery Exception (no refund)
- [ ] Exception documented (carrier issue, address problem, etc.)
- [ ] Resolution documented (reshipment, customer contacted, etc.)
- [ ] Final delivery status confirmed
- [ ] No outstanding refund claim

### Step 3: Close the Review

**Admin Affiliate Center** → **Fulfilments** → Select order → **Close Review**

The UI automatically suggests the disposition based on refund amount:
- `refunded_amount >= paid_amount` → `full_refund_verified`
- `refunded_amount > 0` → `partial_refund_verified`
- `refunded_amount = 0` → `delivery_confirmed`

**Administrator must:**
1. Verify the suggested disposition is correct
2. Enter a detailed reason (3-2000 characters) documenting:
   - What was verified
   - Supporting evidence reviewed
   - Any special circumstances
3. Click **Submit**

The system will:
- Clear `payment_review_required=false`
- Clear `payment_error=null`
- Record audit log with administrator ID, timestamp, disposition and reason
- Unblock settlement for this order's partner (if no other holds exist)

### Step 4: Verify Review Closure

After submission:
1. Order should disappear from Fulfilments review queue
2. Check **Audit Log** tab for `fulfilment_review_closed` entry
3. Verify partner's payout eligibility status (if Golden Path B)

## Hold Scope and Payout Impact

**Current implementation: Partner-level hold**

One order under review blocks **ALL** payouts for that partner until:
- The review is closed, AND
- No other orders have active holds, AND
- No critical/high risk flags exist, AND
- Partner balance is not negative

**Future enhancement consideration:**
- Order-level holds (block only that order's commission)
- Graduated hold amounts (small refunds don't block large confirmed balances)

This is intentionally conservative to protect financial integrity.

## Example: Staging Order DA041 Recovery

**Scenario:** ORD-20261206-DA041 was fully refunded before delivery. Refund allocation was approved by independent reviewers (admin-a submitted, admin-b approved). The order has `payment_review_required=true` with reason "PayPal refund requires fulfilment review". Partner has ¥1,000 confirmed commission from other orders blocked by this hold.

**Resolution Steps:**

1. **Login as administrator** to staging Admin Affiliate Center
2. **Navigate** to Fulfilments tab
3. **Locate** ORD-20261206-DA041 in review queue
4. **Verify:**
   - ✅ PayPal refund ¥10,000 completed (hosted `paypal_refunds` table)
   - ✅ Refund allocation approved (audit log shows admin-a submission, admin-b approval)
   - ✅ Commission ledger: +¥200 accrual, -¥200 adjustment, net ¥0
   - ✅ Order status: cancelled
   - ✅ No shipment rows exist
5. **Click** order row → **Close Review** button
6. **Confirm** disposition: `full_refund_verified` (auto-suggested)
7. **Enter** reason:
   ```
   Full refund verification complete:
   - PayPal refund ¥10,000 COMPLETED (matches original capture)
   - Order cancelled before shipment
   - Refund allocation independently approved (admin-a→admin-b)
   - Commission ledger net ¥0 (¥200 - ¥200)
   - No inventory impact (no shipment created)
   - Partner eligible for November settlement unblock
   ```
8. **Submit**
9. **Verify:**
   - Order removed from review queue
   - Audit log entry created
   - Partner November payout request shows `eligible` or `under_review` (not blocked)

## RPC Signature

```sql
select admin_close_fulfilment_review(
  p_order_id text,        -- Order ID under review
  p_disposition text,     -- 'delivery_confirmed' | 'full_refund_verified' | 'partial_refund_verified'
  p_reason text          -- Administrator's verification summary (3-2000 chars)
) as result
```

**Returns:**
```json
{
  "ok": true,
  "disposition": "full_refund_verified",
  "status": "closed"
}
```

**Duplicate close:**
```json
{
  "ok": true,
  "status": "already_closed",
  "duplicate": true
}
```

## Security and Audit

- **Authorization:** Admin role required (`is_admin()` check)
- **Audit trail:** Every closure logged with:
  - Administrator ID
  - Timestamp
  - Order ID
  - Disposition
  - Verification reason
  - Prior state → New state
- **Idempotent:** Duplicate close returns `already_closed` status
- **Immutable:** Once closed, review cannot be reopened (create new review if needed)

## Monitoring and Alerts

**Recommended thresholds:**

- Orders in review > 7 days → Alert finance team
- Partner payout blocked > 14 days → Escalate to operations
- Refund allocation pending > 3 days → Alert reviewing administrator

(Alert implementation: TBD, requires monitoring infrastructure)

## Related Documentation

- [Settlement Process](SETTLEMENT_PROCESS.md) (TBD)
- [Refund Allocation Approval](REFUND_ALLOCATION_APPROVAL.md) (TBD)
- [Risk Flag Management](RISK_FLAG_MANAGEMENT.md) (TBD)
- [Payout Operations](PAYOUT_OPERATIONS.md) (TBD)

## Approval Status

**Operations Policy Approval:** ⏳ PENDING

This runbook documents the implemented technical workflow. Actual production use requires:
- [ ] Finance team training
- [ ] Operations manager approval
- [ ] Escalation procedures defined
- [ ] Monitoring/alerting infrastructure
- [ ] Evidence retention policy approved

**Last Updated:** 2026-12-07  
**Document Owner:** Engineering (Technical Implementation)  
**Operational Owner:** TBD (Pending Operations Approval)
