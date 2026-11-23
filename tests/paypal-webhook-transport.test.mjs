import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { Readable } from 'node:stream';
import ts from 'typescript';
import * as webhook from '../server/webhook.mjs';

async function fixture({ verification = 'SUCCESS', refundFailures = 0, outcomeFailures = 0, missingRpc = false } = {}) {
  const source = await fs.readFile(new URL('../api/paypal-webhook.ts', import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  const exported = {}, calls = [], writes = [], events = new Map();
  const secrets = { PAYPAL_WEBHOOK_ID: 'webhook-test', PAYPAL_CLIENT_ID: 'client-test', PAYPAL_CLIENT_SECRET: 'secret-test', SUPABASE_SERVICE_ROLE_KEY: 'service-test', SUPABASE_URL: 'https://supabase.invalid' };
  vm.runInNewContext(js, {
    exports: exported, Buffer, Headers, Request, Response, URL,
    process: { env: secrets },
    require: name => name === '@supabase/supabase-js'
      ? { createClient: () => ({ rpc: async (name, args) => {
          writes.push({ name, args });
          assert.equal(name, 'apply_paypal_webhook_event', 'transport must never fall back to separate unsafe RPCs');
          if (missingRpc || refundFailures-- > 0 || outcomeFailures-- > 0) return { data: null, error: { message: 'transaction failed' } };
          const event = args.p_event, decision = args.p_decision;
          if (events.has(event.id)) return { data: { duplicate: true, outcome: events.get(event.id) }, error: null };
          const outcome = decision.action === 'ignore' ? decision.reason : decision.action === 'dispute' ? `dispute_${decision.disputeStatus}` : 'refunded';
          events.set(event.id, outcome);
          return { data: { outcome, orderId: 'ORDER-1' }, error: null };
        } }) }
      : webhook,
    fetch: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(url.endsWith('/token') ? { access_token: 'token-test' } : { verification_status: verification }));
    },
  });
  return { handler: exported.default, calls, writes };
}

function signedHeaders() {
  return { 'paypal-transmission-id': 'transmission-test', 'paypal-transmission-time': '2026-10-19T00:00:00Z', 'paypal-cert-url': 'https://api.paypal.com/cert/test', 'paypal-auth-algo': 'SHA256withRSA', 'paypal-transmission-sig': 'signature-test' };
}

async function sendNode(handler, chunks, { method = 'POST', headers = signedHeaders() } = {}) {
  const req = Object.assign(Readable.from(chunks), { method, url: '/api/paypal-webhook', headers });
  let body = '';
  const res = { statusCode: 0, setHeader() {}, end(value) { body = value ?? ''; } };
  await handler(req, res);
  return { status: res.statusCode, body: JSON.parse(body) };
}

test('raw Node and Web webhook streams preserve whitespace and split UTF-8 through verification', async () => {
  const f = await fixture();
  const raw = '{\n  "id": "WH-RAW", "event_type": "IGNORED.TEST", "summary": "환불"\n}';
  const bytes = Buffer.from(raw);
  const split = bytes.indexOf(Buffer.from('환')) + 1;
  const res = await sendNode(f.handler, [bytes.subarray(0, split), bytes.subarray(split)]);
  assert.equal(res.status, 200);
  assert.equal(res.body.outcome, 'UNHANDLED:IGNORED.TEST');
  const signature = f.calls.find(call => call.url.endsWith('/verify-webhook-signature'));
  assert.ok(signature, 'raw stream must reach verification');
  assert.ok(signature.init.body.endsWith(`"webhook_event":${raw}}`), 'the signed event bytes must remain unchanged');
  assert.deepEqual(f.writes.map(call => call.name), ['apply_paypal_webhook_event']);
  const web = await fixture();
  const stream = new ReadableStream({ start(controller) { controller.enqueue(bytes.subarray(0, split)); controller.enqueue(bytes.subarray(split)); controller.close(); } });
  const response = await web.handler(new Request('https://example.test/api/paypal-webhook', { method: 'POST', headers: signedHeaders(), body: stream, duplex: 'half' }));
  assert.equal(response.status, 200);
  const webSignature = web.calls.find(call => call.url.endsWith('/verify-webhook-signature'));
  assert.ok(webSignature.init.body.endsWith(`"webhook_event":${raw}}`));
});

test('forged webhook signatures never claim an event or mutate an order', async () => {
  const f = await fixture({ verification: 'FAILURE' });
  const res = await sendNode(f.handler, [Buffer.from('{"id":"WH-FORGED","event_type":"PAYMENT.CAPTURE.REFUNDED"}')]);
  assert.equal(res.status, 401);
  assert.equal(f.writes.length, 0);
});

test('unsupported webhook methods return 405 without consuming a Node stream', async () => {
  const f = await fixture();
  for (const method of ['GET', 'HEAD', 'PUT', 'DELETE']) {
    let reads = 0;
    async function* chunks() { reads++; yield Buffer.from('ignored'); }
    const res = await sendNode(f.handler, chunks(), { method });
    assert.equal(res.status, 405);
    assert.equal(reads, 0);
  }
  assert.equal(f.calls.length, 0);
  assert.equal(f.writes.length, 0);
});

test('a failed atomic refund transaction returns 503 and remains retryable', async () => {
  const f = await fixture({ refundFailures: 1 });
  const raw = Buffer.from(JSON.stringify({ id: 'WH-RETRY', event_type: 'PAYMENT.CAPTURE.REFUNDED', resource: { id: 'REFUND-1', custom_id: 'ORDER-1', amount: { value: '100', currency_code: 'JPY' } } }));
  assert.equal((await sendNode(f.handler, [raw])).status, 503);
  const retry = await sendNode(f.handler, [raw]);
  assert.equal(retry.status, 200);
  assert.equal(retry.body.outcome, 'refunded');
  assert.equal(f.writes.filter(call => call.name === 'apply_paypal_webhook_event').length, 2);
  const duplicate = await sendNode(f.handler, [raw]);
  assert.equal(duplicate.body.duplicate, true);
  assert.equal(f.writes.filter(call => call.name === 'apply_paypal_webhook_event').length, 3, 'duplicates are decided under the DB row lock');
});

test('a failed atomic outcome commit returns 503 so PayPal retries', async () => {
  const f = await fixture({ outcomeFailures: 1 });
  const raw = Buffer.from('{"id":"WH-OUTCOME","event_type":"IGNORED.TEST"}');
  assert.equal((await sendNode(f.handler, [raw])).status, 503);
  const retry = await sendNode(f.handler, [raw]);
  assert.equal(retry.status, 200);
  assert.equal(retry.body.outcome, 'UNHANDLED:IGNORED.TEST');
  assert.equal((await sendNode(f.handler, [raw])).body.duplicate, true);
});

test('atomic dispute transport forwards provider identity/time and missing migration fails closed', async () => {
  const event = { id: 'WH-DISPUTE', event_type: 'CUSTOMER.DISPUTE.CREATED', create_time: '2026-10-19T00:00:00Z', resource: { dispute_id: 'DISPUTE-1', update_time: '2026-10-19T01:00:00Z', disputed_transactions: [{ seller_transaction_id: 'CAPTURE-1' }] } };
  const f = await fixture();
  assert.equal((await sendNode(f.handler, [Buffer.from(JSON.stringify(event))])).status, 200);
  assert.equal(f.writes[0].args.p_decision.disputeId, 'DISPUTE-1');
  assert.equal(f.writes[0].args.p_decision.providerUpdatedAt, '2026-10-19T01:00:00Z');
  const oldDb = await fixture({ missingRpc: true });
  const response = await sendNode(oldDb.handler, [Buffer.from(JSON.stringify(event))]);
  assert.equal(response.status, 503);
  assert.equal(response.body.code, 'WEBHOOK_RETRY_REQUIRED');
  assert.equal(oldDb.writes.length, 1);
});

test('oversized declared Node body returns 413 before reading or verifying any bytes', async () => {
  const f = await fixture();
  let reads = 0;
  async function* chunks() { reads++; yield Buffer.from('secret payload'); }
  const res = await sendNode(f.handler, chunks(), {
    headers: { ...signedHeaders(), 'content-length': String(webhook.MAX_WEBHOOK_BODY_BYTES + 1) },
  });
  assert.equal(res.status, 413);
  assert.equal(res.body.code, 'PAYLOAD_TOO_LARGE');
  assert.equal(reads, 0);
  assert.equal(f.calls.length, 0);
  assert.equal(f.writes.length, 0);
});

test('undeclared Node body stops reading as soon as streamed bytes cross the limit', async () => {
  const f = await fixture();
  let reads = 0;
  async function* chunks() {
    for (let i = 0; i < 20; i++) { reads++; yield Buffer.alloc(webhook.MAX_WEBHOOK_BODY_BYTES / 2, 65); }
  }
  const res = await sendNode(f.handler, chunks());
  assert.equal(res.status, 413);
  assert.equal(res.body.code, 'PAYLOAD_TOO_LARGE');
  assert.ok(reads < 20, 'reject before consuming the entire request');
  assert.equal(f.calls.length, 0);
  assert.equal(f.writes.length, 0);
});

function streamingWebRequest({ declaredLength } = {}) {
  let reads = 0, cancelled = false;
  const stream = new ReadableStream({
    pull(controller) { reads++; controller.enqueue(new Uint8Array(webhook.MAX_WEBHOOK_BODY_BYTES / 2)); },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });
  const headers = signedHeaders();
  if (declaredLength !== undefined) headers['content-length'] = String(declaredLength);
  const request = new Request('https://example.test/api/paypal-webhook', { method: 'POST', headers, body: stream, duplex: 'half' });
  return { request, reads: () => reads, cancelled: () => cancelled };
}

test('Web webhook enforces declared and actual streamed size before signature verification', async () => {
  for (const declaredLength of [webhook.MAX_WEBHOOK_BODY_BYTES + 1, undefined]) {
    const f = await fixture();
    const stream = streamingWebRequest({ declaredLength });
    const res = await f.handler(stream.request);
    assert.equal(res.status, 413);
    assert.equal((await res.json()).code, 'PAYLOAD_TOO_LARGE');
    assert.equal(stream.reads(), declaredLength ? 0 : 3);
    if (!declaredLength) assert.equal(stream.cancelled(), true);
    assert.equal(f.calls.length, 0);
    assert.equal(f.writes.length, 0);
  }
});

test('exact limit is accepted and already parsed Node bodies are bounded by UTF-8 bytes', async () => {
  const f = await fixture();
  const prefix = '{"id":"WH-LIMIT","event_type":"IGNORED.TEST","padding":"';
  const suffix = '"}';
  const raw = prefix + 'a'.repeat(webhook.MAX_WEBHOOK_BODY_BYTES - Buffer.byteLength(prefix + suffix)) + suffix;
  assert.equal((await sendNode(f.handler, [Buffer.from(raw)])).status, 200);
  await assert.rejects(webhook.readNodeWebhookBody({ body: '환'.repeat(Math.floor(webhook.MAX_WEBHOOK_BODY_BYTES / 3) + 1) }), /WEBHOOK_BODY_TOO_LARGE/);
  await assert.rejects(webhook.readNodeWebhookBody({ body: Buffer.alloc(webhook.MAX_WEBHOOK_BODY_BYTES + 1) }), /WEBHOOK_BODY_TOO_LARGE/);
});
