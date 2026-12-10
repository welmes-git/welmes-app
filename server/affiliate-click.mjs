import { createClient } from '@supabase/supabase-js';
import { createHash, randomBytes } from 'node:crypto';
import { affiliateCookieToken, affiliateCookieValue, signAffiliateToken } from './affiliate-cookie.mjs';

const env = (key) => process.env[key] || '';

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...extra,
    },
  });
}

function admin() {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  if (!key || !url) throw new Error('AFFILIATE_SERVICE_UNAVAILABLE');
  return createClient(url, key, { auth: { persistSession: false } });
}

function destination(value) {
  return typeof value === 'string' && /^(?:\/|\/products(?:\/\d+)?)$/.test(value) ? value : '/products';
}

export async function handleAffiliateClickRequest(request) {
  const url = new URL(request.url);
  if (!['GET', 'POST'].includes(request.method)) return json({ code: 'METHOD_NOT_ALLOWED' }, 405, { allow: 'GET, POST' });
  const code = request.method === 'GET' ? url.searchParams.get('code') || '' : '';
  if (request.method === 'POST' && request.headers.get('origin') !== url.origin) return json({ code: 'ORIGIN_REJECTED' }, 403);

  let body = {};
  if (request.method === 'POST') {
    const raw = await request.text();
    if (raw.length > 2048) return json({ code: 'PAYLOAD_TOO_LARGE' }, 413);
    try { body = JSON.parse(raw); } catch { return json({ code: 'INVALID_BODY' }, 400); }
  }
  const selectedCode = request.method === 'POST' ? body.code : code;
  if (typeof selectedCode !== 'string' || !/^[A-Za-z0-9_-]{12,32}$/.test(selectedCode)) {
    return json({ code: 'INVALID_LINK' }, 400);
  }

  try {
    const supabase = admin();
    const { data: decision, error } = await supabase.rpc('affiliate_redirect_destination', { p_code: selectedCode });
    if (error || !decision) return json({ code: 'LINK_LOOKUP_UNAVAILABLE' }, 503);
    const next = destination(decision.destination);
    if (request.method === 'GET') return json({ valid: Boolean(decision.valid), trackable: Boolean(decision.trackable), lifetime: Boolean(decision.lifetime), destination: next });
    if (body.consent !== 'granted' && body.consent !== 'denied') return json({ code: 'CONSENT_REQUIRED' }, 400);
    if (!decision.valid) return json({ valid: false, destination: next });
    if (/bot|crawler|spider|facebookexternalhit|slackbot|telegrambot|whatsapp|discordbot|preview/i.test(request.headers.get('user-agent') || '')
      || /prefetch|preview/i.test(`${request.headers.get('purpose') || ''} ${request.headers.get('sec-purpose') || ''}`)) {
      return json({ valid: true, tracked: false, destination: next });
    }
    const cookieHash = affiliateCookieToken(request.headers, env('AFFILIATE_COOKIE_SECRET'));
    if (body.consent === 'denied') {
      if (cookieHash) {
        const { error: revokeError } = await supabase.rpc('affiliate_revoke_session', { p_session_token_hash: cookieHash });
        if (revokeError) return json({ code: 'AFFILIATE_REVOCATION_UNAVAILABLE' }, 503);
      }
      return json({ valid: true, tracked: false, destination: next }, 200, {
        'set-cookie': 'welmes-affiliate=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax',
      });
    }
    if (!decision.trackable) {
      return json({ valid: true, tracked: false, destination: next }, 200, {
        'set-cookie': 'welmes-affiliate=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax',
      });
    }

    const secret = env('AFFILIATE_COOKIE_SECRET');
    if (!secret) return json({ code: 'AFFILIATE_CONSENT_SERVICE_UNAVAILABLE' }, 503);
    const revoked = cookieHash
      ? await supabase.rpc('affiliate_session_is_revoked', { p_session_token_hash: cookieHash })
      : { data: false, error: null };
    if (revoked.error) return json({ code: 'AFFILIATE_SESSION_UNAVAILABLE' }, 503);
    const token = cookieHash && !revoked.data
      ? affiliateCookieValue(request.headers, secret)
      : randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest();
    const { data: recorded, error: recordError } = await supabase.rpc('affiliate_record_qualified_click', {
      p_code: selectedCode,
      p_session_token_hash: `\\x${tokenHash.toString('hex')}`,
    });
    if (recordError || !recorded?.trackable) return json({ code: 'AFFILIATE_CLICK_NOT_RECORDED' }, 503);
    const signed = signAffiliateToken(token, secret);
    return json({ valid: true, tracked: true, destination: next }, 200, {
      'set-cookie': `welmes-affiliate=${signed}; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Lax`,
    });
  } catch {
    return json({ code: 'AFFILIATE_SERVICE_UNAVAILABLE' }, 503);
  }
}
