# Google OAuth Staging configuration and evidence

Google-only sign-in was requested and authorized by the operator. Production settings remain unchanged. Staging uses `VITE_GOOGLE_AUTH_ENABLED=true`; the application defaults to disabled elsewhere.

## Confirmed configuration

| Item | Value |
| --- | --- |
| Google Cloud account and support contact | `mingyu@welmes.business` |
| Organization | `welmes.business` |
| Dedicated Google Cloud project | `welmes-staging-oauth` · WELMES Staging OAuth |
| Consent display name | WELMES Business Staging |
| Audience | External, Testing; approved test user only |
| API user-data policy | Operator explicitly confirmed authority and approved acceptance |
| OAuth client | WELMES Staging Web OAuth, Web application |
| Google redirect URI | `https://zkzxrpfmoskwhitkaudu.supabase.co/auth/v1/callback` |
| Supabase project | `zkzxrpfmoskwhitkaudu` (isolated Staging) |
| Supabase manual identity linking | Disabled; no automatic client-side linking action is called |
| Stable WELMES callback | `https://welmes-app-env-staging-welmes0001-8815s-projects.vercel.app/auth/callback` |
| Tested WELMES origin | `https://welmes-or4b0d498-welmes0001-8815s-projects.vercel.app` |
| Tested application commit | `0a663c7` (Google callback origin fix, following `cad6919`) |
| Additional Staging DB fix | `20270119_member_review_status_grant.sql`, commit `faa9175` |

The earlier personal-account project `gen-lang-client-0026075006` was inspected but never configured or used. The business account could not access that project. The operator then expressly authorized creating a project if needed, so the dedicated project above was created under the business organization. No IAM access was granted on the personal project and no billing upgrade was performed.

The initially displayed OAuth secret was replaced before integration; the original secret was disabled and deleted. The replacement is held only in the Staging Auth provider configuration and a private local file outside the repository (`0600`). Secret values are absent from reports and source control. The provider configuration backup also stays in the private directory.

## Authentication and referral behavior

Google uses PKCE with a verifier in the initiating tab's session storage. The Callback stays on the same origin; Supabase accepts only explicitly allowlisted Staging Callback URLs. Email confirmation keeps its existing flow and can be opened in another tab. Before leaving for Google, `/api/affiliate-signup` verifies the existing signed first-touch cookie and stores a signed, HttpOnly, SameSite=Lax, Secure-on-HTTPS referral receipt for 15 minutes. The Callback exchanges the authorization code, verifies the OAuth user on the server, and invokes the existing signup completion RPC. Referrer IDs and client-provided user IDs are not trusted.

Existing accounts have no new signup claim. A previous referral remains immutable after another affiliate link or an OAuth login. Callback replays do not repeat the code exchange. A failed server completion can retry from the short-lived tab session. Google sign-in is hidden for a signed-in member; this integration does not silently link another Google identity to an active account.

## Verified results

- `VERIFIED_HOSTED`: actual Google account chooser and consent → Supabase PKCE HTTP 200 → server referral completion HTTP 200 → member profile → existing business application flow. Product referral metadata, initial product `990991`, 100bps, and one referral row are recorded in [Hosted Google evidence](../output/lifetime-rc-20261210/hosted-google-signup.json).
- `VERIFIED_HOSTED`: another Affiliate's product link, QA logout and Google re-login preserve the same referral. Invalid Callback replay is rejected. The final two-account [Auth evidence](../output/lifetime-rc-20261210/hosted-email-and-google-referrals.json) retains the original product and invitation referrers without duplicates.
- `VERIFIED_HOSTED`: approved test recipient receives a real Supabase confirmation email after an invitation signup; opening the link completes one `invitation` referral at 100bps. The mail's token is used privately and is not in evidence files.
- `VERIFIED_LOCAL`: `npm run test:google-oauth:browser` covers PKCE new signup, cancellation, replay, existing Google login without a new claim, and hidden account-linking control. Server tests cover signed-cookie, Origin, verified identity and disabled-provider boundaries.
- `VERIFIED_HOSTED`: a synthetic business application is submitted normally. The existing administrator approval initially failed with missing UPDATE(status) grant. The additive migration restores that column only; RLS, self-approval guard and suspension RPC stay intact. It then succeeds through the normal administrator UI.

Hosted Google invitation-first signup, Google/email automatic identity merge, provider consent cancellation and a new Google account with no referral have not all been exercised with separate approved test identities. Local scenarios remain labeled as local. Public Google branding/review, Production credentials and Production redirect setup require separate launch authorization.
