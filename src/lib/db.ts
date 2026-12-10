import {trackTraffic} from './trafficClient';
/**
 * Data access layer — all Supabase queries go here.
 * Components/store import from this file, never directly from supabase.ts.
 */
import { supabase } from './supabase';
import i18n from '../i18n';
import { validateCertificate, type BusinessApplication } from './memberRegistration';
import { fetchAllRows } from './fetchAllRows';
import {
  ADMIN_PAGE_SIZE, STORE_PAGE_SIZE, facetsLocally, queryAdminLocally, queryCatalogLocally,
} from './catalogQuery';
import type { AdminProductQuery, CatalogFacets, CatalogPage, CatalogQuery } from './catalogQuery';
import { initialProducts } from '../data/products';
import { fetchPublicCatalog, shouldUseSharedPublicCatalog } from './publicCatalogClient';
export { supabase };
import type { Product, Member, Order, CartItem, ShippingAddress, AppNotification } from '../store/useStore';

// ── Auth ─────────────────────────────────────────────────────────

export async function signIn(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signOut(scope: 'local' | 'global' = 'local') {
  return supabase.auth.signOut({ scope });
}

export async function signUp(
  email: string,
  password: string,
  meta: {
    companyName: string;
    businessNumber: string;
    representative: string;
    phone: string;
    address: string;
  }
) {
  let affiliateReceipt: string | null = null;
  // Resolve the signed HttpOnly cookie on our server before Auth creates the
  // account. The opaque receipt survives email confirmation on another device.
  try {
    const response = await fetch('/api/affiliate-signup', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      credentials: 'same-origin', body: JSON.stringify({ action: 'prepare' }),
    });
    if (!response.ok) throw new Error('Referral verification is temporarily unavailable. Please try again.');
    affiliateReceipt = (await response.json()).receipt || null;
  } catch (error) {
    return { data: { user: null, session: null }, error: error as Error };
  }
  return supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${window.location.origin}/register`, data: {
      company_name: meta.companyName,
      ...(affiliateReceipt ? { affiliate_signup_receipt: affiliateReceipt } : {}),
      language: ['en', 'ko', 'ja', 'zh', 'es', 'fr', 'de', 'vi', 'th', 'id', 'fil', 'ru'].includes(i18n.language.split('-')[0]) ? i18n.language.startsWith('zh-TW') ? 'zh-TW' : i18n.language.split('-')[0] : 'en',
    } },
  });
}

export async function resendSignupEmail(email: string) {
  return supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${window.location.origin}/register` } });
}

export async function saveBusinessApplication(fields: BusinessApplication & { certificatePath?: string }, submit = false,
  consents?: { terms: boolean; privacy: boolean; marketing: boolean; version: string }) {
  const { data, error } = await supabase.rpc('save_member_application', { p_fields: fields, p_submit: submit, p_consents: consents ?? null }).single();
  if(submit && !error && data)void trackTraffic('application_submitted',{page:'/register'});
  return { member: data ? rowToMember(data as Record<string, unknown>) : null, error };
}

export async function requestMemberChanges(id: string, reason: string) {
  return supabase.rpc('request_member_changes', { p_member_id: id, p_reason: reason });
}

export async function fetchMemberMailFailures() {
  return supabase.from('member_mail_outbox').select('id,event,audience,attempts,last_error,created_at,member_id,members(company_name)').eq('status', 'failed').order('created_at', { ascending: false }).limit(50);
}

export async function certificateSignedUrl(path: string) {
  return supabase.storage.from('business-certificates').createSignedUrl(path, 300);
}

export async function getSession() {
  return supabase.auth.getSession();
}

/**
 * Email a password-recovery link. Supabase strips the recovery token from the
 * URL on load and fires a PASSWORD_RECOVERY event, which App.tsx routes to the
 * reset page — so we point the link at the site root.
 */
export async function sendPasswordReset(email: string) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
}

/** Set a new password for the currently recovered/signed-in user. */
export async function updatePassword(newPassword: string) {
  return supabase.auth.updateUser({ password: newPassword });
}

// ── Members ──────────────────────────────────────────────────────

export async function fetchMemberByAuthId(authId: string): Promise<Member | null> {
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .eq('auth_id', authId)
    .single();
  if (error || !data) {
    console.error('[fetchMemberByAuthId] error:', error, 'authId:', authId);
    return null;
  }
  return rowToMember(data);
}

export async function fetchAllMembers(): Promise<Member[]> {
  const { data, error } = await supabase.from('members').select('*').order('created_at');
  if (error || !data) return [];
  return data.map(rowToMember);
}

export async function upsertMember(authId: string, fields: Partial<Member>) {
  const row: Record<string, unknown> = { auth_id: authId };
  if (fields.email           !== undefined) row.email            = fields.email;
  if (fields.companyName     !== undefined) row.company_name     = fields.companyName;
  if (fields.businessNumber  !== undefined) row.business_number  = fields.businessNumber;
  if (fields.representative  !== undefined) row.representative   = fields.representative;
  if (fields.phone           !== undefined) row.phone            = fields.phone;
  if (fields.address         !== undefined) row.address          = fields.address;
  if (fields.status          !== undefined) row.status           = fields.status;
  if (fields.certificatePath !== undefined) row.certificate_url  = fields.certificatePath;
  return supabase.from('members').upsert(row, { onConflict: 'auth_id' });
}

/**
 * Upload a business-registration certificate to the private
 * `business-certificates` bucket. Returns the storage path (not a public URL);
 * admins generate a signed URL to view it. Best-effort — returns null on failure.
 */
export async function uploadCertificate(authId: string, file: File): Promise<string | null> {
  if (validateCertificate(file)) return null;
  const ext = ({ 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' } as Record<string, string>)[file.type];
  const path = `${authId}/certificate-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from('business-certificates')
    .upload(path, file, { upsert: true, contentType: file.type || undefined });
  if (error) { console.error('[uploadCertificate]', error.message); return null; }
  return path;
}

export async function updateMemberById(id: string, fields: Partial<Member>) {
  // Compare against undefined, not falsiness — otherwise clearing a field to ""
  // silently keeps the old value.
  const row: Record<string, unknown> = {};
  if (fields.companyName    !== undefined) row.company_name    = fields.companyName;
  if (fields.businessNumber !== undefined) row.business_number = fields.businessNumber;
  if (fields.representative !== undefined) row.representative  = fields.representative;
  if (fields.phone          !== undefined) row.phone           = fields.phone;
  if (fields.address        !== undefined) row.address         = fields.address;
  if (fields.status         !== undefined) row.status          = fields.status;
  return supabase.from('members').update(row).eq('id', id).select('*').single();
}

// ── Products ─────────────────────────────────────────────────────
/** Ids per request when a filter carries an id list in the URL. */
export const BULK_CHUNK = 300;
//
// Screens ask for ONE page (or specific ids) at a time; the database does the
// searching, filtering, sorting and counting (migration 20261005). Until that
// migration is applied, the same queries run over the full list fetched once
// (fetchAllProducts, the previous behaviour) so a frontend deploy never breaks
// the site. See src/lib/catalogQuery.ts for the shared contract.

type RpcError = { code?: string; message?: string } | null;

/** True when PostgREST reports the function is not deployed (yet). */
function isMissingRpc(error: RpcError): boolean {
  return !!error && (error.code === 'PGRST202' || /could not find the function/i.test(error.message ?? ''));
}

let legacyCatalog: { key: string; promise: Promise<{ products: Product[]; canSeePrices: boolean }> } | null = null;

/** Full catalogue for the pre-migration fallback, fetched once per signed-in identity. */
async function legacyCatalogFor(): Promise<{ products: Product[]; canSeePrices: boolean }> {
  const { data: { session } } = await supabase.auth.getSession();
  const key = session?.user?.id ?? 'anon';
  if (!legacyCatalog || legacyCatalog.key !== key) {
    const promise = (async () => {
      const member = session?.user ? await fetchMemberByAuthId(session.user.id) : null;
      const products = await fetchAllProducts();
      return {
        // Demo prices, stock and reviews are never a production fallback.
        products: products.length || import.meta.env?.DEV !== true ? products : initialProducts,
        canSeePrices: !!member && (member.isAdmin || member.status === 'approved'),
      };
    })();
    legacyCatalog = { key, promise };
    promise.catch(() => { if (legacyCatalog?.promise === promise) legacyCatalog = null; });
  }
  return legacyCatalog.promise;
}

/** Drop the fallback copy (after admin edits, sign-in/out). */
export function invalidateCatalogCache() {
  legacyCatalog = null;
}

const toPage = (data: { total?: number; items?: Record<string, unknown>[] } | null): CatalogPage => ({
  total: Number(data?.total ?? 0),
  items: (data?.items ?? []).map(rowToProduct),
});

async function sharedPublicCatalogAvailable(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const { data, error } = await supabase.auth.getSession();
  return !error && shouldUseSharedPublicCatalog(window.location.hostname, Boolean(data.session));
}

/** One storefront page. Prices are included only for approved members/admins. */
export async function fetchCatalogPage(query: CatalogQuery): Promise<CatalogPage> {
  if (await sharedPublicCatalogAvailable()) return fetchPublicCatalog('page', query);
  const { data, error } = await supabase.rpc('catalog_list', {
    p_search: query.search?.trim() || null,
    p_category: query.category || null,
    p_brands: query.brands?.length ? query.brands : null,
    p_price_min: query.priceMin ?? null,
    p_price_max: query.priceMax ?? null,
    p_sort: query.sort ?? 'popular',
    p_limit: query.limit ?? STORE_PAGE_SIZE,
    p_offset: query.offset ?? 0,
  });
  if (!error) return toPage(data);
  if (!isMissingRpc(error)) throw new Error(error.message);
  const { products, canSeePrices } = await legacyCatalogFor();
  return queryCatalogLocally(products, query, { canSeePrices });
}

/** Brand counts and price bounds for the filter sidebar and brand menus. */
export async function fetchCatalogFacets(): Promise<CatalogFacets> {
  if (await sharedPublicCatalogAvailable()) return fetchPublicCatalog('facets');
  const { data, error } = await supabase.rpc('catalog_facets');
  if (!error) {
    return {
      total: Number(data?.total ?? 0),
      brands: ((data?.brands ?? []) as [string, number][]).map(([b, n]) => [b, Number(n)]),
      priceMin: Number(data?.price_min ?? 0),
      priceMax: Number(data?.price_max ?? 0),
    };
  }
  if (!isMissingRpc(error)) throw new Error(error.message);
  const { products, canSeePrices } = await legacyCatalogFor();
  return facetsLocally(products, { canSeePrices });
}

/** Specific products with detail fields (detail page, wishlist). Keeps `ids` order; unknown ids are dropped. */
export async function fetchProductsByIds(ids: number[]): Promise<Product[]> {
  const unique = [...new Set(ids.filter((id) => Number.isSafeInteger(id) && id > 0))];
  if (!unique.length) return [];
  if (await sharedPublicCatalogAvailable()) {
    const products: Product[] = [];
    for (let offset = 0; offset < unique.length; offset += 100) products.push(...await fetchPublicCatalog('ids', unique.slice(offset, offset + 100)));
    return products;
  }
  const chunks: number[][] = [];
  for (let i = 0; i < unique.length; i += 200) chunks.push(unique.slice(i, i + 200));
  const results = await Promise.all(chunks.map((chunk) => supabase.rpc('catalog_by_ids', { p_ids: chunk })));
  const failed = results.find((r) => r.error);
  if (!failed) return results.flatMap((r) => ((r.data ?? []) as Record<string, unknown>[]).map(rowToProduct));
  if (!isMissingRpc(failed.error)) throw new Error(failed.error!.message);
  const { products } = await legacyCatalogFor();
  const byId = new Map(products.map((p) => [p.id, p]));
  return unique.map((id) => byId.get(id)).filter((p): p is Product => !!p);
}

/** Dashboard stat cards: head-only counts, no rows transferred. */
export async function fetchAdminProductCounts(): Promise<{ total: number; active: number }> {
  const [all, active] = await Promise.all([
    supabase.from('products_admin').select('id', { count: 'exact', head: true }),
    supabase.from('products_admin').select('id', { count: 'exact', head: true }).eq('status', 'active'),
  ]);
  if (all.error) throw new Error(all.error.message);
  if (active.error) throw new Error(active.error.message);
  return { total: all.count ?? 0, active: active.count ?? 0 };
}

const adminRpcParams = (query: AdminProductQuery, idsOnly: boolean) => ({
  p_search: query.search?.trim() || null,
  p_name_status: query.nameStatus || null,
  p_ids: query.ids ?? null,
  p_brand: query.brand || null,
  p_own_stock_only: !!query.ownStockOnly,
  p_limit: query.limit ?? ADMIN_PAGE_SIZE,
  p_offset: query.offset ?? 0,
  p_ids_only: idsOnly,
});

/** Product ids mapped to an external supplier (pre-migration "WELMES stock only" fallback). */
async function externalSupplyIds(): Promise<Set<number>> {
  const [{ data: supply }, { data: suppliers }] = await Promise.all([
    fetchAllRows<{ product_id: number; supplier_id: string }>((from, to) => supabase.from('product_supply')
      .select('product_id, supplier_id', { count: from === 0 ? 'exact' : undefined })
      .order('product_id').range(from, to)),
    supabase.from('suppliers').select('id, is_internal'),
  ]);
  const internal = new Set((suppliers ?? []).filter((s) => s.is_internal).map((s) => s.id));
  return new Set((supply ?? []).filter((s) => !internal.has(s.supplier_id)).map((s) => Number(s.product_id)));
}

async function adminLocally(query: AdminProductQuery) {
  const { products } = await legacyCatalogFor();
  return queryAdminLocally(products, query, { externalSupplyIds: query.ownStockOnly ? await externalSupplyIds() : undefined });
}

/** Admin list without long descriptions; full detail is fetched before editing. */
export async function fetchAdminProductPage(query: AdminProductQuery): Promise<CatalogPage> {
  const { data, error } = await supabase.rpc('admin_product_summary_page', adminRpcParams(query, false));
  if (!error) return toPage(data);
  if (!isMissingRpc(error)) throw new Error(error.message);
  const legacy = await supabase.rpc('admin_product_page', adminRpcParams(query, false));
  if (!legacy.error) return toPage(legacy.data);
  if (!isMissingRpc(legacy.error)) throw new Error(legacy.error.message);
  const { total, items } = await adminLocally(query);
  return { total, items };
}

/** Never seed an editor from a summary row: omitted fields must not be saved empty. */
export async function fetchAdminProductDetail(id: number): Promise<Product> {
  const { data, error } = await supabase.from('products_admin').select('*').eq('id', id).single();
  if (error || !data) throw new Error(error?.message || 'Product not found');
  return rowToProduct(data);
}

/** Every id matching an admin query — for "select all filtered" bulk actions. */
export async function fetchAdminProductIds(query: AdminProductQuery): Promise<number[]> {
  const { data, error } = await supabase.rpc('admin_product_page', adminRpcParams(query, true));
  if (!error) return ((data?.ids ?? []) as unknown[]).map(Number);
  if (!isMissingRpc(error)) throw new Error(error.message);
  return (await adminLocally(query)).ids;
}

/**
 * The whole catalogue (every row, every column). Only the pre-migration
 * fallback uses this now — it is what made first load cost 7–14 MB.
 */
export async function fetchAllProducts(): Promise<Product[]> {
  const { data: { session } } = await supabase.auth.getSession();
  const member = session?.user ? await fetchMemberByAuthId(session.user.id) : null;
  const source = member?.isAdmin ? 'products_admin' : 'products_public';
  // Page past PostgREST's 1000-row cap; `id` breaks created_at ties so pages
  // never overlap or skip rows (bulk imports share near-identical timestamps).
  const { data, error } = await fetchAllRows<Record<string, unknown>>(
    (from, to) => supabase
      .from(source)
      .select('*', { count: from === 0 ? 'exact' : undefined })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to),
    { keyOf: (row) => row.id },
  );
  if (error || !data) return [];

  let rows = data;
  if (member && !member.isAdmin && member.status === 'approved' && rows.length) {
    const { data: prices, error: priceError } = await fetchAllRows<Record<string, unknown>>(
      (from, to) => supabase
        .from('product_prices_approved')
        .select('id,original_price,wholesale_price,discount,set_options', { count: from === 0 ? 'exact' : undefined })
        .order('id', { ascending: true })
        .range(from, to),
      { keyOf: (row) => row.id },
    );
    if (!priceError && prices) {
      const byId = new Map(prices.map((row) => [Number(row.id), row]));
      rows = rows.map((row) => ({ ...row, ...(byId.get(Number(row.id)) ?? {}) }));
    }
  }
  return rows.map(rowToProduct);
}

export async function insertProduct(p: Omit<Product, 'id'>): Promise<Product | null> {
  const { data, error } = await supabase
    .from('products_admin')
    .insert([productToRow(p)])
    .select()
    .single();
  if (error || !data) { console.error(error); return null; }
  return rowToProduct(data);
}

export async function updateProductById(id: number, p: Partial<Product>) {
  return supabase.from('products_admin').update(productToRow(p as Product)).eq('id', id);
}

/**
 * Bulk status change from the admin products list (checkbox multi-select).
 * The ids travel in the URL (`id=in.(…)`), so "select all 5,968" is sent in
 * chunks — a single request would exceed gateway URL limits.
 */
export async function bulkUpdateProductStatusByIds(ids: number[], status: Product['status']) {
  for (let i = 0; i < ids.length; i += BULK_CHUNK) {
    const { error } = await supabase.from('products_admin').update({ status }).in('id', ids.slice(i, i + BULK_CHUNK));
    if (error) return { error };
  }
  return { error: null };
}

export async function deleteProductById(id: number) {
  return supabase.from('products_admin').delete().eq('id', id);
}

// ── Stock ────────────────────────────────────────────────────────

/** Total pieces per line — `products.stock` counts pieces, not sets. */
export interface StockLine { product_id: number; units: number }

// NOTE: `decrement_product_stock` / `restore_product_stock` are no longer
// callable from the browser (execute revoked in 20260926_secure_checkout.sql).
// `place_order` takes stock inside the same transaction that writes the order,
// so the old take-then-compensate dance — which lost stock whenever the
// compensating call failed or the tab closed — is gone.

// ── Orders ───────────────────────────────────────────────────────

/** One cart line as the server wants it: ids and quantity only, never prices. */
export interface OrderLineInput {
  product_id: number;
  quantity: number;
  set_option_id: string | null;
}

/** Totals as computed by the database, which is now the only pricing authority. */
export interface PlacedOrder {
  orderId: string;
  subtotal: number;
  vat: number;
  total: number;
  chargeCurrency: string;
  chargeAmount: number;
  fxRate: number;
  /** Wire transfers only: when the reservation is released if unpaid. */
  sourcingPaymentState?: 'held' | 'released';
  paymentDueAt: string | null;
  reused: boolean;
}

export function toOrderLines(items: CartItem[]): OrderLineInput[] {
  return items.map((item) => ({
    product_id: item.product.id,
    quantity: item.quantity,
    set_option_id: item.setOption?.id ?? null,
  }));
}

/**
 * Create an order through the `place_order` RPC.
 *
 * Money is deliberately absent from the payload: the function re-reads each
 * product's wholesale price (or set-option price), recomputes VAT and the total,
 * looks the FX rate up in `fx_rates` itself, and reserves stock — all in one
 * transaction. Previously the browser sent `subtotal`/`vat`/`total` straight into
 * an INSERT that RLS only checked for ownership, so any signed-in buyer could
 * order at a price of their choosing; and even after that was fixed the browser
 * still supplied `fx_rate`, which let it set the amount a wire transfer would be
 * reconciled against.
 */
export async function placeOrder(input: {
  items: CartItem[];
  shipping: ShippingAddress;
  paymentMethod: 'bank_transfer' | 'paypal' | 'supply_request';
  poNumber?: string;
  notes?: string;
  /** Currency to denominate the order in. The rate comes from the server. */
  chargeCurrency?: string;
  idempotencyKey?: string;
}): Promise<{ order?: PlacedOrder; error?: string }> {
  const session = await supabase.auth.getSession();
  const accessToken = session.data.session?.access_token;
  if (!accessToken) return { error: 'NOT_AUTHENTICATED' };
  let response: Response;
  try {
    response = await fetch('/api/affiliate-order', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        items: toOrderLines(input.items),
        shipping: input.shipping,
        paymentMethod: input.paymentMethod,
        poNumber: input.poNumber?.trim() || null,
        notes: input.notes?.trim() || null,
        chargeCurrency: input.chargeCurrency ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
      }),
    });
  } catch {
    return { error: 'ORDER_SERVICE_UNAVAILABLE' };
  }
  const responseBody = await response.json().catch(() => ({})) as { order?: Record<string, unknown>; code?: string };
  if (!response.ok || !responseBody.order) return { error: responseBody.code || 'ORDER_SERVICE_UNAVAILABLE' };

  const row = responseBody.order;
  return {
    order: {
      orderId:        String(row.order_id),
      subtotal:       Number(row.subtotal),
      vat:            Number(row.vat),
      total:          Number(row.total),
      chargeCurrency: String(row.charge_currency ?? 'JPY'),
      chargeAmount:   Number(row.charge_amount ?? row.total),
      fxRate:         Number(row.fx_rate ?? 1),
      sourcingPaymentState: row.sourcing_payment_state === 'held' || row.sourcing_payment_state === 'released' ? row.sourcing_payment_state : undefined,
      paymentDueAt:   (row.payment_due_at as string | null) ?? null,
      reused:         Boolean(row.reused),
    },
  };
}

/** One priced line as the catalogue currently stands, not as the cart remembers it. */
export interface QuoteLine {
  productId: number;
  setOptionId: string | null;
  quantity: number;
  unitPrice: number;
  units: number;
  lineTotal: number;
}

/** Server-computed figures for the review step. No arithmetic on this side. */
export interface OrderQuote {
  /**
   * Prices as of now. The cart keeps a full product snapshot in localStorage, so a
   * catalogue price change leaves it stale — a buyer could see ¥509 per line and be
   * charged ¥579. Rendering these instead of the cart's own numbers keeps the two
   * from disagreeing.
   */
  confirmBeforePayment?: boolean;
  conditionalSupply?: boolean;
  lines: QuoteLine[];
  subtotal: number;
  shippingFee: number;
  tax: number;
  taxRate: number;
  taxMode: 'domestic_vat' | 'export_exempt' | 'none';
  taxNoteKey: string | null;
  total: number;
  totalUnits: number;
  shipTo: string | null;
  incoterms: string;
}

/**
 * Price a cart without creating anything.
 *
 * The checkout used to compute subtotal/VAT/total itself from a local
 * `VAT_RATE = 0.1`, while `place_order` used its own copy of the same constant.
 * Now that the rate depends on the destination the two would have drifted, so the
 * review step asks the database for the numbers it is about to be charged.
 */
export async function quoteOrder(
  items: CartItem[],
  shipping: Partial<ShippingAddress> & { countryCode?: string },
): Promise<{ quote?: OrderQuote; error?: string }> {
  const { data, error } = await supabase.rpc('quote_order', {
    p_items: toOrderLines(items),
    p_shipping: shipping,
  });
  if (error) return { error: error.message };

  const row = data as Record<string, unknown>;
  return {
    quote: {
      confirmBeforePayment: row.confirm_before_payment === true,
      conditionalSupply: typeof row.conditional_supply==='boolean'?row.conditional_supply:undefined,
      lines: ((row.lines as Record<string, unknown>[]) ?? []).map((l) => ({
        productId:   Number(l.product_id),
        setOptionId: (l.set_option_id as string | null) ?? null,
        quantity:    Number(l.quantity),
        unitPrice:   Number(l.unit_price),
        units:       Number(l.units),
        lineTotal:   Number(l.line_total),
      })),
      subtotal:    Number(row.subtotal ?? 0),
      shippingFee: Number(row.shipping_fee ?? 0),
      tax:         Number(row.tax ?? 0),
      taxRate:     Number(row.tax_rate ?? 0),
      taxMode:     (row.tax_mode as OrderQuote['taxMode']) ?? 'none',
      taxNoteKey:  (row.tax_note_key as string | null) ?? null,
      total:       Number(row.total ?? 0),
      totalUnits:  Number(row.total_units ?? 0),
      shipTo:      (row.ship_to as string | null) ?? null,
      incoterms:   String(row.incoterms ?? 'DAP'),
    },
  };
}

export async function fetchOrderById(id: string,strict=false): Promise<Order | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('id', id)
    .maybeSingle();
  if(error && strict)throw error;
  if (error || !data) return null;
  return rowToOrder(data as Record<string, unknown>);
}

/** Outcome of recording an incoming wire; a shortfall is reported, not hidden. */
export interface WirePaymentResult {
  orderId: string;
  /** False when the shortfall exceeded tolerance — the order stays unpaid. */
  accepted: boolean;
  expected: number;
  received: number;
  shortfall: number;
  tolerance: number;
  alreadyPaid?: boolean;
}

/**
 * Record a received bank transfer (admin only; `is_admin()` gates the RPC).
 *
 * A wire rarely arrives at the invoiced amount: intermediary banks deduct their
 * fee in transit, so even a buyer who remits the exact total lands short. The RPC
 * accepts a shortfall within tolerance, marks the order paid and still records
 * what actually arrived; beyond tolerance it records the underpayment and leaves
 * the order unpaid for a human to decide.
 */
export async function recordWirePayment(input: {
  orderId: string;
  reference: string;
  amount: number;
  currency: string;
  receivedAt?: string;
}): Promise<{ result?: WirePaymentResult; error?: string }> {
  const { data, error } = await supabase.rpc('record_wire_payment', {
    p_order_id: input.orderId,
    p_reference: input.reference.trim(),
    p_amount: input.amount,
    p_currency: input.currency.toUpperCase(),
    p_received_at: input.receivedAt ?? new Date().toISOString(),
  });
  if (error) { console.error('[recordWirePayment]', error.message); return { error: error.message }; }

  const row = data as Record<string, unknown>;
  return {
    result: {
      orderId:     String(row.order_id),
      accepted:    Boolean(row.accepted),
      expected:    Number(row.expected ?? 0),
      received:    Number(row.received ?? 0),
      shortfall:   Number(row.shortfall ?? 0),
      tolerance:   Number(row.tolerance ?? 0),
      alreadyPaid: Boolean(row.already_paid),
    },
  };
}

/** Wire orders still awaiting payment, soonest deadline first. */
export async function fetchUnpaidWireOrders(strict=false): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('payment_method', 'bank_transfer')
    .eq('payment_status', 'unpaid')
    .neq('status', 'cancelled')
    .order('payment_due_at', { ascending: true, nullsFirst: false });
  if(error && strict)throw error;
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToOrder);
}
export async function fetchOrders(): Promise<Order[]> {
  const { data: orderRows, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .order('created_at', { ascending: false });
  if (error || !orderRows) return [];
  return orderRows.map(rowToOrder);
}

export interface OrderCursor { created: string; id: string }
export async function memberOrderPage(search:string,status:string,from:string,to:string,cursor:OrderCursor|null) {
  const {data,error}=await supabase.rpc('member_order_page',{
    p_search:search.trim(),p_status:status,p_from:from || null,p_to:to || null,
    p_before:cursor?.created || null,p_id:cursor?.id || null,
  });
  if (error) throw error;
  if (!Array.isArray(data?.items) || !Number.isSafeInteger(data.counts?.all)) throw new Error('ORDER_PAGE_INVALID');
  const last=data.items.at(-1);
  return {items:data.items.map(rowToOrder) as Order[], counts:data.counts as {all:number;active:number;unpaid:number},
    next:data.more && last ? {created:last.cursor_time??last.created_at,id:last.id} as OrderCursor : null};
}

export async function fetchOrdersByMemberId(memberId: string, strict = false): Promise<Order[]> {
  const { data: orderRows, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('member_id', memberId)
    .order('created_at', { ascending: false });
  if (error && strict) throw error;
  if (error || !orderRows) return [];
  return orderRows.map(rowToOrder);
}

// `insertOrder` is gone: INSERT on orders/order_items is revoked for
// `authenticated`, so `placeOrder` (the `place_order` RPC) is the only way in.

export async function updateOrderStatusById(id: string, status: Order['status'], expectedStatus: string) {
  return supabase.rpc('admin_update_order',{p_id:id,p_status:status,p_expected_status:expectedStatus});
}
export async function updateOrderShippingById(id:string,carrier:string,trackingNumber:string,expectedStatus:string) {
  return supabase.rpc('admin_update_order',{p_id:id,p_status:'shipped',p_expected_status:expectedStatus,p_carrier:carrier,p_tracking:trackingNumber});
}
export async function fetchAdminMember(id:string):Promise<Member|null> {
 const {data,error}=await supabase.from('members').select('*').eq('id',id).single();
 return error||!data?null:rowToMember(data);
}

// ── Cart sync ────────────────────────────────────────────────────

export async function fetchServerCart(memberId: string): Promise<CartItem[]> {
  const { data, error } = await supabase
    .from('cart_items')
    .select('*')
    .eq('member_id', memberId)
    .order('updated_at', { ascending: true });
  if (error) throw error;
  if (!data) throw new Error('CART_UNAVAILABLE');
  return refreshCartSupply(data.map(cartRow));
}

async function refreshCartSupply(cart: CartItem[]): Promise<CartItem[]> {
  if (!cart.length) return cart;
  const { data, error } = await supabase.rpc('member_cart_supply');
  if (error && !isMissingRpc(error)) throw error;
  if (!data) return cart;
  return cart.map(item => {
    const choices = data[item.product.id];
    if (!choices || typeof choices !== 'object') return item;
    return { ...item, product: { ...item.product, stock: null, legacyOrderLimit: undefined, supplyStatus: undefined, supplyChoices: choices } };
  });
}

function cartRow(row: {product_snapshot: Record<string,unknown>;quantity: number;set_option: CartItem['setOption']}): CartItem {
  return {
    product: row.product_snapshot.catalog_schema===1 ? rowToProduct(row.product_snapshot) : row.product_snapshot as unknown as Product,
    quantity:Number(row.quantity),
    setOption:row.set_option ?? undefined,
  };
}

export async function addServerCartBatch(memberId: string, items: CartItem[]) {
  const payload = items.map(item => ({product_id:item.product.id, set_option_id:item.setOption?.id || '', quantity:item.quantity}));
  const signature = JSON.stringify(payload);
  const storageKey = 'welmes-pending-cart-' + memberId;
  let key = crypto.randomUUID() as string;
  try {
    const pending = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (pending?.signature === signature && typeof pending.key === 'string') key = pending.key;
    sessionStorage.setItem(storageKey, JSON.stringify({signature,key}));
  } catch { /* Private browsing may disable storage. The in-flight retry still reuses its key. */ }
  for (let attempt = 0; attempt < 2; attempt++) {
    const {data,error,status} = await supabase.rpc('add_cart_batch',{p_key:key,p_items:payload});
    if (!error) {
      if (!Array.isArray(data)) throw new Error('INVALID_CART_RESPONSE');
      const cart = await refreshCartSupply(data.map(cartRow));
      try { sessionStorage.removeItem(storageKey); } catch { /* Storage unavailable. */ }
      return cart;
    }
    if (status > 0 && status < 500) {
      try { sessionStorage.removeItem(storageKey); } catch { /* Storage unavailable. */ }
      throw error;
    }
    if (attempt === 1) throw error;
  }
  throw new Error('CART_UNAVAILABLE');
}

export async function upsertCartItem(
  memberId: string,
  item: CartItem,
) {
  const result = await supabase.from('cart_items').upsert({
    member_id:        memberId,
    product_id:       item.product.id,
    set_option_id:    item.setOption?.id ?? '',
    product_snapshot: item.product,
    set_option:       item.setOption ?? null,
    quantity:         item.quantity,
    updated_at:       new Date().toISOString(),
  }, { onConflict: 'member_id,product_id,set_option_id' });
  if (result.error) throw result.error;
  return result;
}

/** Absolute edits use the buyer's observed value so another tab's additions survive. */
export async function reduceCartQuantity(memberId:string, productId:number, optionId:string|undefined, expected:number, next:number) {
  if (!Number.isInteger(next) || next<0 || next>=expected) throw new Error('INVALID_CART_QUANTITY');
  const base=supabase.from('cart_items');
  const change=next===0 ? base.delete() : base.update({quantity:next,updated_at:new Date().toISOString()});
  const {data,error}=await change.eq('member_id',memberId).eq('product_id',productId).eq('set_option_id',optionId || '')
    .eq('quantity',expected).select('quantity').maybeSingle();
  if(error || !data) throw error || new Error('CART_CHANGED');
}

export async function clearServerCart(memberId: string) {
  const result = await supabase.from('cart_items').delete().eq('member_id', memberId);
  if (result.error) throw result.error;
  return result;
}

// ── Notifications (server-backed so they reach the target member) ─

export function rowToNotification(r: Record<string, unknown>): AppNotification {
  return {
    id:             r.id as string,
    memberId:       r.member_id as string,
    type:           r.type as AppNotification['type'],
    read:           !!r.read,
    createdAt:      r.created_at as string,
    orderId:        (r.order_id as string) || undefined,
    orderStatus:    (r.order_status as string) || undefined,
    carrier:        (r.carrier as string) || undefined,
    trackingNumber: (r.tracking_number as string) || undefined,
    payload:        (r.payload as Record<string, unknown>) || undefined,
  };
}

export async function fetchNotificationsByMemberId(memberId: string): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('member_id', memberId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error || !data) {
    if (error) console.error('[fetchNotifications]', error.message);
    return [];
  }
  return data.map(rowToNotification);
}

export async function insertNotification(
  n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>,
): Promise<AppNotification | null> {
  const { data, error } = await supabase
    .from('notifications')
    .insert([{
      member_id:       n.memberId,
      type:            n.type,
      order_id:        n.orderId ?? null,
      order_status:    n.orderStatus ?? null,
      carrier:         n.carrier ?? null,
      tracking_number: n.trackingNumber ?? null,
      payload:         n.payload ?? null,
    }])
    .select()
    .single();
  if (error || !data) {
    if (error) console.error('[insertNotification]', error.message);
    return null;
  }
  return rowToNotification(data);
}

export async function markNotificationReadById(id: string) {
  return supabase.from('notifications').update({ read: true }).eq('id', id);
}

export async function markAllNotificationsReadByMemberId(memberId: string) {
  return supabase.from('notifications').update({ read: true }).eq('member_id', memberId);
}

export async function deleteNotificationsByMemberId(memberId: string) {
  return supabase.from('notifications').delete().eq('member_id', memberId);
}

// ── SD product change log (admin-only, RLS-guarded) ──────────────
// Populated by scripts/sd-monitor.mjs when an imported product's price,
// stock or trading status changes on Superdelivery.

export interface SdProductChange {
  id: string;
  productId: number;
  changeType: 'price_up' | 'price_down' | 'sold_out' | 'restock' | 'not_trading' | 'missing';
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  acknowledged: boolean;
  createdAt: string;
}

function rowToChange(r: Record<string, unknown>): SdProductChange {
  return {
    id:          r.id as string,
    productId:   Number(r.product_id),
    changeType:  r.change_type as SdProductChange['changeType'],
    oldValue:    (r.old_value as Record<string, unknown>) ?? null,
    newValue:    (r.new_value as Record<string, unknown>) ?? null,
    acknowledged: !!r.acknowledged,
    createdAt:   r.created_at as string,
  };
}

export async function fetchUnacknowledgedChanges(): Promise<SdProductChange[]> {
  const { data, error } = await supabase
    .from('sd_product_changes')
    .select('*')
    .eq('acknowledged', false)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error || !data) return [];
  return data.map(rowToChange);
}

/** Mark every unacknowledged change of one product as reviewed. */
export async function acknowledgeProductChanges(productId: number) {
  return supabase.from('sd_product_changes').update({ acknowledged: true }).eq('product_id', productId);
}

// ── Search trends ────────────────────────────────────────────────
// Logs real buyer search terms so "Trending Searches" reflects actual
// activity instead of a hardcoded list.

/** Fire-and-forget — a failed log shouldn't block the user's search. */
export function logSearchQuery(term: string, memberId?: string) {
  const trimmed = term.trim();
  if (!trimmed) return;
  supabase
    .from('search_queries')
    .insert([{ term: trimmed, member_id: memberId ?? null }])
    .then(({ error }) => { if (error) console.error('[logSearchQuery]', error.message); });
}

export interface TrendingSearch {
  term: string;
  count: number;
}

export async function fetchTrendingSearches(limit = 10): Promise<TrendingSearch[]> {
  const { data, error } = await supabase.rpc('get_trending_searches', { p_limit: limit });
  if (error || !data) {
    if (error) console.error('[fetchTrendingSearches]', error.message);
    return [];
  }
  return (data as { term: string; search_count: number }[]).map((row) => ({
    term: row.term,
    count: Number(row.search_count),
  }));
}

// ── Reviews ──────────────────────────────────────────────────────

export interface Review {
  id: string;
  productId: number;
  memberId: string;
  memberName: string;
  rating: number;
  content: string;
  createdAt: string;
}

export async function fetchReviewsByProductId(productId: number): Promise<Review[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id:         row.id as string,
    productId:  Number(row.product_id),
    memberId:   row.member_id as string,
    memberName: row.member_name as string,
    rating:     Number(row.rating),
    content:    row.content as string,
    createdAt:  row.created_at as string,
  }));
}

export async function insertReview(review: Omit<Review, 'id' | 'createdAt'>): Promise<{ error?: string }> {
  const { error } = await supabase.from('reviews').insert([{
    product_id:  review.productId,
    member_id:   review.memberId,
    member_name: review.memberName,
    rating:      review.rating,
    content:     review.content,
  }]);
  if (error) return { error: error.message };
  return {};
}

export async function hasReviewedProduct(memberId: string, productId: number): Promise<boolean> {
  const { count } = await supabase
    .from('reviews')
    .select('id', { count: 'exact', head: true })
    .eq('member_id', memberId)
    .eq('product_id', productId);
  return (count ?? 0) > 0;
}

// ── Type converters ──────────────────────────────────────────────

export function rowToMember(row: Record<string, unknown>): Member {
  return {
    id:             row.id as string,
    authId:         row.auth_id as string,
    email:          row.email as string,
    companyName:    row.company_name as string,
    businessNumber: row.business_number as string,
    representative: row.representative as string,
    phone:          row.phone as string,
    address:        row.address as string,
    status:         row.status as Member['status'],
    accessRevision: Number(row.access_revision??0),
    suspendedPreviousStatus: (row.suspended_previous_status as Member['suspendedPreviousStatus']) || undefined,
    suspendedAt: (row.suspended_at as string) || undefined,
    suspensionReason: (row.suspension_reason as string) || undefined,
    isAdmin:        row.is_admin as boolean,
    registeredDate: row.registered_date as string,
    certificatePath: (row.certificate_url as string) || undefined,
    businessCountry: (row.business_country as Member['businessCountry']) || 'OTHER',
    applicationState: (row.application_state as Member['applicationState']) || 'draft',
    reviewReason: (row.review_reason as string) || undefined,
    passwordHash:   '',
  };
}

function rowToProduct(row: Record<string, unknown>): Product {
  return {
    id:             Number(row.id),
    name:           row.name as string,
    nameEn:         (row.name_en as string) || (row.name as string),
    nameI18n:       (row.name_i18n as Product['nameI18n']) || undefined,
    nameEnStatus:   (row.name_en_status as Product['nameEnStatus']) || undefined,
    nameEnConfidence: row.name_en_confidence == null ? undefined : Number(row.name_en_confidence),
    nameEnSource:   (row.name_en_source as Product['nameEnSource']) || undefined,
    nameEnGeneratedAt: (row.name_en_generated_at as string) || undefined,
    nameEnApprovedAt: (row.name_en_approved_at as string) || undefined,
    nameEnApprovedBy: (row.name_en_approved_by as string) || undefined,
    seoSlug:        (row.seo_slug as string) || undefined,
    seoTitle:       (row.seo_title as string) || undefined,
    seoDescription: (row.seo_description as string) || undefined,
    searchAliases:  (row.search_aliases as string[]) || [],
    jan:            (row.jan as string) || undefined,
    updatedAt:      (row.updated_at as string) || (row.created_at as string) || undefined,
    createdAt:      (row.created_at as string) || undefined,
    brand:          row.brand as string,
    category:       row.category as string,
    subcategory:    (row.subcategory as string) || undefined,
    image:          (row.image as string) || '',
    images:         (row.images as string[]) || [],
    originalPrice:  Number(row.original_price ?? 0),
    wholesalePrice: Number(row.wholesale_price ?? 0),
    discount:       Number(row.discount ?? 0),
    tags:           (row.tags as string[]) || [],
    rating:         Number(row.rating),
    reviews:        Number(row.reviews),
    description:    (row.description as string) || '',
    descriptionI18n: (row.description_i18n as Product['descriptionI18n']) || undefined,
    descriptionI18nStatus: row.description_i18n_status as string | undefined,
    seoLanguages: row.seo_languages as string[] | undefined,
    seoReadinessVersion: row.seo_readiness_version as number | undefined,
    supplyStatus:    row.supply_status as Product['supplyStatus'] || undefined,
    supplyChoices:   row.supply_choices as Product['supplyChoices'] || undefined,
    legacyOrderLimit: row.legacy_order_limit == null ? undefined : Number(row.legacy_order_limit),
    stock:          row.stock == null ? null : Number(row.stock),
    status:         (row.status as 'active' | 'inactive') || 'active',
    setOptions:     (row.set_options as Product['setOptions']) ?? [],
    sdDealerId:     (row.sd_dealer_id as string) || undefined,
    sdDealerName:   (row.sd_dealer_name as string) || undefined,
  };
}

function productToRow(p: Partial<Product>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (p.name !== undefined)           row.name = p.name;
  if (p.nameEn !== undefined)         row.name_en = p.nameEn;
  if (p.nameI18n !== undefined)       row.name_i18n = p.nameI18n ?? null;
  if (p.nameEnStatus !== undefined)   row.name_en_status = p.nameEnStatus;
  if (p.nameEnConfidence !== undefined) row.name_en_confidence = p.nameEnConfidence;
  if (p.nameEnSource !== undefined)   row.name_en_source = p.nameEnSource;
  if (p.nameEnGeneratedAt !== undefined) row.name_en_generated_at = p.nameEnGeneratedAt;
  if (p.nameEnApprovedAt !== undefined) row.name_en_approved_at = p.nameEnApprovedAt;
  if (p.nameEnApprovedBy !== undefined) row.name_en_approved_by = p.nameEnApprovedBy || null;
  if (p.seoSlug !== undefined)        row.seo_slug = p.seoSlug || null;
  if (p.seoTitle !== undefined)       row.seo_title = p.seoTitle || null;
  if (p.seoDescription !== undefined) row.seo_description = p.seoDescription || null;
  if (p.searchAliases !== undefined)  row.search_aliases = p.searchAliases;
  if (p.brand !== undefined)          row.brand = p.brand;
  if (p.category !== undefined)       row.category = p.category;
  if (p.subcategory !== undefined)    row.subcategory = p.subcategory || null;
  if (p.image !== undefined)          row.image = p.image;
  if (p.images !== undefined)         row.images = p.images;
  if (p.originalPrice !== undefined)  row.original_price = p.originalPrice;
  if (p.wholesalePrice !== undefined) row.wholesale_price = p.wholesalePrice;
  if (p.discount !== undefined)       row.discount = p.discount;
  if (p.tags !== undefined)           row.tags = p.tags;
  if (p.rating !== undefined)         row.rating = p.rating;
  if (p.reviews !== undefined)        row.reviews = p.reviews;
  if (p.description !== undefined)    row.description = p.description;
  if (p.descriptionI18n !== undefined) row.description_i18n = p.descriptionI18n ?? null;
  if (p.stock !== undefined)          row.stock = p.stock;
  if (p.status !== undefined)         row.status = p.status;
  if (p.setOptions !== undefined)     row.set_options = p.setOptions ?? null;
  if (p.sdDealerId !== undefined)     row.sd_dealer_id = p.sdDealerId || null;
  if (p.sdDealerName !== undefined)   row.sd_dealer_name = p.sdDealerName || null;
  return row;
}

function rowToOrder(row: Record<string, unknown>): Order {
  const items = ((row.order_items as Record<string, unknown>[]) || []).map((oi) => ({
    product:   oi.product_snapshot as Product,
    supplyConfirmation: oi.supply_confirmation as Order['items'][number]['supplyConfirmation'] || undefined,
    quantity:  Number(oi.quantity),
    setOption: oi.set_option as CartItem['setOption'],
  }));
  return {
    id:              row.id as string,
    memberId:        row.member_id as string,
    memberName:      row.member_name as string,
    items,
    subtotal:        Number(row.subtotal),
    vat:             Number(row.vat),
    total:           Number(row.total),
    shippingFee: row.shipping_fee==null?undefined:Number(row.shipping_fee),
    status:          row.status as Order['status'],
    date:            row.date as string,
    poNumber:           row.po_number as string | undefined,
    notes:              row.notes as string | undefined,
    shippingAddress:    row.shipping_address as ShippingAddress | undefined,
    trackingCarrier:    (row.tracking_carrier as string) || undefined,
    trackingNumber:     (row.tracking_number as string) || undefined,
    trackingShippedAt:  (row.tracking_shipped_at as string) || undefined,
    // Payment ledger — nothing recorded how an order was paid before, which
    // made settlement, reconciliation and refunds guesswork.
    paymentMethod:      (row.payment_method as Order['paymentMethod']) || undefined,
    paymentStatus:      (row.payment_status as Order['paymentStatus']) || undefined,
    paymentReference:   (row.payment_reference as string) || undefined,
    chargeCurrency:     (row.charge_currency as string) || undefined,
    chargeAmount:       row.charge_amount == null ? undefined : Number(row.charge_amount),
    paidAmount:         row.paid_amount == null ? undefined : Number(row.paid_amount),
    paidCurrency:       (row.paid_currency as string) || undefined,
    paidAt:             (row.paid_at as string) || undefined,
    paymentError:       (row.payment_error as string) || undefined,
    sourcingPaymentState: row.sourcing_payment_state === 'held' || row.sourcing_payment_state === 'released' ? row.sourcing_payment_state : undefined,
    paymentDueAt:       (row.payment_due_at as string) || undefined,
    paymentShortfall:   row.payment_shortfall == null ? undefined : Number(row.payment_shortfall),
    paymentReviewRequired: row.payment_review_required === true,
    refundedAmount: row.refunded_amount == null ? undefined : Number(row.refunded_amount),
    refundCurrency: (row.refund_currency as string) || undefined,
    disputeStatus: (row.dispute_status as string) || undefined,
  };
}

// ── Support Chat ────────────────────────────────────────────────────────────

export interface SupportRoom {
  id: string;
  memberId: string;
  memberName: string;
  memberEmail: string;
  status: 'open' | 'closed';
  lastMessage: string;
  lastMessageAt: string;
  unreadAdmin: number;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  role: 'member' | 'admin';
  content: string;
  createdAt: string;
}

export async function getOrCreateRoom(memberId: string, memberName: string, memberEmail: string): Promise<SupportRoom | null> {
  const { data: existing } = await supabase
    .from('support_rooms')
    .select('*')
    .eq('member_id', memberId)
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  if (existing) return rowToRoom(existing);

  const { data, error } = await supabase
    .from('support_rooms')
    .insert([{ member_id: memberId, member_name: memberName, member_email: memberEmail }])
    .select()
    .single();
  if (error || !data) { console.error(error); return null; }
  return rowToRoom(data);
}

export async function fetchMessages(roomId: string, strict=false): Promise<SupportMessage[]> {
  const { data, error } = await supabase
    .from('support_messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true });
  if(error && strict)throw error;
  if (error || !data) return [];
  return data.map(rowToMessage);
}

export async function sendMessage(roomId: string, senderId: string, senderName: string, role: 'member' | 'admin', content: string): Promise<SupportMessage | null> {
  const { data, error } = await supabase
    .from('support_messages')
    .insert([{ room_id: roomId, sender_id: senderId, sender_name: senderName, role, content }])
    .select()
    .single();
  if (error || !data) { console.error(error); return null; }

  const { error: roomErr } = await supabase.from('support_rooms').update({
    last_message: content,
    last_message_at: new Date().toISOString(),
    ...(role === 'admin' ? { unread_admin: 0 } : {}),
  }).eq('id', roomId);
  if (roomErr) console.error('[sendMessage] room update failed:', roomErr);

  if (role === 'member') {
    void trackTraffic('inquiry_submitted',{page:'/support'});
    const { error: rpcErr } = await supabase.rpc('increment_room_unread', { room: roomId });
    if (rpcErr) console.error('[sendMessage] unread increment failed:', rpcErr);
  }
  return rowToMessage(data);
}

export async function fetchAllRooms(strict=false): Promise<SupportRoom[]> {
  const { data, error } = await supabase
    .from('support_rooms')
    .select('*')
    .order('unread_admin', { ascending: false })
    .order('last_message_at', { ascending: false });
  if(error && strict)throw error;
  if (error || !data) return [];
  return data.map(rowToRoom);
}

export async function closeRoom(roomId: string) {
  return supabase.from('support_rooms').update({ status: 'closed' }).eq('id', roomId);
}

export async function markRoomRead(roomId: string) {
  return supabase.from('support_rooms').update({ unread_admin: 0 }).eq('id', roomId);
}

function rowToRoom(r: Record<string, unknown>): SupportRoom {
  return {
    id: r.id as string,
    memberId: r.member_id as string,
    memberName: (r.member_name as string) || '',
    memberEmail: (r.member_email as string) || '',
    status: (r.status as 'open' | 'closed') || 'open',
    lastMessage: (r.last_message as string) || '',
    lastMessageAt: (r.last_message_at as string) || (r.created_at as string),
    unreadAdmin: Number(r.unread_admin) || 0,
    createdAt: r.created_at as string,
  };
}

function rowToMessage(r: Record<string, unknown>): SupportMessage {
  return {
    id: r.id as string,
    roomId: r.room_id as string,
    senderId: r.sender_id as string,
    senderName: (r.sender_name as string) || '',
    role: (r.role as 'member' | 'admin') || 'member',
    content: r.content as string,
    createdAt: r.created_at as string,
  };
}

// ── English-name enrichment review (Task 7) ──────────────────────
// Admin-only. The audit table `product_name_enrichment_runs` is RLS-guarded so
// only admins can read AI inputs, evidence, warnings and validation details.

export interface NameEvidence {
  citationUrl: string;
  resolvedUrl: string | null;
  title?: string;
  officialDomain: string | null;
  verified: boolean;
  matchedBy: string[];
  error?: string;
}

export interface NameValidationError { code: string; message: string; value?: string }

export interface NameEnrichmentRun {
  id: string;
  productId: number;
  provider: string;
  model: string;
  status: 'queued' | 'running' | 'succeeded' | 'review_required' | 'failed' | 'skipped';
  candidateName?: string;
  seoTitle?: string;
  seoDescription?: string;
  searchAliases: string[];
  sourceType?: string;
  confidence?: number;
  evidence: NameEvidence[];
  warnings: string[];
  errors: NameValidationError[];
  /** Deterministic facts/qualifiers extracted from the source name (validation payload). */
  extracted: {
    brand?: string;
    facts?: unknown;
    qualifiers?: unknown;
  };
  errorMessage?: string;
  createdAt: string;
}

function rowToNameRun(r: Record<string, unknown>): NameEnrichmentRun {
  const result = (r.result_payload as Record<string, unknown>) ?? {};
  const validation = (r.validation_payload as Record<string, unknown>) ?? {};
  return {
    id:            r.id as string,
    productId:     Number(r.product_id),
    provider:      (r.provider as string) || '',
    model:         (r.model as string) || '',
    status:        (r.status as NameEnrichmentRun['status']) || 'queued',
    candidateName: (result.candidateName as string) || undefined,
    seoTitle:      (result.seoTitle as string) || undefined,
    seoDescription: (result.seoDescription as string) || undefined,
    searchAliases: (result.searchAliases as string[]) || [],
    sourceType:    (result.sourceType as string) || undefined,
    confidence:    r.confidence == null ? (validation.confidence as number) : Number(r.confidence),
    evidence:      (result.evidence as NameEvidence[]) || [],
    warnings:      (result.warnings as string[]) || [],
    errors:        (validation.errors as NameValidationError[]) || [],
    extracted: {
      brand:       (validation.brand as string) || undefined,
      facts:       validation.facts,
      qualifiers:  validation.qualifiers,
    },
    errorMessage:  (r.error_message as string) || undefined,
    createdAt:     r.created_at as string,
  };
}

/** Products needing English-name review, most recently generated first. */
export async function fetchProductsForNameReview(
  statuses: Product['nameEnStatus'][] = ['review_required'],
): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products_admin')
    .select('*')
    .in('name_en_status', statuses as string[])
    .order('name_en_generated_at', { ascending: false, nullsFirst: false })
    .limit(500);
  if (error || !data) return [];
  return data.map(rowToProduct);
}

/** Most recent enrichment run for one product (candidate, evidence, warnings). */
export async function fetchLatestNameRun(productId: number): Promise<NameEnrichmentRun | null> {
  const { data, error } = await supabase
    .from('product_name_enrichment_runs')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return rowToNameRun(data);
}

/** Full run history for one product (admin audit view). */
export async function fetchNameRunHistory(productId: number): Promise<NameEnrichmentRun[]> {
  const { data, error } = await supabase
    .from('product_name_enrichment_runs')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error || !data) return [];
  return data.map(rowToNameRun);
}

export type { NameApprovalInput } from './nameReview';
export type { ApprovalConcurrency } from './nameReview';
import { buildApprovalPatch, validateApprovalName } from './nameReview';
import type { ApprovalConcurrency } from './nameReview';
export { buildApprovalPatch };

/**
 * Human approval (approve as-is or approve after edit) via the
 * `approve_product_name_review` RPC. The RPC is admin-guarded and runs a
 * latest-run + generated-timestamp optimistic-concurrency check so a stale
 * candidate is never stamped over a fresher worker run. It also rejects empty
 * and Japanese-containing names server-side (defence in depth). The stable-URL
 * policy (slug assigned only once) lives inside the RPC, so we pass the desired
 * slug and let the DB keep any existing one.
 */
export async function approveProductName(
  productId: number,
  reviewerId: string,
  input: import('./nameReview').NameApprovalInput,
  concurrency: ApprovalConcurrency,
) {
  const validation = validateApprovalName(input.nameEn);
  if (!validation.ok) {
    return { data: null, error: { message: validation.message, code: validation.code } };
  }
  const { data, error } = await supabase.rpc('approve_product_name_review', {
    p_product_id: productId,
    p_reviewer_id: reviewerId,
    p_name_en: input.nameEn.trim(),
    p_seo_slug: input.seoSlug ?? null,
    p_seo_title: input.seoTitle ?? null,
    p_seo_description: input.seoDescription ?? null,
    p_search_aliases: input.searchAliases ?? [],
    p_name_source: input.source,
    p_expected_run_id: concurrency.expectedRunId,
    p_expected_generated_at: concurrency.expectedGeneratedAt,
  });
  return { data, error };
}

/**
 * Put a product back into the review queue (hold). Keeps any existing candidate
 * data intact; only the workflow status changes so it resurfaces in the filter.
 */
export async function holdProductNameReview(productId: number) {
  return updateProductById(productId, { nameEnStatus: 'review_required' });
}

/**
 * Request a fresh enrichment run for one product via the atomic
 * `request_product_name_regeneration` RPC.
 *
 * The RPC supersedes any queued/running run and resets name_en_status to
 * `pending` in a single transaction, guarded by the same latest-run +
 * generated-timestamp optimistic-concurrency check as approval. The enrichment
 * worker (`enrich:names`) remains the single source of truth for the immutable
 * job snapshot + input hash (it rebuilds and verifies them, per its
 * INPUT_HASH_MISMATCH guard), so we intentionally do NOT fabricate a hash here.
 * The next worker pass (`npm run enrich:names -- --ids=<id>`) enqueues a
 * correctly-hashed job. Existing human approvals are left untouched.
 */
export async function regenerateProductName(
  productId: number,
  concurrency: ApprovalConcurrency,
) {
  const { data, error } = await supabase.rpc('request_product_name_regeneration', {
    p_product_id: productId,
    p_expected_run_id: concurrency.expectedRunId,
    p_expected_generated_at: concurrency.expectedGeneratedAt,
  });
  return { data, error };
}

// Account writes return the actual saved row; a missing row is an error.
export async function updateMyContact(phone: string, address: string) {
 const {data,error}=await supabase.rpc('update_my_contact',{p_phone:phone,p_address:address}).single();
 if(error || !data)throw error || new Error('CONTACT_NOT_SAVED');
 return rowToMember(data as Record<string,unknown>);
}
export async function loadMyWishlist(legacyIds: number[] = []) {
 const {data,error}=await supabase.rpc('merge_my_wishlist',{p_product_ids:legacyIds});
 if(error)throw error;
 return (data || []).map(Number) as number[];
}
export async function saveWishlistItem(productId: number, saved: boolean) {
 const {error}=await supabase.rpc('set_my_wishlist',{p_product_id:productId,p_saved:saved});if(error)throw error;
}
export async function clearMyWishlist() {
 const {error}=await supabase.rpc('clear_my_wishlist');if(error)throw error;
}

export async function fetchGrowthQueue(offset=0,filter='active',search=''):Promise<import('./catalogGrowth').GrowthQueue>{
 const {data,error}=await supabase.rpc('admin_growth_queue',{p_offset:offset,p_limit:25,p_filter:filter,p_search:search});if(error)throw error;
 if(!data||!Array.isArray(data.items))throw new Error('GROWTH_QUEUE_INVALID');
 return {total:Number(data.total),summary:data.summary,items:data.items.map((row:Record<string,unknown>)=>({product:rowToProduct(row),candidate:String(row.candidate_name||''),blockers:row.blockers as string[],paidUnits:Number(row.paid_units_90d),paidOrders:Number(row.paid_orders_90d),score:Number(row.priority_score),published:Boolean(row.published),fingerprint:String(row.fingerprint)}))};
}
export async function launchGrowthProduct(item:import('./catalogGrowth').GrowthItem,input:{name:string;title:string;description:string;slug:string},supply:boolean,content:boolean){
 const {data,error}=await supabase.rpc('admin_launch_product',{p_product_id:item.product.id,p_fingerprint:item.fingerprint,p_name:input.name,p_slug:input.slug,p_title:input.title,p_description:input.description,p_supply_confirmed:supply,p_content_confirmed:content});if(error)throw error;if(!data?.id)throw new Error('PRODUCT_NOT_SAVED');return rowToProduct(data);
}

// Executive console: aggregate across all rows and page operational lists in SQL.
export async function fetchConsoleSnapshot(days: number): Promise<import('./adminConsole').ConsoleSnapshot> {
  const {data,error}=await supabase.rpc('admin_console_snapshot',{p_days:days});
  if(error)throw error;
  if(!data || !data.queues || !data.catalogue)throw new Error('INVALID_CONSOLE_DATA');
  return data as import('./adminConsole').ConsoleSnapshot;
}
export async function fetchAdminOrderPage(filter:string,search:string,from:string,to:string,cursor:OrderCursor|null) {
  const {data,error}=await supabase.rpc('admin_order_page',{p_filter:filter,p_search:search,p_from:from||null,p_to:to||null,p_before:cursor?.created||null,p_id:cursor?.id||null});
  if(error || !Array.isArray(data?.items))throw error || new Error('INVALID_ORDER_PAGE');
  const last=data.items.at(-1);
  return {members:[],orders:data.items.map(rowToOrder) as Order[],total:Number(data.total),next:last?{created:last.cursor_time,id:last.id} as OrderCursor:null};
}

export async function fetchConsolePage(kind: 'members'|'orders',page: number,filter: string,search: string) {
  const {data,error}=await supabase.rpc('admin_console_page',{p_kind:kind,p_offset:(page-1)*25,p_limit:25,p_filter:filter,p_search:search});
  if(error)throw error;
  if(!data || !Array.isArray(data.items))throw new Error('INVALID_CONSOLE_PAGE');
  return {total:Number(data.total),members:kind==='members'?(data.items as Record<string,unknown>[]).map(rowToMember):[],orders:kind==='orders'?(data.items as Record<string,unknown>[]).map(rowToOrder):[]};
}
export async function fetchAdminOrderEvents(orderId:string) {
 const {data,error}=await supabase.from('admin_order_events').select('id,actor_id,previous_status,next_status,tracking_carrier,tracking_number,created_at').eq('order_id',orderId).order('created_at',{ascending:false}).limit(20);
 if(error)throw error;
 return (data||[]) as {id:number;actor_id:string;previous_status:string;next_status:string;tracking_carrier?:string;tracking_number?:string;created_at:string}[];
}

// Acquisition analytics: only guarded aggregate RPCs reach the admin UI.
export async function fetchTrafficSnapshot(days:number,country:string,channel:string,language:string):Promise<import('./trafficReporting').TrafficSnapshot>{
 const {data,error}=await supabase.rpc('admin_traffic_snapshot',{p_days:days,p_country:country,p_channel:channel,p_language:language});
 if(error)throw Error(['PGRST202','42883'].includes(error.code)?'TRAFFIC_NOT_CONNECTED':'TRAFFIC_QUERY_FAILED');
 if(!data||!data.summary||!Number.isFinite(data.summary.sessions)||!['daily','countries','channels','sources','landings','languages','devices','campaigns','funnel','search_imports'].every(k=>Array.isArray(data[k])))throw Error('TRAFFIC_QUERY_FAILED');
 return data;
}
export async function importSearchConsoleReport(start:string,end:string,dimension:string,rows:import('./trafficReporting').SearchRow[]){
 const {error}=await supabase.rpc('admin_import_search_console',{p_start:start,p_end:end,p_dimension:dimension,p_rows:rows});if(error)throw error;
}
export async function fetchTrafficCollectionHealth(){
 const {data}=await supabase.auth.getSession();
 const response=await fetch('/api/traffic',{headers:{Authorization:'Bearer '+(data.session?.access_token||'')},signal:AbortSignal.timeout(4000)});
 if(!response.ok)throw Error('TRAFFIC_HEALTH_UNAVAILABLE');
 const result=await response.json();if(typeof result.enabled!=='boolean')throw Error('TRAFFIC_HEALTH_UNAVAILABLE');return result.enabled as boolean;
}

/** Public SMILY catalogue, with wholesale fields gated by the existing server membership check. */
export async function fetchSmilyCatalog(): Promise<Product[]> {
 const {data,error}=await supabase.rpc("smily_catalog");
 if(error)throw new Error(error.message);
 return ((data??[]) as Record<string,unknown>[]).map(rowToProduct);
}
