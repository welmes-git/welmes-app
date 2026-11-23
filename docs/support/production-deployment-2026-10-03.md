# Buyer support production deployment — 2026-10-03

Production: https://www.welmes.business/ko/support

The buyer conversation panel and staff inbox are enabled in production. Local development still uses the isolated local adapter; local preview data is never imported.

## Storage and access

- Normalized Supabase room/message/file/mail tables; browser roles cannot query them directly. The server verifies the Supabase user and administrator record on each protected request.
- Nonmembers use a random Secure/HttpOnly host cookie. Email continuation links contain a seven-day, single-use capability in the URL fragment. Member conversations require the matching authenticated account even when opened from an email link.
- Existing two legacy rooms and their original identifiers were preserved; there were no legacy messages to migrate. The executive unread queue now reads the new inbox.
- Requests, idempotency keys, room updates, attachment binding and email notifications are persisted transactionally. Conversation/file ownership checks fail closed.
- Text order numbers (for example `ORD-20261003-123`) are supported; order context is verified through the buyer's authenticated RLS session.
- Inbox summaries omit unrelated room context and private notes; detail responses show the latest 100 staff notes/quote drafts. Message history uses 50-message cursors. The current inbox lists the latest 200 conversations; expansion/pagination should precede growth beyond that volume.

## Files and email

- Up to five JPG/PNG/PDF files, 10 MB each. Immutable signed uploads go directly to a private bucket, outside Vercel's request-size limit. The API checks file ownership, declared size and file signature before binding it to a message. This is signature checking, not an antivirus scan.
- Authorized downloads receive a 60-second signed URL; files are not embedded inline. Expired unattached files are marked unusable transactionally before storage cleanup, preventing deletion of a concurrently attached file.
- `buyer-support-mail` uses the existing configured Resend sender, support reply-to and staff recipient. Buyer receipts/reply notices use the buyer's selected language and the #FAFAF8 WELMES design. Staff alerts go to the configured staff address.
- Protected Supabase cron runs every minute; durable mail claims, stable provider idempotency keys, stale-lease recovery and exponential retries (up to eight attempts). The admin inbox displays delivery status. Persistent failures need operator attention; this release does not include a manual resend control.
- Staff presence is a real 30-second heartbeat with 75-second expiry. Conversations poll every five seconds while the page is visible; this is not WebSocket push delivery.

## Validation

- Production SQL/HTTP tests: six passed; mail worker tests: two passed; existing local support/security tests: nine passed; member-mail regression tests: three passed.
- Browser tests: five passed (guest draft/retry, mobile accessibility, 11 languages, Japanese staff workflow, contextual product inquiry).
- Build, ESLint and API TypeScript validation passed.
- Live support API returned 200; unauthenticated staff access returned 403. Live Korean support form and home-page consultation panel were checked without browser errors or local-only notices.
- An actual 10 MB signed production upload was completed, verified and downloaded; another guest and public bucket access were denied. The temporary file and metadata were removed. No test inquiry or email was created by this check.
- Live database inquiry/staff reply/outbox checks ran inside a transaction and rolled back, leaving only the original two rooms and no test mail.
- Protected deployed mail-worker empty-queue probe returned HTTP 200. Actual recipient inbox delivery was not tested by sending test emails to buyers.

Migration source: `supabase/migrations/20261003_buyer_support.sql`.
Worker schedule: `supabase/buyer-support-mail-schedule.sql`.
Pre-migration legacy/snapshot backup is held outside the deploy directory in `/tmp/welmes-support-migration-backup-20261003.json` with mode 0600.
