import { Buffer } from 'node:buffer';

// WELMES — reading PayPal webhook events, kept free of I/O so it is testable.
//
// api/paypal-webhook.ts does transport and signature verification; deciding what
// an event means happens here.
//
// The shapes differ per event family, which is the main reason this is separate:
// a capture event carries our order id in `resource.custom_id`, while a dispute
// event only references capture ids inside `disputed_transactions`. Getting that
// wrong means a refund silently matches nothing.

// Application limit; PayPal's maximum event size has not been verified.
export const MAX_WEBHOOK_BODY_BYTES = 1024 * 1024;

function checkBodySize(bytes) {
  if (bytes > MAX_WEBHOOK_BODY_BYTES) throw new Error('WEBHOOK_BODY_TOO_LARGE');
}

function checkDeclaredBodySize(headers) {
  const value = typeof headers?.get === 'function'
    ? headers.get('content-length')
    : Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === 'content-length')?.[1];
  const length = Number(Array.isArray(value) ? value[0] : value);
  if (Number.isFinite(length)) checkBodySize(length);
}

/** Read Node's unparsed webhook stream, keeping split UTF-8 bytes intact. */
export async function readNodeWebhookBody(request) {
  checkDeclaredBodySize(request.headers);
  if (typeof request.body === 'string') {
    checkBodySize(Buffer.byteLength(request.body));
    return request.body;
  }
  if (request.body instanceof Uint8Array) {
    checkBodySize(request.body.byteLength);
    return Buffer.from(request.body).toString('utf8');
  }
  if (request.body == null && typeof request[Symbol.asyncIterator] === 'function') {
    const chunks = [];
    let size = 0;
    // Do not destroy IncomingMessage's socket before the adapter can send 413.
    const stream = typeof request.iterator === 'function'
      ? request.iterator({ destroyOnReturn: false }) : request;
    for await (const chunk of stream) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.byteLength;
      if (size > MAX_WEBHOOK_BODY_BYTES) {
        request.pause?.();
        checkBodySize(size);
      }
      chunks.push(bytes);
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  // Compatibility with runtimes that parsed JSON before invoking the handler.
  const body = request.body == null ? '' : JSON.stringify(request.body);
  checkBodySize(Buffer.byteLength(body));
  return body;
}

/** Bound Web Request bodies while reading, before verification or JSON parsing. */
export async function readWebWebhookBody(request) {
  checkDeclaredBodySize(request.headers);
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_WEBHOOK_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        checkBodySize(size);
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString('utf8');
  } finally {
    reader.releaseLock();
  }
}

/** Events we act on. Anything else is acknowledged and ignored. */
export const HANDLED_EVENTS = [
  'PAYMENT.CAPTURE.COMPLETED',
  'PAYMENT.CAPTURE.REFUNDED',
  'PAYMENT.CAPTURE.REVERSED',
  'PAYMENT.CAPTURE.DENIED',
  'CUSTOMER.DISPUTE.CREATED',
  'CUSTOMER.DISPUTE.UPDATED',
  'CUSTOMER.DISPUTE.RESOLVED',
];

/**
 * What the endpoint should do about an event.
 *
 * `action`:
 *   'refund'  → refund_order (releases stock when not yet shipped)
 *   'dispute' → flag_order_dispute (never releases stock; outcome unknown)
 *   'ignore'  → acknowledge only
 */
export function interpretEvent(event) {
  const type = String(event?.event_type || '').toUpperCase();
  const resource = event?.resource ?? {};

  if (!type) return { action: 'ignore', reason: 'MISSING_EVENT_TYPE' };
  if (!HANDLED_EVENTS.includes(type)) return { action: 'ignore', reason: `UNHANDLED:${type}` };

  // ── Disputes ──
  if (type.startsWith('CUSTOMER.DISPUTE.')) {
    // A dispute references the captures it covers rather than carrying custom_id,
    // so the capture id is the only link back to the order.
    const txn = resource.disputed_transactions?.[0] ?? {};
    const reference = txn.seller_transaction_id
      || txn.buyer_transaction_id
      || resource.disputed_transactions?.[0]?.seller_transaction_id
      || null;

    return {
      action: 'dispute',
      reference,
      // custom_id occasionally rides along on the disputed transaction; use it when
      // present because matching on our own id is exact.
      orderId: txn.custom ?? txn.custom_id ?? null,
      disputeStatus: disputeStatusFor(type, resource),
      reason: resource.reason || resource.dispute_life_cycle_stage || type,
      disputeId: resource.dispute_id ?? null,
      providerUpdatedAt: resource.update_time ?? event.create_time ?? null,
    };
  }

  // ── Capture refunded / reversed / denied ──
  const isRefund = type === 'PAYMENT.CAPTURE.REFUNDED';
  // On a REFUNDED event `resource` is the refund, and the capture it refunds is in
  // links[rel=up]; on REVERSED/DENIED `resource` is the capture itself.
  const reference = isRefund
    ? captureIdFromLinks(resource)
    : (resource.id ?? null);

  return {
    action: type === 'PAYMENT.CAPTURE.COMPLETED' ? 'capture' : isRefund ? 'refund' : 'review',
    reference,
    // Refund custom_id belongs to the refund and can be independent of the order.
    orderId: isRefund ? null : resource.custom_id ?? resource.invoice_id ?? null,
    // Keep decimal text intact until PostgreSQL numeric validates and sums it.
    amount: typeof resource.amount?.value === 'string' && /^\d+(?:\.\d+)?$/.test(resource.amount.value)
      ? resource.amount.value : null,
    currency: String(resource.amount?.currency_code || '').toUpperCase() || null,
    refundId: isRefund ? resource.id ?? null : null,
    refundStatus: isRefund ? String(resource.status || '').toUpperCase() || null : null,
    paypalOrderId: resource.supplementary_data?.related_ids?.order_id ?? null,
    providerUpdatedAt: resource.update_time ?? event.create_time ?? null,
    reason: type === 'PAYMENT.CAPTURE.DENIED'
      ? 'capture denied by PayPal'
      : type === 'PAYMENT.CAPTURE.REVERSED'
        ? 'capture reversed by PayPal'
        : `refunded via PayPal${resource.note_to_payer ? `: ${resource.note_to_payer}` : ''}`,
  };
}

/** Which capture a refund belongs to; PayPal puts it in links[rel="up"]. */
function captureIdFromLinks(resource) {
  const up = (resource.links ?? []).find((l) => String(l.rel).toLowerCase() === 'up');
  if (!up?.href) return null;
  // .../v2/payments/captures/{id}
  const match = String(up.href).match(/\/captures\/([^/?#]+)/);
  return match?.[1] ?? null;
}

/**
 * Map a dispute event onto our four states.
 *
 * RESOLVED does not mean "in our favour" — the outcome sits in
 * `dispute_outcome.outcome_code`, and treating every resolution as a win would
 * quietly clear disputes we actually lost.
 */
function disputeStatusFor(type, resource) {
  if (type === 'CUSTOMER.DISPUTE.CREATED') return 'open';

  const outcome = String(resource.dispute_outcome?.outcome_code || '').toUpperCase();
  if (type === 'CUSTOMER.DISPUTE.RESOLVED') {
    if (outcome.includes('SELLER')) return 'won';   // RESOLVED_SELLER_FAVOUR
    if (outcome.includes('BUYER')) return 'lost';   // RESOLVED_BUYER_FAVOUR
    return 'resolved';
  }

  // UPDATED: still live unless PayPal says the lifecycle finished.
  const stage = String(resource.status || '').toUpperCase();
  if (stage === 'RESOLVED') return outcome.includes('BUYER') ? 'lost' : 'resolved';
  return 'open';
}

/** An event with no id cannot be de-duplicated, and PayPal retries every delivery. */
export function eventId(event) {
  const id = event?.id;
  return typeof id === 'string' && id.length > 0 ? id : null;
}
