import type { CartItem, ShippingAddress } from '../store/useStore';
import type { OrderQuote } from './db';

/** A quote can only price the exact product, option and quantity it was made for. */
export function cartQuoteMatches(quote: OrderQuote | undefined | null, cart: CartItem[]): quote is OrderQuote {
  if (!quote || quote.lines.length !== cart.length || !Number.isFinite(quote.subtotal) || quote.subtotal < 0) return false;
  const lines = new Map(quote.lines.map(line => [JSON.stringify([line.productId, line.setOptionId ?? null]), line]));
  if (lines.size !== cart.length) return false;
  return cart.every(item => {
    const line = lines.get(JSON.stringify([item.product.id, item.setOption?.id ?? null]));
    return !!line && line.quantity === item.quantity && Number.isFinite(line.unitPrice) && line.unitPrice > 0;
  });
}

type QuoteResult = { quote?: OrderQuote; error?: string };
type QuoteLoader = (items: CartItem[], shipping: Partial<ShippingAddress>) => Promise<QuoteResult>;
const pendingQuotes = new Map<string, Promise<QuoteResult>>();

/** Share only in-flight reads; reopening the cart always checks current prices. */
export function requestCartQuote(memberId: string, cart: CartItem[], shipping: Partial<ShippingAddress>, load: QuoteLoader): Promise<QuoteResult> {
  const key = JSON.stringify([
    memberId,
    cart.map(item => [item.product.id, item.setOption?.id ?? null, item.quantity]),
    // quote_order currently resolves tax from the destination alone.
    (shipping.countryCode || shipping.country || '').trim().toUpperCase(),
  ]);
  const pending = pendingQuotes.get(key);
  if (pending) return pending;
  const promise = Promise.resolve().then(() => load(cart, shipping));
  pendingQuotes.set(key, promise);
  const clear = () => { if (pendingQuotes.get(key) === promise) pendingQuotes.delete(key); };
  void promise.then(clear, clear);
  return promise;
}
