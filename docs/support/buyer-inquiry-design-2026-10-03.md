# WELMES buyer inquiry design

## Business objective
Help buyers resolve the next purchase decision without leaving their product, cart or order. Measure verified inquiry submissions, first human reply time and subsequent quotes/orders. Do not equate message volume with sales or claim attribution proves causality.

## Findings in current code
- CustomerSupport contact submission only sets local `submitted` state. There is no database or mail submission.
- LiveChat requires login and provides no direct sign-in continuation action in its locked state.
- Chat header renders online unconditionally; there is no agent availability source.
- The composer clears before send succeeds, ignores a null saved message and relies on realtime to show outgoing messages.
- Chat fetch/create failures are not represented as actionable buyer errors; realtime connection status and recovery are absent.
- Visiting chat creates a room before a buyer submits anything.
- Product inquiry navigates to the support page/contact tab rather than retaining the product context.
- Published contact cards include an unverified example address, KST business hours, and a one-business-day reply promise. These must be confirmed before use.
- Admin has an existing support room/message interface and basic unread handling. Extend it instead of creating another disconnected inbox.

## Buyer interface
Use one persistent consultation launcher: desktop bottom corner, mobile compact button above bottom navigation/cart controls. Never auto-open or obscure checkout/payment actions. Desktop opens a side panel; mobile opens a full-height sheet with safe-area support. Keep page/filter/cart state intact. Product and order actions open the same panel with context.

Panel: WELMES buyer support, verified availability/reply expectation, topic chips, editable contextual card, conversation, multiline composer and optional attachments. Topics: quote, stock/MOQ, international shipping, order/payment, business verification, other. Topic selection is optional. Examples are editable drafts, never automatically sent.

Product context: product ID, display name, brand and variant. Order context: authorized order ID. Cart inquiry: buyer-selected item IDs and quantities; confirm what will be shared. Quote optional fields: destination country, desired quantity, requested deadline. Stock/prices/lead times require current staff confirmation.

## Entry requirements
- Guest: draft and topic selection before account creation. Require message and valid reply email only on first submission; name/company/phone optional. Explain email use for this inquiry.
- Signed-in pending/unapproved buyer: allow support and membership questions; wholesale restrictions still apply.
- Approved buyer: reuse known identity, language and authorized order/product context.
- Persist draft locally without storing sensitive text in analytics; clear after acknowledged send. Retain it through login. Browser storage can fail, so expose errors without blocking composition.
- Guest accesses only their own thread through a server-created secure session or verified email continuation. Email alone cannot grant thread access. A signed-in account links a guest thread only after identity verification.

## Honest availability
Separate realtime transport connectivity from staff availability. Live status requires an assigned agent accepting conversations and a current heartbeat. Otherwise say messages are accepted and show the configured reply expectation. Staffing schedule, timezone, holidays and response commitment are administrator settings, not frontend constants. Recommend an initial one-business-day first human reply target; faster promises require staffing evidence. Automated receipt is not a human reply and must not stop the SLA timer.

## Message reliability and backend
One conversation/inquiry model for panel and full support page. Create on first successfully submitted message, not panel open. Use a server endpoint/RPC with authenticated identity derived on the server, or verified guest session; never trust client-supplied admin role/sender identity.

Atomic database write: conversation creation if needed, message insert, summary/unread updates and notification outbox. Client-generated idempotency key prevents retries duplicating inquiries. Render saved messages immediately from the response, merge realtime events by message ID, reconcile with cursor reads after reconnect, and paginate history. Failed sends remain visible with retry/edit, and unsent text is never discarded. Distinguish submitting, saved, failed and reconnecting; read receipts only when truly recorded. Resolve subscription/history overlap with cursor reconciliation.

Attachments are phase two: restricted types/sizes, private storage, server validation, safe download links and scanning/quarantine before recipient access. Proposed limit: up to five images/PDFs, 10 MB each; tune to infrastructure. Upload failure must not lose the message.

## Staff workflow
Unified inbox with unassigned, assigned to me, awaiting buyer, awaiting WELMES and resolved queues. Separate assignment, conversation resolution and unread status. Surface topic, buyer language/country, account status and authorized related products/orders. Show due/overdue first reply, internal notes, reviewed multilingual response templates and quote action. Reopen resolved threads when a buyer replies. Apply permissions and audit history to assignments and actions.

Persist notifications via server outbox: assignment alerts and buyer answer emails with secure continuation links. No unsupported promise that browser-only realtime ensures an offline staff member will see the inquiry. Avoid duplicate notifications and avoid full sensitive order text in email previews.

## Language and visual design
Support all 11 site languages for interface and system states. Preserve the original language of messages; translation, if added later, is explicitly labelled and never replaces source text. Only advertise languages that staff can actually handle. Japanese/Korean staff UI and template content can share the existing admin locale mechanism.

Match WELMES: #FAFAF8 canvas, white message surfaces, ink typography, thin borders and rounded-sm corners. Accessible labels, keyboard focus trapping/return, screen reader send/error states, multiline input respecting IME composition and timestamps in buyer locale. Desktop Enter-to-send is optional; Shift+Enter newline; mobile has explicit send. Do not interrupt typing with aggressive autoscroll.

## Measurement and controls
Consent-aware events: launcher opened, source/context type, topic chosen, submission acknowledged, first human response, quote issued, order linked. Exclude message body, email, phone and full order details from analytics. Show per-language/source funnel, median/p90 reply time, overdue inquiries and assigned workload. Inquiry-to-order linkage is descriptive and needs a defined window; report uncertainty.

Apply guest rate limits, payload limits and adaptive bot protection without burdening every genuine buyer. Authorize every thread/message/order access, including attachment downloads. Confirm retention/deletion policy and real contact details before release.

## Implementation sequence
1. Repair real submission, error preservation and honest availability; remove unverified contact placeholders.
2. Implement shared panel, context actions, multilingual interface and guest entry/secure continuation.
3. Add assignments, reply due times, notification outbox, internal notes and funnel reporting.
4. Add secured attachments and reviewed quotation workflow.

Release criteria: guest inquiry is persisted and reaches staff; approved/pending users see appropriate access; failed send can retry without duplicates; reconnect recovers missed messages; existing cart/page state survives; member/guest cannot view another thread; email continuation works; all supported interface languages are complete; human availability is accurate. Preview locally before production release.
