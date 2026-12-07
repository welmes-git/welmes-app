import { supabase } from './supabase';

export type CommercialCheck = 'supply' | 'freight' | 'regulatory' | 'tax' | 'payment';
export interface QuotationTerms {
  currency: 'JPY'; payment_method: 'bank_transfer' | ''; import_duties_responsibility: string; insurance_terms: string; freight_amount: number; tax_amount: number;
  incoterm: string; incoterm_version: string; named_place: string;
  exporter: string; importer: string; payment_terms: string; lead_time: string;
  checks: Record<CommercialCheck, { confirmed: boolean; evidence: string }>;
}
export interface QuotationLine {
  product_id: number; quantity: number; set_option_id: string | null; units_per_set: number;
  product_snapshot: { id: number; name: string; brand: string; image: string };
  set_option: { id: string; unitsPerSet: number; description: string } | null;
  unit_price?: number; supply_reference?: string;
}
export interface CommercialQuotation {
  id: string; rfq_id: string; revision: number;
  status: 'draft' | 'issued' | 'superseded' | 'accepted' | 'declined';
  lines: QuotationLine[]; terms: QuotationTerms; subtotal: number; total: number;
  expires_at: string | null; expired?: boolean; issued_at: string | null; accepted_at: string | null;
}
export interface CommercialRfq {
  id: string; number: string; destination: string; buyer_note: string;
  buyer_snapshot: { company: string; email: string }; lines: QuotationLine[];
  status: 'requested' | 'under_review' | 'quoted' | 'accepted' | 'declined';
  current_revision: number; created_at: string; quotations: CommercialQuotation[];
}
export const commercialChecks: CommercialCheck[] = ['supply', 'freight', 'regulatory', 'tax', 'payment'];
export function pendingQuotationTerms(): QuotationTerms {
  return { currency: 'JPY', payment_method: '', import_duties_responsibility: '', insurance_terms: '', freight_amount: 0, tax_amount: 0, incoterm: '', incoterm_version: '', named_place: '', exporter: '', importer: '', payment_terms: '', lead_time: '',
    checks: Object.fromEntries(commercialChecks.map(key => [key, { confirmed: false, evidence: '' }])) as QuotationTerms['checks'] };
}
export async function quotationRequest<T = { rfq_id: string; quotation_id?: string; revision?: number; number?: string }>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc('commercial_rfq_api', { p_body: body });
  if (error) throw new Error(error.message);
  return data as T;
}
export async function fetchQuotations(admin = false): Promise<CommercialRfq[]> {
  const data = await quotationRequest<{ rfqs?: CommercialRfq[] } | null>({ action: 'snapshot', admin });
  if (!Array.isArray(data?.rfqs)) throw new Error('Invalid quotation snapshot');
  return data.rfqs;
}
export async function convertQuotation(quotationId: string, shipping: Record<string, string>): Promise<{ order_id: string }> {
  const { data, error } = await supabase.rpc('convert_commercial_rfq', { p_quotation_id: quotationId, p_shipping: shipping });
  if (error) throw new Error(error.message);
  return data as { order_id: string };
}
