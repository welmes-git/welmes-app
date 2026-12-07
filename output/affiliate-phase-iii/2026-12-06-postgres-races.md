# Phase III Local PostgreSQL Race Evidence

Date: 2026-12-06

Environment: PostgreSQL 17.12, local disposable cluster, loopback port 55437. The data directory is isolated under the user cache. The affiliate and buyer-support databases are dedicated synthetic test databases. No hosted database or payment provider was contacted.

Migration baseline: fresh platform fixture, baseline schema and 94 sorted migrations. The 94th migration is 20261220_affiliate_payout_start_revalidation.sql.

Reproduction commands:

```sh
psql -h 127.0.0.1 -p 55437 -U postgres -d postgres -c "drop database if exists welmes_affiliate_test" -c "create database welmes_affiliate_test"
AFFILIATE_TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55437/welmes_affiliate_test npm run test:affiliate:integration
SUPPORT_TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55437/welmes_support_test node scripts/safe-test-runner.mjs tests/buyer-support-operations.test.mjs
```

Observed results:

- Affiliate integration passed 9/9 on PostgreSQL and 9/9 on PGlite.
- In the hold-first ordering, an independent risk transaction acquired the partner-row lock. Payout start waited, then rejected after the hold committed. The batch remained approved and its reservation remained. A second administrator cleared the hold and payout start retried successfully.
- In the start-first ordering, payout start held the partner lock and committed processing. Risk insertion waited and committed after payout start. The later hold is retained for operations review. Automated transfer is not triggered by this state.
- Two independent partner payout requests for the same Tokyo month resulted in one partner/month request.
- Concurrent monthly batch creation returned the same batch and left one batch row.
- Concurrent approval returned one transition and one idempotent duplicate, with one approval audit row.
- Two outbox workers used separate database sessions. The target event was claimed exactly once through SKIP LOCKED.
- Buyer-support PostgreSQL suite passed 13/13, including the pre-existing trash/reply and concurrent initial-submission test.
- Full suite passed 675/675 with no skipped tests when both isolated database URLs were provided.
- Exploratory EXPLAIN ANALYZE in the functional fixture showed the outbox due index was selected and executed in 0.021 ms. The click query scanned only 3 fixture rows and executed in 0.019 ms. This tiny functional dataset is not representative and is not a service performance result.

Limitations: payment-review mutation versus payout start, refund adjustment versus payout start, refund during processing, transfer ambiguity under live operator actions, hosted Supabase authorization/scheduling and DB-backed browser flows were not tested here. The PostgreSQL instance models the database engine, not Supabase Auth/PostgREST/Storage/Cron.
