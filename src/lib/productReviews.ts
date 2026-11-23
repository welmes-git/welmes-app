import { supabase } from './supabase';

export const reviewStates = ['UNKNOWN', 'NEEDS_REVIEW', 'VERIFIED', 'RESTRICTED'] as const;
export type ReviewState = typeof reviewStates[number];
export const reviewFields = ['manufacturer', 'origin', 'ingredients', 'specifications', 'dimensions', 'net_weight_kg', 'gross_weight_kg', 'image_identity', 'translation', 'jan', 'expiry'] as const;
export type FactValue = { status: ReviewState; value?: string | null; evidence?: string };
export type ProductReviewRecord = {
  id: string; product_id: number; kind: 'facts' | 'clearance'; destination: string; transport_mode: string;
  revision: number; checked_at: string; valid_until: string; current: boolean;
  body: Record<string, FactValue | string>;
};
export type ProductReviewData = { product: { id: number; name: string; brand: string; category: string; jan: string }; reviews: ProductReviewRecord[] };
export type QuotationReview = { state: 'UNLINKED_NEEDS_REVIEW' | 'NEEDS_REVIEW' | 'LINKED_CURRENT'; bundle_id?: string; snapshot?: { transport_mode: string; carrier: string; records: ProductReviewRecord[] } };
const reviewObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const reviewText = (value: unknown) => typeof value === 'string';
const reviewId = (value: unknown) => reviewText(value) && (value as string).length > 0;
const reviewCount = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const reviewPositive = (value: unknown) => reviewCount(value) && Number(value) > 0;
const reviewDate = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const reviewNullableText = (value: unknown) => value === null || reviewText(value);
const reviewArray = (value: unknown, check: (value: unknown) => boolean) => Array.isArray(value) && value.every(check);
const reviewState = (value: unknown) => reviewStates.includes(value as ReviewState);
const reviewRecord = (value: unknown) => {
  if (!reviewObject(value) || !reviewId(value.id) || !reviewPositive(value.product_id) || !(typeof value.kind === 'string' && ['facts', 'clearance'].includes(value.kind)) || !reviewText(value.destination) || !reviewText(value.transport_mode) || !reviewPositive(value.revision) || !reviewDate(value.checked_at) || !reviewDate(value.valid_until) || typeof value.current !== 'boolean' || !reviewObject(value.body)) return false;
  const body = value.body;
  if (value.kind === 'facts') return reviewFields.every(key => {
    const fact = body[key];
    return fact === undefined || (reviewObject(fact) && reviewState(fact.status) && (fact.value === undefined || reviewNullableText(fact.value)) && (fact.evidence === undefined || reviewText(fact.evidence)));
  });
  return ['export_status', 'import_status', 'carriage_status'].every(key => reviewState(body[key])) && (body.carrier === undefined || reviewNullableText(body.carrier));
};
export function parseProductReviewResponse(body: Record<string, unknown>, value: unknown): unknown {
  const invalid = () => { throw new Error('REVIEW_RESPONSE_INVALID'); };
  if (!reviewObject(value)) return invalid();
  if (body.action === 'list') {
    const p = value.product;
    if (!reviewObject(p) || !reviewPositive(p.id) || !reviewText(p.name) || !['brand', 'category', 'jan'].every(key => reviewNullableText(p[key])) || !reviewArray(value.reviews, reviewRecord)) return invalid();
  } else if (body.action === 'queue') {
    if (!reviewCount(value.total) || !reviewArray(value.items, item => reviewObject(item) && reviewPositive(item.id) && reviewText(item.name) && reviewNullableText(item.brand) && reviewNullableText(item.jan) && reviewArray(item.blockers, reviewText))) return invalid();
  } else if (body.action === 'quotation') {
    if (!(typeof value.state === 'string' && ['UNLINKED_NEEDS_REVIEW', 'NEEDS_REVIEW', 'LINKED_CURRENT'].includes(value.state))) return invalid();
    if (value.bundle_id !== undefined && !reviewId(value.bundle_id)) return invalid();
    if (value.state === 'LINKED_CURRENT') {
      const snap = value.snapshot;
      if (!reviewId(value.bundle_id) || !reviewObject(snap) || !reviewText(snap.transport_mode) || !reviewId(snap.carrier) || !reviewArray(snap.records, reviewRecord)) return invalid();
    } else if (value.snapshot !== undefined) return invalid();
  } else if (body.action === 'bind_quotation') {
    if (!reviewId(value.bundle_id)) return invalid();
  } else if (body.action === 'save') {
    if (!reviewId(value.record_id) || !reviewPositive(value.revision) || typeof value.reused !== 'boolean') return invalid();
  } else return invalid();
  return value;
}

export async function productReviewRequest<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc('product_review_api', { p_body: body });
  if (error) throw new Error(error.message);
  return parseProductReviewResponse(body, data) as T;
}
export const reviewError = (error: unknown) => {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('CONFLICT')) return 'The record changed. Reload the current revision and review it before saving.';
  if (message.includes('EVIDENCE') || message.includes('PRODUCT_REVIEW_REQUIRED')) return 'Current evidence is required. Check the product, destination, carrier, statuses and evidence references.';
  if (message.includes('DATE')) return 'Enter a past review time and a future validity limit.';
  return 'The review could not be saved or loaded. Check the fields, access and current records, then retry.';
};
