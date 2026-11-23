// WELMES — browser side of the PayPal flow.
//
// The browser no longer creates or captures PayPal orders itself. It asks
// /api/paypal to do both, because only the server can (a) hold the client
// secret, (b) price the cart from the database, and (c) compare the captured
// money against the order. Everything here is transport: ids in, ids out, no
// amounts sent.
import { supabase } from './supabase';
import type { CartItem, ShippingAddress } from '../store/useStore';
import { toOrderLines } from './db';

export interface PayPalCreateResult {
  paypalOrderId: string;
  orderId: string;
  subtotal: number;
  vat: number;
  total: number;
  chargeCurrency: string;
  chargeAmount: number;
  /** True when the server had to fall back to hardcoded FX rates. */
  fxStale?: boolean;
}

export interface PayPalCaptureResult {
  orderId: string;
  captureId?: string;
  subtotal: number;
  vat: number;
  total: number;
  chargeCurrency: string;
  chargeAmount: number;
  alreadyPaid: boolean;
}

/** Carries the server's machine-readable `code` so the UI can pick an i18n key. */
export class PaymentError extends Error {
  code: string;
  status: number;
  orderId?: string;
  constructor(code: string, status: number, detail?: string, orderId?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'PaymentError';
    this.code = code;
    this.status = status;
    this.orderId = orderId;
  }
}

async function call<T>(action: 'create' | 'capture' | 'reconcile' | 'recover' | 'resume_create', body: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new PaymentError('NOT_AUTHENTICATED', 401);

  const res = await fetch(`/api/paypal?action=${action}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let payload: Record<string, unknown> = {};
  try { payload = text ? JSON.parse(text) : {}; } catch { /* non-JSON error page */ }

  // HTTP 202 acknowledges reconciliation, never a completed payment.
  if (!res.ok || res.status === 202 || payload.code === 'PAYMENT_PENDING') {
    throw new PaymentError(
      String(payload.code || 'PAYMENT_ENDPOINT_UNAVAILABLE'),
      res.status,
      String(payload.detail ?? payload.reason ?? text.slice(0, 200)),
      typeof payload.orderId === 'string' ? payload.orderId : undefined,
    );
  }
  return payload as T;
}

/**
 * Reserves stock, writes the order with server-computed totals, and returns the
 * PayPal order id to hand to the SDK. The order exists before the PayPal window
 * opens, so a sell-out mid-payment can no longer take money for nothing.
 */
export function createPayPalOrder(input: {
  items: CartItem[];
  shipping: ShippingAddress;
  poNumber?: string;
  notes?: string;
  displayCurrency: string;
  idempotencyKey: string;
}): Promise<PayPalCreateResult> {
  return call<PayPalCreateResult>('create', {
    items: toOrderLines(input.items),
    shipping: input.shipping,
    poNumber: input.poNumber ?? null,
    notes: input.notes ?? null,
    displayCurrency: input.displayCurrency,
    idempotencyKey: input.idempotencyKey,
  });
}

/** Captures or reconciles the bound payment. Uncertain outcomes keep the reservation. */
export async function capturePayPalOrder(paypalOrderId: string, orderId: string, verifyOnly=false): Promise<PayPalCaptureResult> {
  const result = await call<PayPalCaptureResult>('capture', { paypalOrderId, orderId, ...(verifyOnly?{verifyOnly:true}:{}) });
  if (result.orderId !== orderId || typeof result.alreadyPaid !== 'boolean'
    || ![result.subtotal,result.vat,result.total,result.chargeAmount].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0)
    || !/^[A-Z]{3}$/.test(result.chargeCurrency || '')) {
    throw new PaymentError('PAYMENT_RECONCILIATION_REQUIRED', 503, 'Incomplete payment confirmation', orderId);
  }
  return result;
}

export interface PayPalRecovery {found:boolean;orderId?:string;paypalOrderId?:string;paymentStatus?:string;providerStatus?:string;reviewRequired?:boolean;retryAllowed?:boolean}
export function recoverPayPalOrder(input:{idempotencyKey?:string;orderId?:string}):Promise<PayPalRecovery> {return call('recover',input);}
export function resumePayPalOrderCreation(input:{idempotencyKey?:string;orderId?:string}):Promise<PayPalCreateResult> {return call('resume_create',input);}

/** Operator supplies a review reason; the server obtains amounts and ids from PayPal. */
export function reconcilePayPalOrder(orderId: string, reason: string): Promise<{orderId:string;reconciled:boolean}> {
  return call('reconcile', {orderId,reason});
}

/** Maps a server error code onto a translation key in `checkout.*`. */
export function paymentErrorKey(error: unknown): string {
  const code = error instanceof PaymentError ? error.code : '';
  switch (code) {
    case 'INSUFFICIENT_STOCK':
      return 'checkout.insufficientStock';
    case 'MEMBER_NOT_APPROVED':
      return 'checkout.memberNotApproved';
    case 'NOT_AUTHENTICATED':
      return 'checkout.loginRequired';
    case 'INVALID_SHIPPING':
      return 'checkout.orderFailed';
    case 'PAYMENT_VERIFICATION_FAILED':
      return 'checkout.paymentVerificationFailed';
    case 'CAPTURE_FAILED':
      return 'checkout.paypalFailed';
    case 'FX_UNAVAILABLE':
    case 'PAYPAL_UNAVAILABLE':
    case 'SERVER_ERROR':
    case 'PAYMENT_ENDPOINT_UNAVAILABLE':
      return 'checkout.paymentUnavailable';
    default:
      return 'checkout.orderFailed';
  }
}
