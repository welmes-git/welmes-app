// WELMES — PayPal order creation and capture, server-side.
//
// Why this file exists: the checkout used to call `actions.order.create()` with
// a browser-computed `amount.value` and `actions.order.capture()` straight from
// the page. Nothing ever compared the captured money to the order, so editing
// the amount in DevTools bought goods for one yen. The client secret also can
// never reach the browser, so capture must happen here.
//
// Flow (order first, money second — deliberately):
//   POST /api/paypal?action=create
//     1. Verify the caller's Supabase session.
//     2. `place_order` RPC re-prices the cart, reserves stock and freezes the
//        charge currency/amount on the order row.
//     3. Create the PayPal order for exactly that frozen amount, with
//        custom_id = our order id.
//   POST /api/paypal?action=capture
//     4. Capture, then verify amount + currency + custom_id against the row.
//     5. Verified completion → mark_order_paid. Uncertain results preserve the
//        reservation; mismatches require review rather than an unrelated refund.
//
// The order reserves recorded availability before provider approval. This does
// not certify physical stock, supplier allocation or the shipment lead time.
//
// Env: PAYPAL_CLIENT_ID (or VITE_PAYPAL_CLIENT_ID), PAYPAL_CLIENT_SECRET,
//      PAYPAL_ENV=sandbox|live, SUPABASE_URL (or VITE_SUPABASE_URL),
//      SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY), SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from '@supabase/supabase-js';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import {
  parseOrderRequest,
  syncFxRates,
  currencyDecimals,
  verifyCapture,
  classifyError,
} from '../server/payments.mjs';

const env = (...keys: string[]): string => {
  for (const key of keys) {
    const value = process.env[key];
    if (value) return value;
  }
  return '';
};

const PAYPAL_BASE = () =>
  env('PAYPAL_ENV') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

type Json = Record<string, unknown>;

function json(body: Json, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

// ── PayPal REST ────────────────────────────────────────────────────────────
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
  if (!res.ok) throw new Error(`PAYPAL_AUTH_FAILED:${res.status}:${JSON.stringify(body)}`);
  return (body as { access_token: string }).access_token;
}

async function paypalCall(token: string, path: string, init: RequestInit = {}): Promise<Json> {
  const res = await fetch(`${PAYPAL_BASE()}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers || {}) },
  });
  const body = (await res.json().catch(() => ({}))) as Json;
  if (!res.ok) {
    const err = new Error(`PAYPAL_HTTP_${res.status}:${JSON.stringify(body)}`);
    (err as Error & { body?: Json }).body = body;
    throw err;
  }
  return body;
}

// ── Supabase ───────────────────────────────────────────────────────────────
/** Acts AS the buyer, so `auth.uid()` inside place_order resolves to them. */
function userClient(accessToken: string) {
  return createClient(
    env('SUPABASE_URL', 'VITE_SUPABASE_URL'),
    env('SUPABASE_ANON_KEY', 'VITE_SUPABASE_ANON_KEY'),
    { global: { headers: { Authorization: `Bearer ${accessToken}` } }, auth: { persistSession: false } },
  );
}

/** Settlement functions are granted to service_role only. */
function adminClient() {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) throw new Error('SERVICE_ROLE_NOT_CONFIGURED');
  return createClient(env('SUPABASE_URL', 'VITE_SUPABASE_URL'), key, { auth: { persistSession: false } });
}

/**
 * Minimal shape `syncFxRates` needs. Declared structurally because the Supabase
 * client's generics do not survive being passed through a plain adapter.
 */
type FxStore = {
  from: (table: string) => { select: (columns: string) => Promise<{ data: unknown; error: { message: string } | null }> };
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
};

/** Lets server/payments.mjs refresh `fx_rates` without knowing about Supabase. */
function rpcAdapter(client: FxStore) {
  return {
    async readRates() {
      const { data, error } = await client.from('fx_rates').select('currency, rate_jpy, source, fetched_at');
      return { rows: (data ?? []) as { currency: string; fetched_at: string }[], error: error?.message };
    },
    async writeRates(rates: Record<string, number>) {
      const { error } = await client.rpc('upsert_fx_rates', { p_rates: rates, p_source: 'frankfurter' });
      return { error: error?.message };
    },
  };
}

function bearer(req: Request): string {
  const header = req.headers.get('authorization') || '';
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
}

function affiliateSessionHash(req: Request): string | null {
  const secret = env('AFFILIATE_COOKIE_SECRET');
  if (!secret) return null;
  const value = (req.headers.get('cookie') || '').split(';').map(part => part.trim())
    .find(part => part.startsWith('welmes-affiliate='))?.slice('welmes-affiliate='.length);
  if (!value) return null;
  const separator = value.lastIndexOf('.');
  if (separator < 1) return null;
  const token = value.slice(0,separator);
  const signature = value.slice(separator+1);
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token) || !/^[A-Za-z0-9_-]{40,64}$/.test(signature)) return null;
  const expected = createHmac('sha256',secret).update(token).digest();
  const supplied = Buffer.from(signature,'base64url');
  if (expected.length !== supplied.length || !timingSafeEqual(expected,supplied)) return null;
  return createHash('sha256').update(token).digest('hex');
}

// ── Actions ────────────────────────────────────────────────────────────────
async function createOrder(req: Request): Promise<Response> {
  const token = bearer(req);
  if (!token) return json({ code: 'NOT_AUTHENTICATED' }, 401);
  const admin = adminClient();
  const { data: version, error: versionError } = await admin.rpc('payment_integrity_version');
  if (versionError || version !== 1) return json({ code: 'PAYMENT_SETUP_REQUIRED' }, 503);
  const { data: recoveryVersion, error: recoverySetupError } = await admin.rpc('paypal_creation_recovery_version');
  if (recoverySetupError || recoveryVersion !== 1) return json({ code: 'PAYMENT_SETUP_REQUIRED' }, 503);

  let payload;
  try {
    payload = parseOrderRequest(await req.json());
  } catch (error) {
    const { status, code } = classifyError((error as Error).message);
    return json({ code }, status === 500 ? 400 : status);
  }
  if(!payload.idempotencyKey)return json({code:'INVALID_CHECKOUT_KEY'},400);

  // The rate is no longer computed here or accepted from the client:
  // `place_order` reads it from `fx_rates` and refuses a stale one. We only make
  // sure the table is current before pricing.
  try {
    await syncFxRates(rpcAdapter(adminClient() as unknown as FxStore));
  } catch { /* non-fatal: place_order enforces the hard age limit itself */ }
  const chargeCurrency = payload.displayCurrency;
  const supabase = userClient(token);

  const referralSessionHash = affiliateSessionHash(req);
  const { data, error } = await supabase.rpc(referralSessionHash ? 'place_order_with_affiliate' : 'place_order', {
    p_items: payload.items,
    p_shipping: payload.shipping,
    p_payment_method: 'paypal',
    p_po_number: payload.poNumber,
    p_notes: payload.notes,
    p_charge_currency: chargeCurrency,
    p_fx_rate: null, // deprecated and ignored by place_order
    p_idempotency_key: payload.idempotencyKey,
    ...(referralSessionHash ? { p_session_token_hash: referralSessionHash } : {}),
  });
  if (error) {
    const { status, code } = classifyError(error.message);
    return json({ code, detail: error.message }, status);
  }

  const order = data as {
    order_id: string;
    total: number;
    subtotal: number;
    vat: number;
    charge_currency: string;
    charge_amount: number;
    fx_rate: number;
    reused: boolean;
  };

  const requestHash = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  return provisionPayPalOrder(order, requestHash, order.reused);
}

type FrozenPayPalOrder = { order_id:string; subtotal:number; vat:number; total:number; charge_currency:string; charge_amount:number; fx_rate?:number };
const creationSummary = (order:FrozenPayPalOrder,paypalOrderId:string) => ({
  orderId:order.order_id,paypalOrderId,subtotal:Number(order.subtotal),vat:Number(order.vat),total:Number(order.total),
  chargeCurrency:order.charge_currency,chargeAmount:Number(order.charge_amount),fxRate:Number(order.fx_rate??1),
});
async function provisionPayPalOrder(order:FrozenPayPalOrder,requestHash:string,reused:boolean):Promise<Response> {
  const admin=adminClient();
  const {data:begun,error:beginError}=await admin.rpc('begin_paypal_order_creation',{p_order_id:order.order_id,p_request_hash:requestHash,p_reused:reused});
  if(beginError) return json({code:beginError.message.includes('IDEMPOTENCY_CONFLICT')?'CHECKOUT_IDEMPOTENCY_CONFLICT':'CHECKOUT_CREATION_REVIEW_REQUIRED',orderId:order.order_id},409);
  if(!begun||(!begun.already_paid&&!begun.paypal_order_id&&begun.retry_allowed!==true))return json({code:'PAYMENT_SETUP_REQUIRED',orderId:order.order_id},503);
  if(begun?.already_paid) return json({code:'PAYMENT_ALREADY_COMPLETED',orderId:order.order_id},409);
  if(begun?.paypal_order_id) return json(creationSummary(order,String(begun.paypal_order_id)));
  // Amount sent to PayPal comes from the DB row, not from the request body.
  const decimals = currencyDecimals(String(order.charge_currency));
  const value = Number(order.charge_amount).toFixed(decimals);

  try {
    const paypalOrder = await paypalCall(await paypalToken(), '/v2/checkout/orders', {
      method: 'POST',
      headers: { 'PayPal-Request-Id': order.order_id },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [{
          reference_id: order.order_id,
          custom_id: order.order_id,
          invoice_id: order.order_id,
          description: `WELMES order ${order.order_id}`,
          amount: { currency_code: order.charge_currency, value },
        }],
        application_context: { shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW' },
      }),
    });

    const { error: bindingError } = await admin.rpc('bind_paypal_order', {
      p_order_id: order.order_id, p_paypal_order_id: String(paypalOrder.id ?? ''),
    });
    if (bindingError) throw new Error('PAYPAL_ORDER_BINDING_FAILED');

    return json(creationSummary(order,String(paypalOrder.id)));
  } catch {
    // A response loss cannot establish that the provider did not create an order.
    // Keep the same key and reservation; never cancel on an uncertain create.
    return json({ code:'PAYMENT_PENDING',orderId:order.order_id,retryable:true },202);
  }
}

async function recoveryOrder(req:Request,resumeCreation=false):Promise<Response> {
  const token=bearer(req);if(!token)return json({code:'NOT_AUTHENTICATED'},401);
  const caller=userClient(token);const {data:identity,error:identityError}=await caller.auth.getUser();
  if(identityError||!identity.user)return json({code:'NOT_AUTHENTICATED'},401);
  const body=await req.json().catch(()=>({}));
  const key=typeof body.idempotencyKey==='string'?body.idempotencyKey.trim():'';
  const id=typeof body.orderId==='string'?body.orderId.trim():'';
  if((!key&&!id)||key.length>80||id.length>100)return json({code:'INVALID_REQUEST'},400);
  const {data:member,error:memberError}=await caller.from('members').select('id').eq('auth_id',identity.user.id).maybeSingle();
  if(memberError||!member)return json({code:'NOT_AUTHENTICATED'},401);
  let query=caller.from('orders').select('id,member_id,status,payment_status,paypal_order_id,subtotal,vat,total,charge_currency,charge_amount,fx_rate,payment_provider,payment_review_required,dispute_status,paypal_creation_inflight,paypal_creation_started_at,paypal_create_request_hash').eq('member_id',member.id);
  query=key?query.eq('idempotency_key',key):query.eq('id',id);
  const {data:order,error}=await query.maybeSingle();
  if(error)return json({code:'PAYMENT_SETUP_REQUIRED'},503);
  if(!order)return json({found:false});
  if(order.payment_provider!=='paypal')return json({code:'PAYPAL_PAYMENT_METHOD_REQUIRED'},409);
  if(resumeCreation){
    if(!order.paypal_create_request_hash)return json({code:'CHECKOUT_CREATION_REVIEW_REQUIRED',orderId:order.id},409);
    return provisionPayPalOrder({order_id:order.id,...order},String(order.paypal_create_request_hash),true);
  }
  const review=order.payment_review_required||['open','lost','resolved'].includes(order.dispute_status)||['cancelled'].includes(order.status)||order.payment_status==='refunded';
  let providerStatus='UNKNOWN';
  if(order.paypal_order_id&&!review){try{const provider=await paypalCall(await paypalToken(),`/v2/checkout/orders/${encodeURIComponent(order.paypal_order_id)}`);providerStatus=String(provider.status||'UNKNOWN');}catch{/* Unknown stays retryable; no create/capture/cancel. */}}
  const started=Date.parse(order.paypal_creation_started_at||'');
  const retryAllowed=!!order.paypal_create_request_hash&&Number.isFinite(started)&&started<=Date.now()&&Date.now()-started<6*60*60*1000&&!review&&order.payment_status!=='paid';
  return json({found:true,orderId:order.id,paypalOrderId:order.paypal_order_id||undefined,paymentStatus:order.payment_status,reviewRequired:!!review,providerStatus,retryAllowed});
}

async function captureOrder(req: Request): Promise<Response> {
  const token = bearer(req);
  if (!token) return json({ code: 'NOT_AUTHENTICATED' }, 401);

  const body = (await req.json().catch(() => ({}))) as { paypalOrderId?: string; orderId?: string; verifyOnly?:boolean };
  const paypalOrderId = String(body.paypalOrderId || '').trim();
  const orderId = String(body.orderId || '').trim();
  if (!paypalOrderId || !orderId) return json({ code: 'INVALID_REQUEST' }, 400);

  // Read the expected amount through the buyer's own client: RLS guarantees they
  // can only settle an order that belongs to them.
  const supabase = userClient(token);
  const { data: order, error: readErr } = await supabase
    .from('orders')
    .select('id, status, charge_amount, charge_currency, payment_status, total, subtotal, vat')
    .eq('id', orderId)
    .maybeSingle();
  if (readErr || !order) return json({ code: 'ORDER_NOT_FOUND' }, 404);
  const frozenSummary = {
    orderId: order.id, subtotal: Number(order.subtotal), vat: Number(order.vat), total: Number(order.total),
    chargeCurrency: order.charge_currency, chargeAmount: Number(order.charge_amount),
  };
  if (order.status === 'cancelled' || order.payment_status === 'refunded') {
    return json({ code: 'PAYMENT_RECONCILIATION_REQUIRED' }, 409);
  }
  if (order.payment_status === 'paid') {
    return json({ ...frozenSummary, alreadyPaid: true });
  }

  const admin = adminClient();
  const { data: begun, error: beginError } = await admin.rpc('begin_paypal_capture', {
    p_order_id: orderId, p_paypal_order_id: paypalOrderId,
  });
  if (beginError) return json({ code: 'PAYMENT_RECONCILIATION_REQUIRED' }, 503);
  if (begun?.already_paid) return json({ ...frozenSummary, alreadyPaid: true });
  let capture: Json;
  try {
    const providerToken = await paypalToken();
    const path = `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`;
    if (body.verifyOnly === true) {
      capture = await paypalCall(providerToken,path);
    } else if (begun?.requery_first) {
      capture = await paypalCall(providerToken, path);
      if (capture.status === 'APPROVED' && begun?.retry_capture_allowed === true) {
        capture = await paypalCall(providerToken, `${path}/capture`, {
          method: 'POST', headers: { 'PayPal-Request-Id': `cap-${orderId}` }, body: '{}',
        });
      }
    } else {
      try {
        capture = await paypalCall(providerToken, `${path}/capture`, {
          method: 'POST', headers: { 'PayPal-Request-Id': `cap-${orderId}` }, body: '{}',
        });
      } catch {
        // Timeout/5xx/duplicate responses cannot prove no money moved. Read the
        // provider order and keep the durable reservation if still inconclusive.
        capture = await paypalCall(providerToken, path);
      }
    }
    // A successful capture POST may omit the purchase unit's custom_id.
    // Read the bound provider order before classifying this as a mismatch.
    if (verifyCapture(capture, { amount: Number(order.charge_amount), currency: order.charge_currency, orderId }).reason === 'ORDER_MISMATCH:MISSING_CUSTOM_ID') {
      capture = await paypalCall(providerToken, path);
    }
  } catch {
    return json({ code: 'PAYMENT_PENDING', orderId, retryable: true }, 202);
  }

  const result = verifyCapture(capture, {
    amount: Number(order.charge_amount),
    currency: order.charge_currency,
    orderId: order.id,
  });

  if (!result.ok) {
    if (result.reason === 'NO_CAPTURE_IN_RESPONSE' || String(result.reason).startsWith('CAPTURE_NOT_COMPLETED:')) {
      return json({ code: 'PAYMENT_PENDING', orderId, retryable: true }, 202);
    }
    // A mismatch cannot authorize refunding an unrelated capture. Persist a hold
    // and require provider reconciliation; do not release or re-sell its stock.
    const { error: reviewError } = await admin.rpc('review_paypal_payment', {
      p_order_id: orderId, p_reason: result.reason, p_reference: null,
    });
    return json({ code: reviewError ? 'PAYMENT_PENDING' : 'PAYMENT_VERIFICATION_FAILED', orderId, reason: result.reason, reviewRequired: true }, reviewError ? 503 : 409);
  }

  const { error: payErr } = await admin.rpc('mark_order_paid', {
    p_order_id: orderId,
    p_reference: result.captureId,
    p_amount: result.paidAmount,
    p_currency: result.paidCurrency,
  });
  if (payErr) {
    await admin.rpc('review_paypal_payment', { p_order_id: orderId, p_reason: payErr.message, p_reference: result.captureId });
    return json({ code: 'PAYMENT_RECONCILIATION_REQUIRED', orderId }, 503);
  }

  return json({
    ...frozenSummary,
    captureId: result.captureId,
    alreadyPaid: false,
  });
}

async function reconcileOrder(req: Request): Promise<Response> {
  const token = bearer(req);
  if (!token) return json({ code: 'NOT_AUTHENTICATED' }, 401);
  const caller = userClient(token);
  const { data: authorized, error: authError } = await caller.rpc('is_admin');
  if (authError || authorized !== true) return json({ code: 'ADMIN_REQUIRED' }, 403);
  const { data: identity, error: identityError } = await caller.auth.getUser();
  if (identityError || !identity.user) return json({ code: 'NOT_AUTHENTICATED' }, 401);
  const body = await req.json().catch(() => ({})) as { orderId?: string; reason?: string };
  const orderId = String(body.orderId ?? '').trim();
  const reason = String(body.reason ?? '').trim();
  if (!orderId || !reason || reason.length > 1000) return json({ code: 'RECONCILIATION_EVIDENCE_REQUIRED' }, 400);
  const { data: order, error } = await caller.from('orders')
    .select('id,paypal_order_id,status,payment_status,refunded_amount,dispute_status,charge_amount,charge_currency')
    .eq('id', orderId).maybeSingle();
  if (error || !order) return json({ code: 'ORDER_NOT_FOUND' }, 404);
  if (!order.paypal_order_id || order.status === 'cancelled' || order.payment_status === 'refunded'
      || Number(order.refunded_amount) > 0 || ['open', 'lost', 'resolved'].includes(order.dispute_status)) {
    return json({ code: 'MANUAL_FULFILMENT_REVIEW_REQUIRED' }, 409);
  }
  let providerOrder: Json;
  try {
    providerOrder = await paypalCall(await paypalToken(), `/v2/checkout/orders/${encodeURIComponent(order.paypal_order_id)}`);
  } catch {
    return json({ code: 'PAYMENT_PENDING', orderId, retryable: true }, 503);
  }
  const capture = verifyCapture(providerOrder, { amount: Number(order.charge_amount), currency: order.charge_currency, orderId });
  if (!capture.ok || providerOrder.id !== order.paypal_order_id) {
    return json({ code: 'PAYMENT_VERIFICATION_FAILED', orderId, reason: capture.reason }, 409);
  }
  const { error: reconcileError } = await adminClient().rpc('reconcile_paypal_capture', {
    p_order_id: orderId, p_reference: capture.captureId, p_amount: capture.paidAmount, p_currency: capture.paidCurrency,
    p_actor_id: identity.user.id, p_reason: reason,
    p_evidence: { paypal_order_id: order.paypal_order_id, capture_id: capture.captureId, custom_id: orderId,
      capture_status: 'COMPLETED', amount: capture.paidAmount, currency: capture.paidCurrency, checked_at: new Date().toISOString() },
  });
  if (reconcileError) return json({ code: 'PAYMENT_RECONCILIATION_REQUIRED', orderId }, 409);
  return json({ orderId, captureId: capture.captureId, reconciled: true });
}

// ── Entry point ────────────────────────────────────────────────────────────
// Node-style (req, res) and Web-style (Request) invocations are both supported,
// for the same reason api/ssr.ts does it: Vercel may use either.
type NodeReq = { url?: string; method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown };
type NodeRes = { statusCode: number; setHeader: (k: string, v: string) => void; end: (b?: string) => void };

async function route(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json({ code: 'METHOD_NOT_ALLOWED' }, 405);
  const action = new URL(request.url).searchParams.get('action') || '';
  try {
    if (action === 'create') return await createOrder(request);
    if (action === 'capture') return await captureOrder(request);
    if (action === 'reconcile') return await reconcileOrder(request);
    if (action === 'recover') return await recoveryOrder(request);
    if (action === 'resume_create') return await recoveryOrder(request,true);
    return json({ code: 'UNKNOWN_ACTION' }, 404);
  } catch (error) {
    const message = (error as Error)?.message || String(error);
    const status = message.includes('NOT_CONFIGURED') ? 503 : 500;
    return json({ code: 'SERVER_ERROR', detail: message }, status);
  }
}

export default async function handler(a: Request | NodeReq, b?: NodeRes): Promise<Response | void> {
  if (b && typeof b.end === 'function') {
    const req = a as NodeReq;
    const res = b;
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers || {})) {
      if (typeof value === 'string') headers.set(key, value);
      else if (Array.isArray(value) && value[0]) headers.set(key, value[0]);
    }
    // Node handlers may have already parsed the body; re-serialise it so the
    // Web-style code path can read it uniformly.
    const rawBody = req.body === undefined || req.body === null
      ? undefined
      : typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const request = new Request(`https://internal.invalid${req.url || '/api/paypal'}`, {
      method: (req.method || 'POST').toUpperCase(),
      headers,
      body: ['GET', 'HEAD'].includes((req.method || 'POST').toUpperCase()) ? undefined : rawBody ?? '{}',
    });
    const response = await route(request);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(await response.text());
    return;
  }
  return route(a as Request);
}
