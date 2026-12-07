# WELMES Partners Root Cause Analysis
## Independent Architecture Review — 2026-12-07

### Executive Summary

**Technical Readiness: NO GO**  
**Production Launch Readiness: NO GO**

Three critical architectural defects block affiliate payout completion:

1. **Missing Fulfilment Review Workflow**: No audited path exists to close payment_review_required after refunds
2. **Payment Recovery RPC Misuse**: `reconcile_paypal_capture` explicitly rejects refunded orders
3. **Hold Scope Design**: Partner-level hold blocks all payouts when one order needs review

Additionally, 42 React Hooks lint errors exist repository-wide (not affiliate-specific).

### Problem Statement

**Observed Symptoms:**
- Staging order DA041: Full refund successful, allocation approved, risk flag cleared
- Order remains in `payment_review_required` state with "PayPal refund requires fulfilment review"
- Partner payout request blocked: "NO_ELIGIBLE_PAYOUT_REQUESTS"
- November settlement batch: Draft with ¥0, zero items
- Confirmed balance ¥1,000 from separate orders cannot be paid

**Previous AI Response Pattern:**
Repeated documentation updates and NO GO verdicts without fixing the underlying state machine and workflow gaps.

---

## Root Cause 1: Missing Fulfilment Review Closure Workflow

### Evidence

**Code:** `supabase/migrations/20261105_payment_integrity.sql:247`
```sql
-- In apply_paypal_webhook_event, refund action:
update public.orders set 
  refunded_amount=total_refunded,
  refund_currency=currency,
  payment_review_required=true,
  payment_error='PayPal refund requires fulfilment review' 
where id=o.id;
```

**Every** refund (partial or full) sets `payment_review_required=true`. This is by design.

### Design Intent vs. Reality

**Intent:** Administrator verifies:
- Refund matches actual fulfilment status
- Inventory adjustment is correct
- Partial refunds are allocated correctly to products
- Commission ledger is adjusted

**Reality:** No RPC or admin UI workflow exists to:
1. Review fulfilment evidence
2. Confirm inventory disposition
3. Close payment_review_required state after verification

### Impact

- **Full refund, no shipment**: Cannot close review → permanent hold
- **Partial refund, partial shipment**: Cannot confirm remaining delivery → permanent hold
- **Post-shipment return**: Cannot verify return receipt → permanent hold

**Affiliate Impact:** `admin_create_affiliate_payout_batch` checks:
```sql
where a.partner_id=request_row.partner_id 
  and (coalesce(o.payment_review_required,false) 
       or o.dispute_status in ('open','lost'))
```

One unresolved review blocks all partner payouts.

---

## Root Cause 2: Payment Recovery RPC Architectural Mismatch

### Evidence

**Code:** `supabase/migrations/20261105_payment_integrity.sql` (reconcile_paypal_capture)
```sql
if o.status='cancelled' 
   or o.payment_status='refunded' 
   or o.refunded_amount>0 
   or o.legacy_dispute_review_required 
   or o.dispute_status in ('open','lost','resolved') 
then 
  raise exception 'MANUAL_FULFILMENT_REVIEW_REQUIRED';
end if;
```

### Design Intent

`reconcile_paypal_capture` was designed for **payment capture reconciliation**:
- Server receives COMPLETED capture but custom_id is missing
- Administrator fetches PayPal order details
- RPC verifies evidence and marks order paid

**Not designed for:** Closing fulfilment review after refunds.

### Why Reuse Failed

The RPC explicitly rejects:
- `refunded_amount > 0` (all partial refunds)
- `payment_status='refunded'` (all full refunds)
- `status='cancelled'` (typical full-refund terminal state)

**Attempting to repurpose this RPC to clear payment_review_required after refund review is architecturally wrong.**

---

## Root Cause 3: Hold Scope Granularity

### Current Implementation

**Partner-Level Hold:**
```sql
-- Payout batch eligibility check
select count(*) from public.orders o 
  join public.order_attributions a on a.order_id=o.id
where a.partner_id=request_row.partner_id 
  and (coalesce(o.payment_review_required,false) 
       or o.dispute_status in ('open','lost'))
```

One order with `payment_review_required` or open dispute blocks **all** partner payouts.

### Business Reality

**Scenario A:** Partner has 10 paid, delivered orders (¥50,000 commission) + 1 partial refund under review (¥500 exposure)

**Current behavior:** ¥50,000 confirmed commission blocked indefinitely

**Risk-appropriate behavior:** 
- Order-level hold on ¥500 exposure
- Partner eligible for ¥50,000 payout
- Negative adjustment applied after review

### Design Question

Should holds be:
1. **Order-line level:** Hold specific refunded products only
2. **Order level:** Hold entire order under review
3. **Partner level:** Hold all payouts (current, excessive for routine refunds)

**Current design conflates:**
- Routine fulfilment verification (order-level concern)
- Systemic fraud risk (partner-level concern)
- Financial exposure limits (amount-based thresholds)

---

## Root Cause 4: Repository-Wide React Hooks Violations

### Evidence

```bash
$ npm run lint
✗ 42 problems (42 errors, 0 warnings)
```

**Categories:**
1. **Ref mutation during render** (11 occurrences)
   - `owner.current = { identity, quotationId }` during render
   - Pattern: `const ref = useRef(x); ref.current = y;` in component body

2. **setState in useEffect** (28 occurrences)
   - Synchronous `setState` calls at effect start
   - Pattern: `useEffect(() => { setState(x); ... }, [deps])`

3. **Impure function during render** (3 occurrences)
   - `Date.now()` called during render
   - Non-deterministic filtering logic

### Affected Files (Sample)

- `src/components/QuotationProductReview.tsx`
- `src/components/admin/BusinessCertificatePreview.tsx`
- `src/components/admin/BuyerSupportInbox.tsx`
- `src/components/admin/MemberAccessControl.tsx`
- `src/components/admin/ProductSupplyStatus.tsx`
- `src/components/admin/SmilyPricingControls.tsx`

**Affiliate-specific files:** NONE. These are existing WELMES issues.

### Impact

- Potential render loops and performance degradation
- Unpredictable component updates
- Blocks full lint gate for release

**NOT a functional blocker for affiliate logic**, but a technical debt blocker for production release.

---

## Architectural Recommendations

### 1. Implement Fulfilment Review Workflow

**New RPC:** `admin_close_fulfilment_review`

**Parameters:**
- `p_order_id text`
- `p_decision text` ('delivery_confirmed', 'return_verified', 'inventory_adjusted')
- `p_evidence jsonb` (shipment tracking, return receipt, inventory delta)
- `p_reason text`
- `p_actor_id uuid`

**Logic:**
1. Verify administrator role
2. Check refund is COMPLETED
3. Verify fulfilment evidence:
   - Full refund + no shipment → inventory restored
   - Full refund + shipment + return → return received
   - Partial refund → remaining items delivered
4. Update: `payment_review_required=false`, `payment_error=null`
5. Record audit event

**UI Flow:**
- Admin Affiliate Center → Fulfilment Reviews tab
- List orders with `payment_review_required=true`
- Show: order ID, refund amount, shipment status, days pending
- Action: "Review Fulfilment" → evidence form → approve/defer
- Maker-Checker: Submitter ≠ Approver

### 2. Separate Hold Management

**Proposal:**

```sql
-- New enum
create type affiliate_hold_scope as enum ('order', 'partner');

-- New table
create table affiliate_holds (
  id bigserial primary key,
  partner_id bigint not null references affiliate_accounts(id),
  order_id text references orders(id),
  scope affiliate_hold_scope not null,
  reason text not null,
  amount_at_risk numeric(15,2),
  currency text,
  created_at timestamptz not null default now(),
  created_by uuid not null,
  resolved_at timestamptz,
  resolved_by uuid,
  resolution text
);

-- Payout eligibility check
-- Allow payout if:
--   - No unresolved partner-level holds, AND
--   - Confirmed balance > SUM(unresolved order-level holds)
```

**Order-level hold:** Routine refund review, blocks only affected commission  
**Partner-level hold:** Fraud investigation, blocks all payouts

### 3. React Hooks Remediation

**Strategy: Incremental Fix**

**Pattern 1: Ref during render**
```tsx
// WRONG
const ref = useRef(x);
ref.current = y; // during render

// RIGHT
const ref = useRef(x);
useEffect(() => { ref.current = y; }, [y]);
```

**Pattern 2: setState in useEffect**
```tsx
// WRONG
useEffect(() => { setState(x); fetchData(); }, [deps]);

// RIGHT - Option A: Derive from props
const derivedValue = useMemo(() => computeFromProps(deps), [deps]);

// RIGHT - Option B: Separate effect dependencies
useEffect(() => { fetchData(); }, [deps]);
// Let fetchData callback handle state updates
```

**Pattern 3: Impure functions**
```tsx
// WRONG
const filtered = items.filter(() => Date.now() > threshold);

// RIGHT
const [now, setNow] = useState(Date.now());
useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
const filtered = useMemo(() => items.filter(() => now > threshold), [items, now, threshold]);
```

**Execution:**
- Fix by pattern category
- Run `npm run lint` after each category
- Verify no functional regression with `npm test`

---

## Verification Plan

### Golden Path A: Normal Payout (No Refunds)

1. Partner DA001: 5 paid, delivered orders, ¥10,000 commission
2. No payment_review_required, no disputes
3. Partner requests payout
4. Admin creates November batch → 1 item, ¥10,000 reserved
5. Admin B approves
6. Admin A starts processing
7. Record synthetic transfer evidence
8. Admin B reconciles
9. Partner Dashboard shows payout history
10. Ledger: 5 accruals, 5 confirmations, 1 payout

**Success Criteria:** End-to-end without manual DB edits

### Golden Path B: Payout After Refund Review

1. Partner DA041: Order with partial refund
2. Refund webhook sets payment_review_required
3. Allocation submitted by Admin A
4. Allocation approved by Admin B
5. Admin verifies remaining shipment delivered
6. **Admin closes fulfilment review** (new workflow)
7. payment_review_required cleared
8. Partner eligible for November payout
9. Payout completes normally

**Success Criteria:** No permanent hold after refund resolution

### Edge Cases to Verify

1. **Full refund, no shipment:** Inventory restored → review closed
2. **Partial refund, full delivery:** Allocation matches actual → review closed
3. **Multiple refunds on one order:** All reviewed → single closure
4. **Refund during payout processing:** Negative adjustment in next period
5. **Partner-level fraud hold:** Blocks all payouts, documented escalation path

---

## Execution Priority

### P0 — Release Blockers

1. ✅ Root cause documented (this file)
2. ⬜ Implement `admin_close_fulfilment_review` RPC
3. ⬜ Add Fulfilment Reviews tab to Admin Affiliate Center
4. ⬜ Verify Golden Path A (normal payout) on staging
5. ⬜ Verify Golden Path B (refund recovery) on staging
6. ⬜ Fix React Hooks errors (42 → 0)

### P1 — Architecture Improvements

1. ⬜ Implement granular hold management (order vs partner level)
2. ⬜ Add hold amount tracking and risk exposure calculation
3. ⬜ Payout eligibility: `confirmed_balance > SUM(order_holds)`

### P2 — Operational Hardening

1. ⬜ Return-hold policy approval and configuration
2. ⬜ Failed delivery workflow
3. ⬜ Partial cancellation workflow
4. ⬜ Performance measurement and query optimization

---

## Decision Authority

**Technical Implementation:** Authorized to proceed with P0 items  
**Hold Scope Policy:** Requires business owner approval before changing eligibility logic  
**Return-Hold Duration:** Requires legal/finance approval (NULL until approved)  
**Production Deployment:** Requires explicit authorization after P0 completion

---

## Next Steps

1. Load `ponytail` skill for lazy senior dev approach
2. Implement minimal fulfilment review RPC
3. Add single-screen admin UI for review closure
4. Verify on staging with existing DA041 order
5. Fix React Hooks by pattern category
6. Re-run full verification suite
7. Document Golden Path evidence
8. Issue final readiness verdict

---

**Prepared by:** Independent Architecture Review  
**Date:** 2026-12-07  
**Status:** Root cause established, remediation plan ready
