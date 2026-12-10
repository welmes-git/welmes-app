# WELMES Partners Phase II decisions

## Lifetime 통합 최신 기록 — 2026-12-10

평생 1% 회원 추천은 별도 프로젝트 변경이다. [구현·검증 보고서](LIFETIME_AFFILIATE_REPORT_2026-12-10.md)와 [운영 전환 절차](LIFETIME_AFFILIATE_RUNBOOK.md)를 따른다. 기존 기록의 GO는 신규 Lifetime 공개 승인이 아니다. 로컬·독립 PostgreSQL·브라우저 및 hosted Staging 롤백 금융 검증을 기록했으며, 운영 공개 판정은 **NO GO**다. 운영 변경·배포·자금·알림·활성화는 수행하지 않았다.


## 출시 전 구현·검증 최신 기록 — 2026-12-09

이하 과거 checkpoint와 GO/NO GO 문구보다 [최신 출시 전 구현·검증 기록](AFFILIATE_RELEASE_IMPLEMENTATION_2026-12-09.md)이 우선합니다. 월 마감/국가별 정책/독립 승인/경보 운영을 구현했고, 새 Sandbox 결제·전액/부분 환불 및 실제 Gmail 장애·복구 알림을 확인했습니다. 실제 결제 검증에서 발견한 귀속 복구 이벤트 누락과 보고서 성능 병목도 수정했습니다.

Implementation Completeness는 구현·통합 완료, Technical Readiness는 장시간 시험·24시간 정상 관측·hosted 성능·독립 외부 감시의 최종 수락 대기, Production Launch Readiness는 실제 운영 정책 및 별도 운영 배포 승인 대기입니다. 미승인 정책과 기술 미완료를 구분하며 아직 무조건적인 Technical GO를 선언하지 않습니다. [실행 상태 및 증거](../output/affiliate-release/release-status.json), [정책 승인 패킷](AFFILIATE_POLICY_APPROVALS.md)을 확인하세요.

## D-20 — Independent continuation, 2026-12-09

Keep partner-level financial holds conservative, but allow physical fulfilment to resume after a partial refund only when provider amount, independent line allocation and ledger target agree. Resuming dispatch does not clear payment review, confirm commission or authorize payout. Closure still requires the applicable delivery/return evidence. Late outbox consumers must recognize an already reconciled refund instead of creating a new resolved-case hold.

For acceptance, synthetic transfer evidence is confined to a staging transaction that is rolled back. A durable no-transfer QA batch is reconciled as failed and its reservation released. A paid transition tested in this way is not evidence of actual money receipt. See [execution evidence and readiness limits](affiliate-staging-completion-2026-12-09.md).

## Final staging acceptance, 2026-12-07

Hosted Sandbox capture and partial refund passed on the corrected staging deployment. DA041 allocation review is cleared. The separate fulfilment hold still blocks November reservations. Both readiness decisions are NO GO. See the latest [verification evidence](VERIFICATION.md).

## D-01 — Phase II source is authoritative

`docs/welmes-partners-phase-ii-master-prompt.md` is the requirement source. Phase I reports are evidence to re-check, not acceptance criteria when code differs. Requirement IDs and current evidence are in `GAP_MATRIX.md`.

## D-02 — Keep existing checkout as pricing and stock authority

Affiliate-aware order creation delegates to the existing `public.place_order` inside a `SECURITY DEFINER` wrapper. It does not copy `_price_order`, mutate the buyer's price calculation, or call external payment providers from a database transaction. The wrapper adds first-order attribution snapshots before its transaction returns.

## D-03 — Explicit referral consent is separate from general analytics

The existing analytics opt-in is not treated as affiliate attribution consent. `/r/:code` asks for a distinct choice before recording a qualified click. Denial proceeds to the validated product destination, revokes the current referral session server-side and expires any prior affiliate cookie. The cookie carries only a signed opaque random token and uses `HttpOnly`, `Secure`, `SameSite=Lax`, one-day expiry. The database stores a SHA-256 token hash.

## D-04 — Fail safely for existing payment/order behavior

When there is no valid referral cookie, checkout calls the existing `place_order` function through the authenticated order endpoint. A valid cookie selects the wrapper. PayPal still uses existing server-side amount/currency verification and capture flow. Affiliate flags remain off by default.

## D-05 — Refunds without product allocation enter review

Existing PayPal refund evidence is order-level and cannot reliably distinguish product principal from tax and shipping. The Phase II migration records an idempotent affiliate refund review event in the outbox and does not infer a product refund or write an unsupported negative commission. A consumer and operational hold/reconciliation UI remain required.

## D-06 — Only physically orderable products are exposed in the initial marketplace

Product discovery and link issuance require `status='active'`, the latest effective eligible product rule and `product_supply_status='order'`. Request/quote supply products stay excluded until a verified order path exists. A campaign cannot override this guard.

## D-07 — Link reactivation revalidates current policy

Existing links can be disabled by their owner. Reactivation requires an active partner, open link flag, active product, currently effective eligible rule and current orderable supply status. A link does not preserve superseded eligibility.

## D-08 — Current affiliate rates and initial basis are fixed at order creation

The line snapshot stores the active rule's basis points and version. The current order line's saved wholesale price and quantity are used as the tax-exclusive JPY basis already computed by the authoritative pricing function. This is limited to the WELMES JPY B2B order line representation. Promotion-level/order-level discount allocation beyond that saved line price remains unresolved and must be tested before generalizing the rule.

## D-09 — Payment is the boundary for accrual

An after-update trigger on authoritative `orders.payment_status` creates a pending commission accrual and an outbox event in the same transaction. It uses a unique idempotency key per order line. Shipping confirmation and payout eligibility are deliberately separate state transitions and are not inferred from payment.

## D-10 — No fake popularity or private price leakage

Popular sort is based only on actual affiliate qualified-click aggregate values. Empty data sorts deterministically by product id. Existing catalog JSON applies `catalog_can_see_prices()` before returning a product card. Unapproved partner status does not confer buyer or wholesale privileges.

## D-11 — Production actions remain outside this implementation

All work is local and synthetic. No operating database was migrated, no actual payment or transfer was run, no customer notice was sent and no deployment was performed. A later approval does not replace the Phase II staging and readiness evidence.

## D-12 — Referral consent withdrawal revokes the server session

Choosing “Continue without tracking” revokes the current signed session hash through a service-role-only RPC before clearing the HttpOnly cookie. Repeated consented visits reuse the existing unrevoked opaque token so the database uniqueness constraint de-duplicates the same link/session. A revoked token is replaced only after a new affirmative choice. Order attribution independently checks the revocation table, so a concurrent click record cannot restore a withdrawn candidate.

## D-13 — Remove the footer Quick Links column

The existing Quick Links column was removed at the user's direction. Support, company details, wholesale information and the conditional analytics settings entry remain. The footer grid now lays out the remaining content without an empty column.

## D-14 — Outbox consumers do not repeat payment side effects

Verified payment and the pending commission accrual are committed together by the existing database event path. The worker validates that state and marks the outbox event processed without issuing another accrual or contacting a provider. A refund without product-level principal allocation creates an idempotent high-severity review flag and leaves commission adjustment unresolved. Worker failures use capped exponential retry, and abandoned claims become available after five minutes.

## D-15 — Keep scheduled work authenticated and bounded

The Vercel cron invokes a local route with a bearer secret and claims at most 25 rows per run. Database service-role credentials remain server-side. The daily schedule is a local rollout configuration only. Staging plan limits, queue volume, monitoring and execution have not been verified.

## D-16 — Commission confirmation requires recorded delivery and an approved hold policy

The confirmation worker evaluates paid/non-cancelled orders, complete shipment allocation, delivered evidence, unresolved returns, payment reviews/disputes and the configured return-hold period. The setting remains `NULL` by default. A zero-day value was used only in synthetic PGlite verification to exercise the worker. Operations must not set a live value until the return policy is approved.

## D-17 — Product refund allocations require evidence and independent approval

Order-level provider refunds do not establish product principal. They create a durable review and hold. Operators submit line-level principal evidence and another authorized administrator approves it. The engine recomputes the cumulative target commission and appends only the difference. Existing ledger rows are never rewritten. Post-payment refunds create negative adjustments and do not reclaim external funds automatically.

## D-18 — Payouts reserve ledger-backed balances and remain manual

Requests and monthly batches operate only on confirmed JPY ledger balance, with Asia/Tokyo period boundaries and the ¥1,000 minimum. Database locks and unique idempotency keys protect reservations. Separate admin calls approve, start processing and record result/evidence. An ambiguous result remains reserved until manual reconciliation. No outbound transfer provider is called.

## D-19 — Local evidence is not hosted-provider evidence

PGlite applies the full migration chain and exercises Postgres functions, but it does not certify Supabase Auth, hosted RLS, Storage, deployed Cron or provider integration. Browser tests intercept Supabase API responses. PayPal is a verified fixture rather than sandbox. `npm run verify:payments` previously inspected configured live services and is not a staging test, so it is not repeated.
