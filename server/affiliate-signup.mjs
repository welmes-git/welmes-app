import { createClient } from '@supabase/supabase-js';
import { affiliateCookieToken } from './affiliate-cookie.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});

export function createAffiliateSignupHandler({ env = process.env, client } = {}) {
  return async request => {
    if (request.method !== 'POST') return json({ code: 'METHOD_NOT_ALLOWED' }, 405);
    if (request.headers.get('origin') !== new URL(request.url).origin) return json({ code: 'ORIGIN_REJECTED' }, 403);
    const raw = await request.text();
    if (raw.length > 1024) return json({ code: 'PAYLOAD_TOO_LARGE' }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ code: 'INVALID_BODY' }, 400); }
    if (!body || !['prepare','complete'].includes(body.action)) return json({ code: 'INVALID_ACTION' }, 400);
    const hash = affiliateCookieToken(request.headers, env.AFFILIATE_COOKIE_SECRET);
    if (!hash) return json({ receipt: null });
    try {
      const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
      const key = env.SUPABASE_SERVICE_ROLE_KEY;
      if (!client && (!url || !key)) return json({ code: 'AFFILIATE_SIGNUP_UNAVAILABLE' }, 503);
      const db = client || createClient(url, key, { auth: { persistSession: false } });
      const { data: receipt, error } = await db.rpc('prepare_affiliate_signup', { p_session_token_hash: hash });
      if (error) return json({ code: 'AFFILIATE_SIGNUP_UNAVAILABLE' }, 503);
      if (body.action === 'complete' && receipt) {
        const bearer = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
        if (!bearer) return json({ code: 'AUTH_REQUIRED' }, 401);
        const { data, error: authError } = await db.auth.getUser(bearer);
        if (authError || !data.user) return json({ code: 'AUTH_REQUIRED' }, 401);
        const { error: completionError } = await db.rpc('complete_affiliate_signup', { p_user: data.user.id, p_receipt: receipt });
        if (completionError) return json({ code: 'AFFILIATE_SIGNUP_UNAVAILABLE' }, 503);
        return json({ ok: true });
      }
      return json({ receipt });
    } catch { return json({ code: 'AFFILIATE_SIGNUP_UNAVAILABLE' }, 503); }
  };
}
export const handleAffiliateSignupRequest = createAffiliateSignupHandler();
