import { createClient } from '@supabase/supabase-js';
import { affiliateCookieToken, signAffiliateToken, verifyAffiliateCookie } from './affiliate-cookie.mjs';

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers },
});

const googleReceiptName = 'welmes-google-referral';
function googleReceipt(headers, secret) {
  const signed = (headers.get('cookie') || '').split(';').map(value => value.trim()).find(value => value.startsWith(googleReceiptName + '='))?.slice(googleReceiptName.length + 1);
  return verifyAffiliateCookie(signed, secret + ':google-oauth') ? signed.slice(0, signed.lastIndexOf('.')) : null;
}
function googleCookie(request, value) {
  return `${googleReceiptName}=${value}; Path=/api/affiliate-signup; HttpOnly; SameSite=Lax; Max-Age=${value ? 900 : 0}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
}

export function createAffiliateSignupHandler({ env = process.env, client } = {}) {
  return async request => {
    if (request.method !== 'POST') return json({ code: 'METHOD_NOT_ALLOWED' }, 405);
    if (request.headers.get('origin') !== new URL(request.url).origin) return json({ code: 'ORIGIN_REJECTED' }, 403);
    const raw = await request.text();
    if (raw.length > 1024) return json({ code: 'PAYLOAD_TOO_LARGE' }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ code: 'INVALID_BODY' }, 400); }
    if (!body || !['prepare','complete','prepare_google','complete_google'].includes(body.action)) return json({ code: 'INVALID_ACTION' }, 400);
    const isGoogle = body.action.endsWith('_google');
    if (isGoogle && env.VITE_GOOGLE_AUTH_ENABLED !== 'true') return json({ code: 'GOOGLE_AUTH_DISABLED' }, 503);
    const hash = affiliateCookieToken(request.headers, env.AFFILIATE_COOKIE_SECRET);
    if (!hash && body.action !== 'complete_google') return json({ receipt: null }, 200,
      isGoogle ? { 'set-cookie': googleCookie(request, '') } : {});
    try {
      const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
      const key = env.SUPABASE_SERVICE_ROLE_KEY;
      if (!client && (!url || !key)) return json({ code: 'AFFILIATE_SIGNUP_UNAVAILABLE' }, 503);
      const db = client || createClient(url, key, { auth: { persistSession: false } });
      if (body.action === 'complete_google') {
        const bearer = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
        if (!bearer) return json({ code: 'AUTH_REQUIRED' }, 401);
        const { data, error: authError } = await db.auth.getUser(bearer);
        if (authError || !data.user) return json({ code: 'AUTH_REQUIRED' }, 401);
        const receipt = env.AFFILIATE_COOKIE_SECRET ? googleReceipt(request.headers, env.AFFILIATE_COOKIE_SECRET) : null;
        if (receipt) {
          const { error } = await db.rpc('complete_affiliate_signup', { p_user: data.user.id, p_receipt: receipt });
          if (error) return json({ code: 'AFFILIATE_SIGNUP_UNAVAILABLE' }, 503);
        }
        return json({ ok: true }, 200, { 'set-cookie': googleCookie(request, '') });
      }
      const { data: receipt, error } = await db.rpc('prepare_affiliate_signup', { p_session_token_hash: hash });
      if (error) return json({ code: 'AFFILIATE_SIGNUP_UNAVAILABLE' }, 503);
      if (body.action === 'prepare_google') {
        const signed = receipt ? signAffiliateToken(receipt, env.AFFILIATE_COOKIE_SECRET + ':google-oauth') : '';
        return json({ ok: true }, 200, { 'set-cookie': googleCookie(request, signed) });
      }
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
