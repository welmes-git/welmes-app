import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { safeReturnTo } from './authFlow';

const STORAGE_KEY = 'welmes-google-oauth';
const ATTEMPT_KEY = `${STORAGE_KEY}-attempt`;
let googleClient: SupabaseClient | undefined;
type GoogleAuthentication = { destination: string; userId: string };
let completion: Promise<GoogleAuthentication> | undefined;

export const googleSignInEnabled = import.meta.env.VITE_GOOGLE_AUTH_ENABLED === 'true';

function client() {
  // OAuth uses its own PKCE verifier. Email confirmation retains the existing
  // cross-device flow and never depends on this browser's verifier.
  googleClient ??= createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
    auth: { flowType: 'pkce', storageKey: STORAGE_KEY, storage: window.sessionStorage,
      persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return googleClient;
}

function clearAttempt() {
  for (const key of [ATTEMPT_KEY, STORAGE_KEY, `${STORAGE_KEY}-code-verifier`, `${STORAGE_KEY}-user`]) sessionStorage.removeItem(key);
}

export async function startGoogleSignIn(returnTo: string | null = null) {
  if (!googleSignInEnabled) throw new Error('GOOGLE_AUTH_DISABLED');
  const existing = await supabase.auth.getSession();
  if (existing.data.session) throw new Error('GOOGLE_ACCOUNT_LINKING_NOT_SUPPORTED');
  completion = undefined;
  clearAttempt();
  // Resolve referral evidence before leaving WELMES. The server keeps its
  // signed receipt in an HttpOnly cookie; no referrer ID enters the OAuth URL.
  const prepared = await fetch('/api/affiliate-signup', { method: 'POST', credentials: 'same-origin',
    headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'prepare_google' }) });
  if (!prepared.ok) throw new Error('REFERRAL_VERIFICATION_UNAVAILABLE');
  sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify({ startedAt: Date.now(), returnTo: safeReturnTo(returnTo) }));
  const { data, error } = await client().auth.signInWithOAuth({ provider: 'google', options: {
    // PKCE verifier and referral cookie belong to this exact origin. Sending a
    // preview host back to a canonical host would lose both credentials.
    redirectTo: `${window.location.origin}/auth/callback`, skipBrowserRedirect: true,
    queryParams: { prompt: 'select_account' },
  } });
  if (error || !data.url) { clearAttempt(); throw error || new Error('GOOGLE_AUTH_UNAVAILABLE'); }
  const target = new URL(data.url);
  if (target.origin !== new URL(import.meta.env.VITE_SUPABASE_URL).origin || target.pathname !== '/auth/v1/authorize') {
    clearAttempt(); throw new Error('INVALID_OAUTH_TARGET');
  }
  window.location.assign(target.toString());
}

export function completeGoogleSignIn(): Promise<GoogleAuthentication> {
  // React StrictMode and callback retries share one exchange. PKCE codes are
  // one-use, so a duplicate render must not consume or overwrite the result.
  if (!completion) {
    const task = finishGoogleSignIn();
    completion = task;
    void task.then(() => { if (completion === task) completion = undefined; }, () => { if (completion === task) completion = undefined; });
  }
  return completion;
}

export function clearGoogleSignInAttempt() {
  clearAttempt();
}

async function finishGoogleSignIn() {
  if (!googleSignInEnabled) throw new Error('GOOGLE_AUTH_DISABLED');
  let attempt: { startedAt?: number; returnTo?: string } | null = null;
  try { attempt = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY) || 'null'); } catch { /* Reject malformed attempt. */ }
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  if (!attempt || !Number.isFinite(attempt.startedAt) || Date.now() - Number(attempt.startedAt) > 15 * 60_000
    || Number(attempt.startedAt) > Date.now() || params.has('error')) {
    clearAttempt(); window.history.replaceState(null, '', '/auth/callback');
    throw new Error('OAUTH_ATTEMPT_INVALID');
  }
  const { data, error } = code
    ? await client().auth.exchangeCodeForSession(code)
    : await client().auth.getSession();
  window.history.replaceState(null, '', '/auth/callback');
  if (error || !data.session) { clearAttempt(); throw error || new Error('OAUTH_SESSION_MISSING'); }
  const response = await fetch('/api/affiliate-signup', { method: 'POST', credentials: 'same-origin',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session.access_token}` },
    body: JSON.stringify({ action: 'complete_google' }) });
  if (!response.ok) {
    // The temporary PKCE client retains the session in this tab only so the
    // callback can retry server completion without exchanging the code again.
    throw new Error('REFERRAL_VERIFICATION_UNAVAILABLE');
  }
  const { error: sessionError } = await supabase.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  if (sessionError) throw sessionError;
  const destination = safeReturnTo(attempt.returnTo || null) || '/';
  return { destination, userId: data.session.user.id };
}
