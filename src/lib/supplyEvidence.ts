import { supabase } from './supabase';

export type SupplyKind = 'availability' | 'offer' | 'purchase_rule';
export type SupplyStatus = 'draft' | 'confirmed' | 'paused';
export type SupplyRecord = {
  id: string; kind: SupplyKind; source_key: string; supplier_id: string | null;
  revision: number; status: SupplyStatus; data: Record<string, string | number | null>;
  checked_at: string | null; valid_until: string | null; evidence_reference: string | null;
  created_at: string; is_current: boolean;
};
export type SupplyAvailability = {
  id: string; revision: number; status: SupplyStatus; basis: 'unknown' | 'physical' | 'supplier' | 'incoming';
  available_quantity: number | null; observed_quantity: number | null;
  reserved_quantity: number | null; incoming_quantity: number | null; units_per_order_unit: number;
  checked_at: string | null; valid_until: string | null; expired: boolean; revoked: boolean; public_note: string;
};
export type SupplySnapshot = {
  product: { id: number; name: string; status: string; set_options: { id: string; unitsPerSet: number; description: string }[] };
  availability: SupplyAvailability[];
  purchase_rule: { id?: string; revision?: number; status: SupplyStatus | 'unknown'; minimum_order_units?: number | null; order_multiple?: number | null; case_pack_base_units?: number | null; checked_at?: string | null; valid_until?: string | null; expired?: boolean; revoked?: boolean };
  records?: SupplyRecord[];
  suppliers?: { id: string; name: string; status: string; is_internal: boolean }[];
};
export type SupplyCheck = { valid: boolean; blockers: string[]; snapshot: { basis: string; requested_order_units: number; requested_base_units: number; units_per_order_unit: number; [key: string]: unknown } };

const supplyObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const supplyText = (value: unknown) => typeof value === 'string';
const supplyId = (value: unknown) => supplyText(value) && (value as string).length > 0;
const supplyCount = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const supplyPositive = (value: unknown) => supplyCount(value) && Number(value) > 0;
const supplyDate = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const supplyNullable = (value: unknown, check: (value: unknown) => boolean) => value === null || check(value);
const supplyStatus = (value: unknown) => typeof value === 'string' && ['draft', 'confirmed', 'paused'].includes(value);
const supplyBasis = (value: unknown) => typeof value === 'string' && ['unknown', 'physical', 'supplier', 'incoming'].includes(value);
const supplyArray = (value: unknown, check: (value: unknown) => boolean) => Array.isArray(value) && value.every(check);
const supplyRecord = (value: unknown) => supplyObject(value) && supplyId(value.id) && typeof value.kind === 'string' && ['availability', 'offer', 'purchase_rule'].includes(value.kind) && supplyText(value.source_key) && supplyNullable(value.supplier_id, supplyId) && supplyPositive(value.revision) && supplyStatus(value.status) && supplyObject(value.data) && supplyNullable(value.checked_at, supplyDate) && supplyNullable(value.valid_until, supplyDate) && supplyNullable(value.evidence_reference, supplyText) && supplyDate(value.created_at) && typeof value.is_current === 'boolean';
const supplyAvailability = (value: unknown) => supplyObject(value) && supplyId(value.id) && supplyPositive(value.revision) && supplyStatus(value.status) && supplyBasis(value.basis) && ['available_quantity', 'observed_quantity', 'reserved_quantity', 'incoming_quantity'].every(key => supplyNullable(value[key], supplyCount)) && supplyPositive(value.units_per_order_unit) && supplyNullable(value.checked_at, supplyDate) && supplyNullable(value.valid_until, supplyDate) && typeof value.expired === 'boolean' && typeof value.revoked === 'boolean' && supplyNullable(value.public_note, supplyText);
const supplyRule = (value: unknown) => {
  if (!supplyObject(value)) return false;
  if (value.status === 'unknown') return ['minimum_order_units', 'order_multiple', 'case_pack_base_units', 'revision'].every(key => value[key] === undefined || supplyNullable(value[key], supplyPositive)) && ['checked_at', 'valid_until'].every(key => value[key] === undefined || supplyNullable(value[key], supplyDate));
  return supplyStatus(value.status) && supplyId(value.id) && supplyPositive(value.revision) && ['minimum_order_units', 'order_multiple', 'case_pack_base_units'].every(key => supplyNullable(value[key], supplyPositive)) && supplyNullable(value.checked_at, supplyDate) && supplyNullable(value.valid_until, supplyDate) && typeof value.expired === 'boolean' && typeof value.revoked === 'boolean';
};
// Check the fields consumed by the current UI; additive server fields remain valid.
export function parseSupplyEvidenceResponse(body: Record<string, unknown>, value: unknown): unknown {
  const invalid = () => { throw new Error('SUPPLY_INVALID_RESPONSE'); };
  if (!supplyObject(value)) return invalid();
  const action = body.action;
  if (action === 'snapshot') {
    const p = value.product;
    if (!supplyObject(p) || !supplyPositive(p.id) || !supplyText(p.name) || !supplyText(p.status) || !supplyArray(p.set_options, option => supplyObject(option) && supplyId(option.id) && supplyPositive(option.unitsPerSet) && supplyNullable(option.description, supplyText)) || !supplyArray(value.availability, supplyAvailability) || !supplyRule(value.purchase_rule)) return invalid();
    if ((body.admin === true || value.records !== undefined) && !supplyArray(value.records, supplyRecord)) return invalid();
    if ((body.admin === true || value.suppliers !== undefined) && !supplyArray(value.suppliers, supplier => supplyObject(supplier) && supplyId(supplier.id) && supplyText(supplier.name) && supplyText(supplier.status) && typeof supplier.is_internal === 'boolean')) return invalid();
  } else if (action === 'check') {
    const snap = value.snapshot;
    if (typeof value.valid !== 'boolean' || !supplyArray(value.blockers, supplyText) || !supplyObject(snap) || !supplyBasis(snap.basis) || !supplyPositive(snap.requested_order_units) || !supplyPositive(snap.requested_base_units) || !supplyPositive(snap.units_per_order_unit) || typeof snap.purchase_rules_applied !== 'boolean') return invalid();
    if (((value.blockers as unknown[]).length === 0) !== value.valid || Number(snap.requested_order_units) * Number(snap.units_per_order_unit) !== snap.requested_base_units) return invalid();
    if (value.valid && (!supplyId(snap.evidence_id) || !supplyPositive(snap.evidence_revision) || !supplyCount(snap.available_quantity) || !supplyDate(snap.checked_at) || !supplyDate(snap.valid_until))) return invalid();
    for (const key of ['available_quantity', 'observed_quantity', 'reserved_quantity', 'incoming_quantity']) if (snap[key] !== undefined && !supplyNullable(snap[key], supplyCount)) return invalid();
  } else if (action === 'save_availability' || action === 'save_offer' || action === 'save_rule') {
    if (!supplyId(value.record_id) || !supplyPositive(value.revision)) return invalid();
  } else if (action === 'revoke') {
    if (!supplyId(value.record_id) || value.revoked !== true) return invalid();
  } else if (action === 'bind_quotation') {
    if (!supplyId(value.quotation_id) || !supplyPositive(value.revision) || value.bound !== true) return invalid();
  } else return invalid();
  if (value.reused !== undefined && typeof value.reused !== 'boolean') return invalid();
  return value;
}

export async function supplyEvidenceRequest<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc('supply_evidence_api', { p_body: body });
  if (error) throw new Error(error.message);
  return parseSupplyEvidenceResponse(body, data) as T;
}

export function loadSupplyEvidence(productId: number, optionId: string, admin = false) {
  return supplyEvidenceRequest<SupplySnapshot>({ action: 'snapshot', product_id: productId, set_option_id: optionId, admin });
}

export function reviewSupplyCondition(productId: number, optionId: string, quantity: number, evidenceId: string, offerId = '') {
  return supplyEvidenceRequest<SupplyCheck>({ action: 'check', product_id: productId, set_option_id: optionId, quantity, evidence_id: evidenceId || null, offer_id: offerId || null });
}

export const supplyBlockerText: Record<string, string> = {
  AVAILABILITY_UNKNOWN: 'Availability is unknown. Staff evidence review is required.',
  AVAILABILITY_UNCONFIRMED: 'This availability record has not been confirmed.',
  AVAILABILITY_EXPIRED_OR_TIME_UNKNOWN: 'The availability review has expired or its review time is unknown.',
  AVAILABILITY_REVISION_CHANGED: 'A newer availability revision exists. Reload and review it.',
  AVAILABILITY_REVOKED: 'The availability evidence was withdrawn.',
  AVAILABLE_QUANTITY_UNKNOWN: 'Available quantity is unknown.',
  SUPPLY_QUANTITY_EXCEEDED: 'The requested base pieces exceed the recorded availability.',
  SUPPLY_PACK_CHANGED: 'The product pack changed. New evidence is required.',
  PURCHASE_RULE_UNKNOWN: 'MOQ and order multiples require staff review.',
  PURCHASE_RULE_EXPIRED_OR_REVOKED: 'The purchase rule has expired or was withdrawn.',
  MINIMUM_ORDER_NOT_MET: 'The quantity is below the confirmed MOQ.',
  ORDER_MULTIPLE_NOT_MET: 'The quantity does not match the confirmed order multiple.',
  CASE_PACK_NOT_MET: 'The base pieces do not match the confirmed case pack.',
  PURCHASE_RULE_PACK_CHANGED: 'The purchase rule uses an older product pack.',
  SUPPLY_OFFER_UNCONFIRMED: 'The selected offer is not confirmed.',
  SUPPLY_OFFER_EXPIRED_OR_CHANGED: 'The selected offer expired, changed, or was withdrawn.',
  SUPPLIER_PAUSED: 'The source is paused. Staff review is required.',
  SUPPLY_SOURCE_MISMATCH: 'The offer and availability refer to different sources.',
};
