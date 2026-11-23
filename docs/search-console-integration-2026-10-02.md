# WELMES Search Console integration status — 2026-10-02

## Confirmed external state

- Google account: welmes0001@gmail.com (user explicitly switched from personal account).
- Domain property: sc-domain:welmes.business, DNS ownership verification succeeded.
- Cloudflare: added one root TXT verification record; existing website/mail records preserved.
- Submitted https://www.welmes.business/sitemap-index.xml and resubmitted once.
- Search Console still reports sitemap could not be fetched. Do not describe submission as successful processing. Public index and all 11 language child sitemaps return HTTP 200; each child currently contains 152 URLs. Homepage URL inspection says indexed; live test says indexing allowed. Google sitemap processing cause remains undetermined.
- User completed Google Cloud initial Terms acceptance.
- Created Google Cloud project WELMES Search Analytics, ID welmes-search-analytics.
- User explicitly approved API Terms; Search Console API enabled and confirmed UI status.
- Console says account 2-step verification required starting October 4, 2026. User must configure their authentication settings themselves.

## Credential recovery and completed implementation

- User explicitly approved deletion/replacement. Old key b65e424f6b087784462afb6a0aec1b01020b892d deleted; console success toast confirmed.
- To avoid browser Blob download failure, generated an RSA private key locally and uploaded only an X.509 public certificate using Google's supported external-key upload. Certificate generic subject CN=unused; valid until 2027-10-02 14:28:25 UTC (23:28:25 JST). Plan rotation before expiry.
- Verified Google public certificate metadata matches replacement key ID 55f1103127cba02a3b8b37262d687cb5ad24f535.
- Server credential JSON saved outside repository at /Users/kimmingyu/.config/welmes/gsc/credentials.json, mode 0600. No secret contents logged.
- Actual read-only OAuth authentication and Search Console country reporting succeeded for 2026-08-31 through 2026-09-29; zero returned rows, not an authentication error.
- Restricted Search Console grant visibly confirmed in user list.
- Vercel Production secrets GSC_SERVICE_ACCOUNT_JSON and CRON_SECRET set. No client VITE secret or preview configuration.
- server/search-console-sync.mjs queries property totals without dimensions, separate daily series and top 1,000 rows for page/query/country/device. Does not sum dimension rows into property totals. Final data, Pacific dates, trailing 3-day exclusion, 7/30/90-day snapshots.
- api/search-console.ts: admin-validated status/refresh, origin validation for browser writes, cron secret comparison, safe error responses, no-store. Daily 19:00 UTC = 04:00 JST with 3 reporting periods; Vercel cron execution time can vary.
- SQL migration 20261013 applied: service-only storage/RPC, atomic 10-minute cooldown and 5-minute lease. Failed refresh preserves last-success snapshot; writes safe error only. Snapshots overwrite each period, no CSV masquerading.
- Admin search API panel uses KO/JA translations and distinguishes missing Google data, stale success, failure, configuration and never-fetched states. CSV remains independent.
- Seven focused tests passed (signature, Pacific boundary, upstream metrics, property totals independence, preservation on failure, cooldown, SQL permissions), TypeScript/API checks, ESLint and production build passed.
- Final production deployment READY: dpl_2nNAyu7c7CnVMzy5K5L3fHtGtfhD, aliased https://www.welmes.business.
- Production endpoint unauthenticated GET returned 401. Authorized cron first sync returned 200 and successfully wrote 7/30/90-day snapshots at 23:37 JST, all empty Google results (totals null, no upstream errors).
- Live DB confirms anonymous/member table reads and member sync execution denied.
- Production admin UI confirmed server configured + last successful time + missing Google data message, cooldown behavior, and Japanese translation. Reporting period selector added in final deployment.
- Client bundle checked for private key absence; local credential file mode 0600 verified.
- Daily cron schedule configured; future automatic executions have not yet occurred. Sitemap Google fetch failure remains a separate unresolved issue.

Google docs: https://docs.cloud.google.com/iam/docs/keys-upload

Browser handoff: Search Console 6; Cloudflare 8; Google Cloud 9; production admin traffic 3.
