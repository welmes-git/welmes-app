import { supabase } from './supabase';
import type { QuotationLine, QuotationTerms } from './quotation';
export type TradeDocumentKind = 'proforma' | 'commercial_invoice' | 'packing_list';
export interface TradeDocumentLine {
  product_id: number; set_option_id: string | null; hs_code: string; country_of_origin: string;
  net_weight_kg: number | ''; gross_weight_kg: number | ''; cartons: number | '';
  classification_evidence: string; origin_evidence: string; weight_evidence: string; packaging_evidence: string;
}
export interface TradeDocumentData {
  issue_date: string; shipment_reference: string; shipment_date: string;
  issuer: { legal_name: string; address: string; country_code: string; registration_number: string };
  consignee: { legal_name: string; address: string; country_code: string };
  lines: TradeDocumentLine[]; review: { confirmed: boolean; evidence: string };
}
export interface TradeOrderSource {
  id: string; member_name: string; date: string; subtotal: number; vat: number; total: number; shipping_fee: number;
  charge_currency: string; charge_amount: number; shipping_address: Record<string, string>;
  rfq_acceptance: { destination: string; terms: QuotationTerms; lines: QuotationLine[]; revision: number; quotation_id: string } | null;
}
export interface TradeDocument {
  id: string; order_id: string; kind: TradeDocumentKind; revision: number; status: 'draft' | 'issued';
  document_number: string; data: TradeDocumentData; created_at: string; issued_at: string | null;
  order_snapshot: { order: TradeOrderSource; items: { product_snapshot: { id: number; name: string; wholesalePrice: number }; quantity: number; set_option: { id: string; wholesalePrice: number; unitsPerSet: number } | null }[] };
}
export async function tradeDocumentRequest<T = { document_id: string; revision: number }>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc('commercial_trade_document_api', { p_body: body });
  if (error) throw new Error(error.message);
  return data as T;
}
export async function fetchTradeDocuments(admin = false, orderId?: string): Promise<TradeDocument[]> {
  return (await tradeDocumentRequest<{ documents: TradeDocument[] }>({ action: 'snapshot', admin, order_id: orderId })).documents;
}
export async function fetchTradeOrder(orderId: string): Promise<TradeOrderSource> {
  const { data, error } = await supabase.from('orders').select('id,member_name,date,subtotal,vat,total,shipping_fee,charge_currency,charge_amount,shipping_address,rfq_acceptance').eq('id', orderId).single();
  if (error) throw new Error(error.message);
  return data as TradeOrderSource;
}
export function pendingTradeData(order: TradeOrderSource): TradeDocumentData {
  return { issue_date: '', shipment_reference: '', shipment_date: '',
    issuer: { legal_name: order.rfq_acceptance?.terms.exporter ?? '', address: '', country_code: '', registration_number: '' },
    consignee: { legal_name: order.rfq_acceptance?.terms.importer ?? '', address: Object.values(order.shipping_address ?? {}).filter(Boolean).join(', '), country_code: order.shipping_address?.countryCode ?? '' },
    lines: (order.rfq_acceptance?.lines ?? []).map(line => ({ product_id: line.product_id, set_option_id: line.set_option_id, hs_code: '', country_of_origin: '', net_weight_kg: '', gross_weight_kg: '', cartons: '', classification_evidence: '', origin_evidence: '', weight_evidence: '', packaging_evidence: '' })),
    review: { confirmed: false, evidence: '' } };
}
