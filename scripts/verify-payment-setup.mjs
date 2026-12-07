#!/usr/bin/env node
// Remote inspection is restricted to an explicitly allowlisted staging project
// and the PayPal Sandbox API. Production targets and implicit .env values fail closed.
import { createTargetBoundFetch, paymentVerificationTarget } from './lib/test-target-safety.mjs';

let target;
try {
  target = paymentVerificationTarget(process.env);
} catch (error) {
  console.error(`Payment verification blocked before network access: ${error.message}`);
  process.exit(2);
}

const env = process.env;
const SUPABASE_URL = target.supabaseOrigin;
const ANON_KEY = env.WELMES_TEST_SUPABASE_ANON_KEY;
const SERVICE_KEY = env.WELMES_TEST_SERVICE_ROLE_KEY;
const PAYPAL_ID = env.WELMES_TEST_PAYPAL_CLIENT_ID;
const PAYPAL_SECRET = env.WELMES_TEST_PAYPAL_CLIENT_SECRET;
const safeFetch = createTargetBoundFetch([target.supabaseOrigin, target.paypalOrigin]);

if (process.argv.includes('--preflight-only')) {
  console.log(`Payment verification preflight passed for the allowlisted ${target.environment} test target.`);
  process.exit(0);
}

const results = [];
const record = (ok, label, detail) => {
  results.push({ ok, label, detail });
  const mark = ok === true ? '✔' : ok === null ? '·' : '✖';
  console.log(`${mark} ${label}${detail ? `\n    ${redact(detail)}` : ''}`);
};

function redact(value) {
  let text = String(value);
  for (const secret of [ANON_KEY, SERVICE_KEY, PAYPAL_ID, PAYPAL_SECRET, env.WELMES_TEST_ADMIN_PASSWORD]) {
    if (secret) text = text.split(secret).join('[REDACTED]');
  }
  return text.replace(/Bearer\s+[^\s"']+/gi, 'Bearer [REDACTED]');
}

const headers = (key) => ({ apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' });

async function rpc(name, body, key = ANON_KEY) {
  const res = await safeFetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST', headers: headers(key), body: JSON.stringify(body),
  });
  let parsed = {};
  const text = await res.text();
  try { parsed = text ? JSON.parse(text) : {}; } catch { parsed = { raw: text }; }
  return { status: res.status, message: parsed.message ?? parsed.raw ?? '', code: parsed.code ?? '' };
}

async function columnExists(column) {
  const res = await safeFetch(`${SUPABASE_URL}/rest/v1/orders?select=${column}&limit=1`, { headers: headers(ANON_KEY) });
  return res.status === 200;
}

const PLACE_ORDER_ARGS = {
  p_items: [], p_shipping: {}, p_payment_method: 'bank_transfer',
  p_po_number: null, p_notes: null, p_charge_currency: null,
  p_fx_rate: null, p_idempotency_key: null,
};

// ── Step 1: additive migration ─────────────────────────────────────────────
async function checkStep1() {
  console.log('\n── Step 1 — 20260926_secure_checkout.sql ──');

  const probe = await rpc('place_order', PLACE_ORDER_ARGS);
  // PostgREST resolves the argument list before it checks privileges, so both of
  // these prove the function exists with this exact 8-argument signature (the one
  // src/lib/db.ts sends):
  //   P0001 NOT_AUTHENTICATED  → reachable by anon, i.e. step 4 not applied yet
  //   42501 permission denied  → step 4 applied, EXECUTE revoked from anon
  // A wrong or missing signature answers PGRST202 instead.
  const reachable = probe.message === 'NOT_AUTHENTICATED';
  const locked = probe.code === '42501';
  record(
    reachable || locked,
    'place_order exists with the expected signature',
    reachable || locked
      ? (locked ? 'EXECUTE revoked from anon (step 4 applied)' : 'reachable by anon (step 4 not applied yet)')
      : `got ${probe.status} ${probe.code} ${probe.message} — migration not applied, or the signature changed`,
  );

  for (const column of ['payment_method', 'payment_status', 'payment_reference', 'charge_currency', 'charge_amount', 'fx_rate', 'paid_at', 'idempotency_key']) {
    const ok = await columnExists(column);
    record(ok, `orders.${column} exists`, ok ? null : 'column missing — re-run step 1');
  }

  for (const fn of [
    ['mark_order_paid', { p_order_id: 'x', p_reference: 'x', p_amount: 1, p_currency: 'USD' }],
    ['fail_order_payment', { p_order_id: 'x', p_reason: 'x', p_reference: null }],
    ['cancel_unpaid_order', { p_order_id: 'x', p_reason: 'x' }],
  ]) {
    const res = await rpc(fn[0], fn[1]);
    const denied = res.code === '42501';
    record(denied, `${fn[0]} is NOT callable with the public anon key`, denied ? null : `got ${res.status} ${res.code} ${res.message} — buyers may be able to mark orders paid`);
  }
}

// ── Step 4: lockdown ───────────────────────────────────────────────────────
async function checkStep4() {
  console.log('\n── Step 4 — 20260927_secure_checkout_lockdown.sql ──');

  for (const fn of ['decrement_product_stock', 'restore_product_stock']) {
    const res = await rpc(fn, { p_items: [] });
    const denied = res.code === '42501';
    record(
      denied,
      `${fn} is NOT callable with the public anon key`,
      denied ? null : `got ${res.status} ${res.code || 'success'} — anyone holding the anon key can change stock without logging in. Apply the lockdown migration.`,
    );
  }

  const place = await rpc('place_order', PLACE_ORDER_ARGS);
  const denied = place.code === '42501';
  record(
    denied,
    'place_order is NOT callable with the public anon key',
    denied ? null : 'still reachable by anon. The function rejects anonymous callers itself (NOT_AUTHENTICATED), so this is defence-in-depth rather than a hole — but the lockdown migration has not been applied.',
  );
}

// ── Authenticated reachability ──────────────────────────────────────────────
// The lockdown revokes EXECUTE from anon/PUBLIC. If the re-grant to
// `authenticated` did not land, checkout is dead for every real buyer and no
// anon-only probe would notice. Calling with an empty cart raises EMPTY_CART
// before the function writes anything, so this proves the grant without creating
// an order.
async function checkAuthenticatedAccess() {
  console.log('\n── Authenticated access to place_order ──');
  const email = env.WELMES_TEST_ADMIN_EMAIL;
  const password = env.WELMES_TEST_ADMIN_PASSWORD;
  if (!email || !password) {
    return record(null, 'sandbox test account not configured — skipped', 'set WELMES_TEST_ADMIN_EMAIL/WELMES_TEST_ADMIN_PASSWORD for the allowlisted staging project');
  }

  const signIn = await safeFetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: headers(ANON_KEY), body: JSON.stringify({ email, password }),
  });
  const session = await signIn.json().catch(() => ({}));
  if (!signIn.ok || !session.access_token) {
    return record(false, 'could not sign in to test authenticated access', `${signIn.status} ${session.error_description || session.msg || ''}`);
  }

  const res = await safeFetch(`${SUPABASE_URL}/rest/v1/rpc/place_order`, {
    method: 'POST',
    headers: { ...headers(ANON_KEY), authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(PLACE_ORDER_ARGS),
  });
  const body = await res.json().catch(() => ({}));
  // Any of the function's own validation errors means EXECUTE was granted.
  const reached = ['EMPTY_CART', 'MEMBER_NOT_APPROVED', 'INVALID_SHIPPING'].includes(body.message);
  record(
    reached,
    'signed-in users can execute place_order',
    reached
      ? `reached the function (${body.message})`
      : `got ${res.status} ${body.code || ''} ${body.message || ''} — checkout is broken for real buyers; re-run the grant in the lockdown migration`,
  );

  // Leave no session behind.
  await safeFetch(`${SUPABASE_URL}/auth/v1/logout`, {
    method: 'POST', headers: { ...headers(ANON_KEY), authorization: `Bearer ${session.access_token}` },
  }).catch(() => {});
}

// ── PayPal credentials ─────────────────────────────────────────────────────
async function checkPayPal() {
  console.log('\n── PayPal credentials ──');
  const base = target.paypalOrigin;
  const auth = Buffer.from(`${PAYPAL_ID}:${PAYPAL_SECRET}`).toString('base64');
  try {
    const res = await safeFetch(`${base}/v1/oauth2/token`, {
      method: 'POST',
      headers: { authorization: `Basic ${auth}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
    });
    if (!res.ok) return record(false, 'PayPal Sandbox credentials rejected', `HTTP ${res.status}`);
    record(true, 'PayPal Sandbox credentials accepted');
  } catch {
    record(false, 'PayPal Sandbox credential request failed', 'request was restricted to the Sandbox API host');
  }
}

// ── Webhooks ───────────────────────────────────────────────────────────────
// Registration lives in the PayPal dashboard and belongs to an APP, so a webhook
// registered against a different app than the credentials we deploy never
// verifies — and nothing in the running system would say so. This reads it back
// from the API using the same credentials the endpoint will use.
async function checkWebhook() {
  console.log('\n── PayPal webhook ──');
  if (!PAYPAL_SECRET) {
    return record(null, 'PAYPAL_CLIENT_SECRET not available locally — skipped');
  }
  const configuredId = env.PAYPAL_WEBHOOK_ID;
  record(Boolean(configuredId), 'PAYPAL_WEBHOOK_ID is set',
    configuredId ? null : 'without it signature verification answers 503');

  const auth = Buffer.from(`${PAYPAL_ID}:${PAYPAL_SECRET}`).toString('base64');
  const base = target.paypalOrigin;
  let token;
  try {
    const res = await safeFetch(`${base}/v1/oauth2/token`, {
      method: 'POST',
      headers: { authorization: `Basic ${auth}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
    });
    if (!res.ok) throw new Error(`auth ${res.status}`);
    token = (await res.json()).access_token;
  } catch (error) {
    return record(false, 'could not authenticate to list webhooks', error.message);
  }

  const res = await safeFetch(`${base}/v1/notifications/webhooks`, { headers: { authorization: `Bearer ${token}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return record(false, 'could not list webhooks', String(res.status));
  const hooks = body.webhooks ?? [];

  const mine = hooks.find((w) => String(w.id) === String(configuredId))
    ?? hooks.find((w) => String(w.url).includes('/api/paypal-webhook'));
  if (!mine) {
    return record(false, 'no webhook registered on this app',
      `${hooks.length} webhook(s) on the app, none matching`);
  }
  const idMatches = String(mine.id) === String(configuredId);
  record(idMatches, 'PAYPAL_WEBHOOK_ID matches the registered webhook',
    idMatches ? mine.url : `registered id is ${mine.id}`);

  const subscribed = (mine.event_types ?? []).map((e) => e.name);
  const needed = [
    'PAYMENT.CAPTURE.REFUNDED', 'PAYMENT.CAPTURE.REVERSED', 'PAYMENT.CAPTURE.DENIED',
    'CUSTOMER.DISPUTE.CREATED', 'CUSTOMER.DISPUTE.UPDATED', 'CUSTOMER.DISPUTE.RESOLVED',
  ];
  const missing = needed.filter((e) => !subscribed.includes(e) && !subscribed.includes('*'));
  record(missing.length === 0, 'all handled events are subscribed',
    missing.length === 0 ? `${subscribed.length} event(s)` : `missing: ${missing.join(', ')}`);
}

// ── Service role ───────────────────────────────────────────────────────────
async function checkServiceRole() {
  console.log('\n── Supabase service role ──');
  if (!SERVICE_KEY) {
    return record(null, 'test-project service role key not configured — skipped', 'set WELMES_TEST_SERVICE_ROLE_KEY only for the allowlisted isolated project');
  }
  // Probing with an id that cannot exist proves the grant without writing.
  const res = await rpc('mark_order_paid', {
    p_order_id: '__verify_probe_does_not_exist__', p_reference: 'probe', p_amount: 1, p_currency: 'USD',
  }, SERVICE_KEY);
  const granted = res.message === 'ORDER_NOT_FOUND';
  record(granted, 'service role can call mark_order_paid', granted ? null : `got ${res.status} ${res.code} ${res.message}`);
}

// ── Run ────────────────────────────────────────────────────────────────────
console.log(`Project target: allowlisted ${target.environment} environment`);
await checkStep1();
await checkStep4();
await checkAuthenticatedAccess();
await checkPayPal();
await checkWebhook();
await checkServiceRole();

const failed = results.filter((r) => r.ok === false);
const skipped = results.filter((r) => r.ok === null);
console.log(`\n${results.length - failed.length - skipped.length} passed, ${failed.length} failed, ${skipped.length} skipped`);
if (failed.length > 0) {
  console.log('\nFailed:');
  for (const f of failed) console.log(`  ✖ ${f.label}`);
}
process.exit(failed.length > 0 ? 1 : 0);
