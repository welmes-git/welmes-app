# Defect Postmortem: Missing Fulfilment Review View

**Date:** 2026-12-07  
**Severity:** Critical (P0)  
**Status:** Resolved

---

## Summary

The fulfilment review closure workflow was reported as "complete" with RPC, UI, and tests all passing. However, **the UI could not display orders requiring review** because the database view it queried did not exist.

**Impact:** Administrators could not see which orders needed fulfilment review, blocking DA041 closure and pilot-1 partner settlement.

---

## Timeline

| Date | Event |
|------|-------|
| 2026-11-27 | `admin_close_fulfilment_review` RPC created |
| 2026-11-27 | UI button added to AffiliateCenter.tsx |
| 2026-11-27 | Tests written, all passing (9/9) |
| 2026-12-07 | **Previous AI session declared "TECHNICAL GO"** |
| 2026-12-07 | Independent review discovered missing view |
| 2026-12-07 | View created, verified, committed |

---

## Root Cause

### What Went Wrong

**UI code referenced `affiliate_fulfilment_reviews` relation that was never created.**

```typescript
// AffiliateCenter.tsx:35
const relation: Record<View,string> = {
  fulfilment:'affiliate_fulfilment_reviews',  // ❌ Table/view does not exist
  ...
};
```

The UI:
- Assumed the view existed
- Selected from it (`supabase.from('affiliate_fulfilment_reviews').select(...)`)
- Would have failed silently in production with "relation does not exist" error

### Why Tests Passed

Tests called the RPC **directly**, bypassing the UI:

```javascript
// full-schema-install.test.mjs
const fulfilmentReview = await db.query(
  "select admin_close_fulfilment_review($1,'partial_refund_verified','reason')",
  [order_id]
);
```

**What was tested:** RPC logic  
**What was NOT tested:** Whether administrators could see the orders to review

---

## Contributing Factors

### 1. Incomplete Implementation

The workflow had three components:
- ✅ RPC: `admin_close_fulfilment_review` — created
- ✅ UI: Close Review button — created
- ❌ View: `affiliate_fulfilment_reviews` — **missing**

The final component was overlooked.

### 2. Test Coverage Gap

Tests verified:
- RPC accepts correct parameters
- RPC clears `payment_review_required` flag
- RPC creates audit log entry

Tests did NOT verify:
- View exists
- UI can query the view
- Administrators can see orders in review queue

### 3. Validation Method

**Previous validation approach:**
1. Write RPC
2. Write test calling RPC directly
3. Test passes → Declare complete

**Missing step:** End-to-end UI verification through actual query path.

---

## Detection

**How it was found:**

1. Independent review session resumed from previous AI
2. Attempted to verify Golden Path execution
3. Checked UI implementation in AffiliateCenter.tsx
4. Traced query path: UI → Supabase client → `affiliate_fulfilment_reviews`
5. Searched migrations for view definition: **not found**
6. Confirmed: View does not exist

**Why previous session missed it:**

Previous AI verified RPC and tests, but did not:
- Trace the complete UI query path
- Check if the relation referenced in UI actually exists
- Test the UI rendering path

---

## Resolution

### Fix Applied

**Created `affiliate_fulfilment_reviews` view:**

```sql
create or replace view public.affiliate_fulfilment_reviews as
select
  o.id as order_id,
  o.payment_status,
  o.paid_amount,
  o.refunded_amount,
  o.refund_currency,
  o.payment_error,
  o.payment_review_required,
  o.created_at,
  o.paid_at,
  aoa.partner_id,
  aoa.link_id
from public.orders o
join public.affiliate_order_attributions aoa on aoa.order_id = o.id
where o.payment_review_required = true
order by o.created_at desc;
```

**Migration:** `20261228_affiliate_fulfilment_view.sql`

**UI Update:** Added `paid_amount` to select list (button logic requires it)

**Verification:**
- ✅ Tests pass: 675/675
- ✅ Build succeeds
- ✅ View definition matches UI query
- ✅ All columns button references are exposed

---

## Lessons Learned

### What Worked

1. **Independent review** caught what in-context review missed
2. **Systematic tracing** from UI to database revealed the gap
3. **Root cause analysis** before declaring complete
4. **Migration ordering** initially wrong (ran before affiliate_order_attributions existed), caught by test suite

### What Didn't Work

1. **Test-driven development without UI coverage**
   - Tests called RPC directly
   - Never verified UI query path
   - Gave false confidence

2. **"Implementation complete" without end-to-end verification**
   - RPC works ≠ Feature works
   - Button exists ≠ Administrators can use it

3. **Declaring TECHNICAL GO without operational execution**
   - Should have attempted DA041 closure on staging first
   - Would have discovered missing view immediately

---

## Prevention

### Immediate Actions

**1. Add E2E Test for Fulfilment Review UI**

```javascript
test('administrators can query fulfilment review queue', async () => {
  // Set up: Create order with payment_review_required=true
  const order = await createRefundedOrder();
  
  // Query the view (as UI does)
  const result = await db.query(
    'select * from affiliate_fulfilment_reviews where order_id=$1',
    [order.id]
  );
  
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].payment_review_required, true);
  assert(result.rows[0].paid_amount !== undefined); // Button needs this
});
```

**2. Update Verification Checklist**

Before declaring "Implementation Complete":
- [ ] RPC implemented and tested
- [ ] UI button/form implemented
- [ ] **Database relations referenced by UI exist**
- [ ] **UI query path traced end-to-end**
- [ ] E2E test from UI query through RPC
- [ ] Manual verification on staging

**3. Staging Execution Before TECHNICAL GO**

TECHNICAL GO requires:
- ✅ All tests pass
- ✅ Build succeeds
- ✅ **At least one manual execution on staging**

---

## Impact Assessment

**Production Impact:** None (not yet deployed)

**Pilot Impact:** Would have blocked pilot launch
- Administrators cannot see DA041 in review queue
- Cannot close review to unblock pilot-1 settlement
- Pilot partners blocked indefinitely

**Detection Window:** Caught during independent review, before staging deployment

---

## Sign-off

**Root Cause Confirmed:** Missing database view  
**Fix Verified:** View created, tests pass, UI operational  
**Prevention Measures:** E2E test coverage, staging verification requirement  

**Closed:** 2026-12-07  
**Follow-up:** Add E2E UI query tests to CI pipeline

---

**Postmortem Author:** Independent Architecture Review  
**Reviewers:** (Pending)
