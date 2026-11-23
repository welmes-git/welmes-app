// WELMES — PayPal webhook receiver.
//
// The capture is synchronous, so payment itself was covered. What happens after it
// was not: a refund issued from the PayPal dashboard, a capture reversed or denied
// once settled, or a buyer opening a dispute all occur on PayPal's side and never
// ran any of our code. Orders stayed `paid` and kept their place in the fulfilment
// queue, so goods could ship for money we no longer held.
//
// Two things make this endpoint safe to expose:
//
//   1. SIGNATURE VERIFICATION. This URL is public and unauthenticated by
//      necessity. Without verification anyone could POST
//      {"event_type":"PAYMENT.CAPTURE.REFUNDED", ...} and cancel orders or restore
//      stock at will. Every request is checked against
//      /v1/notifications/verify-webhook-signature before it is read, and a request
//      that fails is answered 401 without touching the database.
//
//   2. IDEMPOTENCY. PayPal retries a delivery until it receives a 2xx, so repeats
//      are normal rather than exceptional. `apply_paypal_webhook_event` commits
//      the event, provider ledger, order transition and outcome atomically.
//
// Env: PAYPAL_WEBHOOK_ID (from the PayPal dashboard where the webhook is
//      registered), plus the PayPal and service-role credentials used elsewhere.
import { createClient } from '@supabase/supabase-js';
import { interpretEvent, eventId, readNodeWebhookBody, readWebWebhookBody } from '../server/webhook.mjs';

const env = (...keys: string[]): string => {
  for (const key of keys) {
    const value = process.env[key];
    if (value) return value;
  }
  return '';
};

const PAYPAL_BASE = () =>
  env('PAYPAL_ENV') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function methodNotAllowed(): Response {
  const response = json({ code: 'METHOD_NOT_ALLOWED' }, 405);
  response.headers.set('allow', 'POST');
  return response;
}

function bodyReadError(error: unknown): Response {
  const tooLarge = (error as { message?: unknown } | null)?.message === 'WEBHOOK_BODY_TOO_LARGE';
  return json({ code: tooLarge ? 'PAYLOAD_TOO_LARGE' : 'INVALID_BODY' }, tooLarge ? 413 : 400);
}

async function paypalToken(): Promise<string> {
  const id = env('PAYPAL_CLIENT_ID', 'VITE_PAYPAL_CLIENT_ID');
  const secret = env('PAYPAL_CLIENT_SECRET');
  if (!id || !secret) throw new Error('PAYPAL_NOT_CONFIGURED');
  const res = await fetch(`${PAYPAL_BASE()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`PAYPAL_AUTH_FAILED:${res.status}`);
  return (body as { access_token: string }).access_token;
}

function admin() {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) throw new Error('SERVICE_ROLE_NOT_CONFIGURED');
  return createClient(env('SUPABASE_URL', 'VITE_SUPABASE_URL'), key, { auth: { persistSession: false } });
}

/**
 * Ask PayPal whether they sent this. The raw body must be passed through
 * unmodified — verification is over the exact bytes, so re-serialising a parsed
 * object changes key order or spacing and the signature stops matching.
 */
async function verifySignature(headers: Headers, rawBody: string): Promise<boolean> {
  const webhookId = env('PAYPAL_WEBHOOK_ID');
  if (!webhookId) throw new Error('WEBHOOK_ID_NOT_CONFIGURED');

  const required = {
    transmission_id: headers.get('paypal-transmission-id'),
    transmission_time: headers.get('paypal-transmission-time'),
    cert_url: headers.get('paypal-cert-url'),
    auth_algo: headers.get('paypal-auth-algo'),
    transmission_sig: headers.get('paypal-transmission-sig'),
  };
  // A caller forging an event would not have these at all.
  if (Object.values(required).some((v) => !v)) return false;

  const res = await fetch(`${PAYPAL_BASE()}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${await paypalToken()}`,
      'content-type': 'application/json',
    },
    body: `{"transmission_id":${JSON.stringify(required.transmission_id)},`
      + `"transmission_time":${JSON.stringify(required.transmission_time)},`
      + `"cert_url":${JSON.stringify(required.cert_url)},`
      + `"auth_algo":${JSON.stringify(required.auth_algo)},`
      + `"transmission_sig":${JSON.stringify(required.transmission_sig)},`
      + `"webhook_id":${JSON.stringify(webhookId)},`
      // Interpolated rather than assembled by JSON.stringify so the body PayPal
      // signed is the body PayPal re-hashes.
      + `"webhook_event":${rawBody}}`,
  });
  const body = await res.json().catch(() => ({}));
  return res.ok && String((body as { verification_status?: string }).verification_status) === 'SUCCESS';
}

async function handle(request: Request): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed();

  let rawBody: string;
  try {
    rawBody = await readWebWebhookBody(request);
  } catch (error) {
    return bodyReadError(error);
  }
  if (!rawBody) return json({ code: 'EMPTY_BODY' }, 400);

  let verified: boolean;
  try {
    verified = await verifySignature(request.headers, rawBody);
  } catch (error) {
    const message = (error as Error).message;
    // Misconfiguration, not a bad request. Answering non-2xx makes PayPal retry,
    // so the event is not lost once the variable is set.
    return json({ code: 'SERVER_ERROR', detail: message }, 503);
  }
  if (!verified) {
    // Nothing has been parsed or written at this point.
    return json({ code: 'INVALID_SIGNATURE' }, 401);
  }

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ code: 'INVALID_JSON' }, 400);
  }

  const id = eventId(event);
  // Without an id we cannot de-duplicate, and PayPal will retry: acting would risk
  // restoring stock repeatedly.
  if (!id) return json({ code: 'MISSING_EVENT_ID' }, 400);

  const decision = interpretEvent(event);
  const supabase = admin();

  // One DB transaction owns the event id, provider ledgers, order row and outcome.
  // An old DB has no safe fallback: return non-2xx so PayPal retries after rollout.
  try {
    const { data, error } = await supabase.rpc('apply_paypal_webhook_event', {
      p_event: event,
      p_decision: decision,
    });
    if (error) return json({ code: 'WEBHOOK_RETRY_REQUIRED', eventId: id }, 503);
    return json({ ok: true, eventId: id, ...((data ?? {}) as Record<string, unknown>) });
  } catch {
    return json({ code: 'WEBHOOK_RETRY_REQUIRED', eventId: id }, 503);
  }
}

// Node-style (req, res) and Web-style (Request) invocations are both supported,
// for the same reason api/ssr.ts does it: Vercel may use either.
type NodeReq = { url?: string; method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown };
type NodeRes = { statusCode: number; setHeader: (k: string, v: string) => void; end: (b?: string) => void };

async function sendNodeResponse(response: Response, res: NodeRes): Promise<void> {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(await response.text());
}

export default async function handler(a: Request | NodeReq, b?: NodeRes): Promise<Response | void> {
  if (b && typeof b.end === 'function') {
    const req = a as NodeReq;
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers || {})) {
      if (typeof value === 'string') headers.set(key, value);
      else if (Array.isArray(value) && value[0]) headers.set(key, value[0]);
    }
    const method = (req.method || 'POST').toUpperCase();
    if (method !== 'POST') return sendNodeResponse(methodNotAllowed(), b);
    // With bodyParser disabled, IncomingMessage carries an unread stream rather
    // than req.body. Consume it before constructing the Web Request.
    let raw: string;
    try {
      raw = await readNodeWebhookBody(req);
    } catch (error) {
      return sendNodeResponse(bodyReadError(error), b);
    }
    const request = new Request(`https://internal.invalid${req.url || '/api/paypal-webhook'}`, {
      method,
      headers,
      body: raw,
    });
    const response = await handle(request);
    return sendNodeResponse(response, b);
  }
  return handle(a as Request);
}

// Signature verification hashes the exact bytes PayPal sent, so the body must not
// be parsed before we see it.
export const config = { api: { bodyParser: false } };
