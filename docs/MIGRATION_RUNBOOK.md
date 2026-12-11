# Migration runbook

The canonical source of database changes is `supabase/migrations/`. Apply those
files through the Supabase migration engine. The root-level `staging_deploy*.sql`
and `.tmp-deploy*.sql` files are historical/manual recovery artifacts; they are
not interchangeable with the current schema and must not be pasted into the SQL
editor as a full deployment.

Before any non-production deployment, run:

```sh
npm run check:migrations
npm run test:affiliate:integration
```

With a Supabase access token and the intended linked project selected, inspect
the remote history first:

```sh
supabase migration list --linked
```

If the remote history is complete, apply the pending files with:

```sh
supabase db push --linked
```

If the remote schema was changed manually and the history is missing or out of
sync, stop before `db push`. Reconcile the remote migration history with the
Supabase CLI for that exact project, then apply the missing timestamped files in
order. Do not mark a migration applied merely because a similarly named table
exists: later migrations also change functions, triggers, grants, RLS, and
views.

The affiliate migration sequence currently ends at
`20270120_affiliate_release_integrity_monitor.sql` (125 unique versions). The installed Production baseline remains at `20270113_server_read_grants.sql` (118 versions in the canonical source; the actual Production ledger is absent). Its exact reviewed Lifetime delta is `20270114` through `20270120`, seven files. A fresh local install is the minimum
acceptance check; it must install every migration in order and pass the focused
integration suite. Production or staging readiness additionally requires a
remote migration list and post-apply smoke checks against the same non-production
project.

Do not apply this whole history to Production. A read-only snapshot on 2026-12-11 confirms existing affiliate tables and functions but no Lifetime tables/functions, no migration ledger and all activation flags off. Restore the latest authorized backup into an isolated local database, match the preexisting function/grant/RLS/index/constraint hashes, then rehearse exactly the seven new files as one reviewed transaction. The release runbook contains the approval boundaries. No Production migration or feature activation is authorized by this file.

Migration versions are unique numeric prefixes. Older same-day files were
renamed with a time suffix (for example `202609169999_supply_pilot.sql`) so the
Supabase migration ledger cannot collapse two different files into one version.
