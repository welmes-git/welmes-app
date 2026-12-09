import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useStore } from '../store/useStore';
import { fetchTradeDocuments, fetchTradeOrder, pendingTradeData, tradeDocumentRequest } from '../lib/tradeDocuments';
import type { TradeDocument, TradeDocumentData, TradeDocumentKind, TradeOrderSource } from '../lib/tradeDocuments';

const input = 'mt-1 w-full min-w-0 border border-line bg-white p-2 text-sm';
const button = 'rounded-sm border border-ink-900 bg-ink-900 px-4 py-2 text-sm text-white disabled:opacity-40';
const titles: Record<TradeDocumentKind, string> = { proforma: 'Proforma invoice', commercial_invoice: 'Commercial invoice', packing_list: 'Packing list' };
const money = (n: number) => `JPY ${n.toLocaleString('en-US')}`;

export default function TradeDocuments({ admin = false }: { admin?: boolean }) {
  const { t } = useTranslation(); const text = (key: string, fallback: string) => t(`tradeDocuments.${key}`, { defaultValue: fallback });
  const [params, setParams] = useSearchParams();
  const { currentUser, isAuthenticated, isAdmin, authLoading } = useStore();
  const [orderId, setOrderId] = useState(params.get('order') ?? '');
  const [sourceState, setSource] = useState<{ owner?: string; order: TradeOrderSource } | null>(null);
  const [state, setState] = useState<{ owner?: string; rows: TradeDocument[] }>({ rows: [] });
  const [selected, setSelected] = useState(''); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const identity = currentUser?.id;
  const source = sourceState?.owner === identity ? sourceState?.order : null;
  const rows = state.owner === identity ? state.rows : [];
  const permitted = isAuthenticated && !!currentUser && (currentUser.status === 'approved' || isAdmin) && (!admin || isAdmin);
  const reload = useCallback(async () => {
    if (!permitted) return;
    setLoading(true); setError('');
    try { setState({ owner: identity, rows: await fetchTradeDocuments(admin, params.get('order') ?? undefined) }); }
    catch { setError('load'); } finally { setLoading(false); }
  }, [admin, identity, params, permitted]);
  useEffect(() => {
    const timer = window.setTimeout(() => { setState({ owner: identity, rows: [] }); void reload(); }, 0);
    return () => window.clearTimeout(timer);
  }, [reload, identity]);
  if (authLoading) return <p role="status" className="p-8">{text('loading', 'Loading documents…')}</p>;
  if (!permitted) return <div className="p-8"><p>{text('approvedOnly', 'An approved business account is required.')}</p><Link className="underline" to="/login">{text('signIn', 'Sign in')}</Link></div>;
  const current = rows.find(row => row.id === selected) ?? rows[0];
  const act = async (body: Record<string, unknown>) => {
    if (busy) return false; setBusy(true); setError('');
    try { const saved = await tradeDocumentRequest(body); setSelected(saved.document_id); await reload(); return true; }
    catch (e) { setError(e instanceof Error ? e.message : 'save'); return false; } finally { setBusy(false); }
  };
  return <section className="mx-auto w-full max-w-6xl px-4 py-8">
    <div className="trade-document-controls space-y-4"><div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-2xl">{text('title', 'Trade documents')}</h1><div className="flex gap-4 text-sm"><Link className="underline" to={admin ? '/admin' : '/account?tab=orders'}>{text('back', 'Back to orders')}</Link><button className="underline" disabled={busy || loading} onClick={() => void reload()}>{text('refresh', 'Refresh')}</button></div></div>
      <p className="max-w-3xl text-sm text-ink-500">{text('intro', 'Documents use the accepted quotation and order snapshot. Staff must verify issuer details, classification, origin, weights and packaging before issue. Unconfirmed fields prevent issue.')}</p>
      {error && <p className="border border-red-300 p-4 text-sm" role="alert">{error === 'load' ? text('loadError', 'Documents could not be loaded. Please try again.') : error.includes('RFQ_REQUIRED') ? text('rfqRequired', 'This order needs an accepted commercial quotation before trade documents can be prepared.') : error.includes('CONFLICT') ? text('conflict', 'A newer revision exists. Refresh and review it.') : text('validationError', 'The action could not be completed. Verify every required field and evidence reference.')}</p>}
      {admin && <form className="flex flex-wrap items-end gap-3 rounded-sm border border-line p-4" onSubmit={async event => { event.preventDefault(); setBusy(true); setError(''); setSource(null); try { const order = await fetchTradeOrder(orderId); if (!order.rfq_acceptance) throw new Error('RFQ_REQUIRED'); setSource({ owner: identity, order }); setParams({ order: orderId }); } catch (e) { setError(e instanceof Error ? e.message : 'load'); } finally { setBusy(false); } }}><label className="min-w-0 flex-1 text-sm">{text('orderId', 'Order ID')}<input className={input} value={orderId} maxLength={100} required onChange={event => setOrderId(event.target.value)} /></label><button className={button} disabled={busy}>{text('loadOrder', 'Load accepted order')}</button></form>}
      {source && admin && <TradeEditor key={`${source.id}:${rows.length}`} source={source} documents={rows} busy={busy} onSave={act} />}
      {loading ? <p role="status">{text('loading', 'Loading documents…')}</p> : !rows.length && !error ? <p className="text-sm">{text('empty', 'No issued trade documents yet.')}</p> : <nav aria-label={text('list', 'Document revisions')} className="flex flex-wrap gap-2">{rows.map(doc => <button key={doc.id} onClick={() => setSelected(doc.id)} aria-current={current?.id === doc.id ? 'true' : undefined} className={`rounded-sm border p-3 text-left text-sm ${current?.id === doc.id ? 'border-ink-900' : 'border-line'}`}>{doc.document_number || titles[doc.kind]} · r{doc.revision} · {doc.status}</button>)}</nav>}
      {current && <div className="flex flex-wrap gap-3"><button className={button} onClick={() => window.print()}>{text('print', 'Print selected document')}</button>{admin && current.status === 'draft' && <button className={button} disabled={busy} onClick={() => void act({ action: 'issue', document_id: current.id })}>{text('issue', 'Issue reviewed document')}</button>}</div>}
    </div>
    {current && <TradeDocumentPrint document={current} />}
    <style>{`@media print { body * { visibility: hidden !important; } .trade-document-print, .trade-document-print * { visibility: visible !important; } .trade-document-print { position: absolute; left: 0; top: 0; width: 100%; margin: 0; border: 0; padding: 8mm; background: white; color: black; } .trade-document-controls { display: none !important; } .trade-document-print tr { break-inside: avoid; } .trade-document-print thead { display: table-header-group; } }`}</style>
  </section>;
}

function TradeEditor({ source, documents, busy, onSave }: { source: TradeOrderSource; documents: TradeDocument[]; busy: boolean; onSave: (body: Record<string, unknown>) => Promise<boolean> }) {
  const [kind, setKind] = useState<TradeDocumentKind>('proforma'); const [number, setNumber] = useState(''); const [data, setData] = useState<TradeDocumentData>(() => pendingTradeData(source));
  const { t } = useTranslation(); const text = (key: string, fallback: string) => t(`tradeDocuments.${key}`, { defaultValue: fallback });
  const revision = Math.max(0, ...documents.filter(doc => doc.order_id === source.id && doc.kind === kind).map(doc => doc.revision));
  return <details open className="rounded-sm border border-line p-4"><summary className="cursor-pointer font-medium">{text('prepare', 'Prepare document draft')} · {source.id}</summary><form className="mt-4 space-y-4" onSubmit={event => { event.preventDefault(); void onSave({ action: 'draft', order_id: source.id, kind, expected_revision: revision, document_number: number, data }); }}>
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">{text('type', 'Document type')}<select aria-label={text('type', 'Document type')} className={input} value={kind} onChange={event => setKind(event.target.value as TradeDocumentKind)}>{Object.entries(titles).map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label><label className="text-sm">{text('number', 'Document number')}<input className={input} maxLength={80} value={number} onChange={event => setNumber(event.target.value)} /></label>
      {(['issue_date', 'shipment_reference', 'shipment_date'] as const).map(key => <label key={key} className="text-sm">{text(key, key.replaceAll('_', ' '))}<input className={input} type={key.endsWith('date') ? 'date' : 'text'} maxLength={1000} value={data[key]} onChange={event => setData({ ...data, [key]: event.target.value })} /></label>)}
    </div>
    {(['issuer', 'consignee'] as const).map(party => <fieldset key={party} className="min-w-0 border border-line p-3"><legend className="px-1 text-sm">{text(party, party)}</legend><div className="grid gap-3 sm:grid-cols-2">{Object.entries(data[party]).map(([key, value]) => <label key={key} className="text-sm">{text(key, key.replaceAll('_', ' '))}<input className={input} maxLength={2000} value={value} onChange={event => setData({ ...data, [party]: { ...data[party], [key]: event.target.value } })} /></label>)}</div></fieldset>)}
    {data.lines.map((line, index) => <fieldset key={index} className="min-w-0 border border-line p-3"><legend className="px-1 text-sm">{source.rfq_acceptance?.lines[index].product_snapshot.name}</legend><p className="mb-2 text-xs text-ink-500">{text('weightHelp', 'Enter the total net and gross weight for this entire line. Record cartons allocated to this line; shared cartons require staff reconciliation.')}</p><div className="grid gap-3 sm:grid-cols-2">{(['hs_code', 'country_of_origin', 'net_weight_kg', 'gross_weight_kg', 'cartons', 'classification_evidence', 'origin_evidence', 'weight_evidence', 'packaging_evidence'] as const).map(key => <label key={key} className="text-sm">{text(key, key.replaceAll('_', ' '))}<input className={input} type={['net_weight_kg','gross_weight_kg','cartons'].includes(key) ? 'number' : 'text'} min={0} step={key === 'cartons' ? 1 : 'any'} maxLength={2000} value={line[key]} onChange={event => { const value = ['net_weight_kg','gross_weight_kg','cartons'].includes(key) && event.target.value !== '' ? Number(event.target.value) : event.target.value; setData({ ...data, lines: data.lines.map((entry, i) => i === index ? { ...entry, [key]: value } : entry) }); }} /></label>)}</div></fieldset>)}
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={data.review.confirmed} onChange={event => setData({ ...data, review: { ...data.review, confirmed: event.target.checked } })} />{text('review', 'Issuer, origin, classification, packaging and destination requirements reviewed')}</label><label className="block text-sm">{text('evidence', 'Review evidence reference')}<input className={input} maxLength={2000} value={data.review.evidence} onChange={event => setData({ ...data, review: { ...data.review, evidence: event.target.value } })} /></label>
    <button className={button} disabled={busy}>{text('saveDraft', 'Save new document revision')}</button>
  </form></details>;
}

export function TradeDocumentPrint({ document: doc }: { document: TradeDocument }) {
  const order = doc.order_snapshot.order; const terms = order.rfq_acceptance?.terms; const packing = doc.kind === 'packing_list';
  return <article className="trade-document-print mt-8 space-y-5 border border-line bg-white p-4 sm:p-8" aria-label={titles[doc.kind]}>
    <header className="flex flex-wrap justify-between gap-4"><div><h2 className="text-2xl font-semibold">{titles[doc.kind]}</h2><p className="mt-2 break-all text-sm">{doc.document_number} · Revision {doc.revision}</p>{doc.status === 'draft' && <p className="mt-2 font-semibold">DRAFT · NOT ISSUED</p>}</div><div className="text-sm"><p>Issue date: {doc.data.issue_date || 'UNKNOWN'}</p><p>Order: {order.id}</p><p>Shipment: {doc.data.shipment_reference || 'UNKNOWN'}</p><p>Shipment date: {doc.data.shipment_date || 'UNKNOWN'}</p></div></header>
    <div className="grid gap-6 sm:grid-cols-2"><div><h3 className="font-semibold">Issuer / Exporter</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm">{doc.data.issuer.legal_name || 'UNKNOWN'}<br />{doc.data.issuer.address || 'UNKNOWN'}<br />{doc.data.issuer.country_code || 'UNKNOWN'}<br />Registration: {doc.data.issuer.registration_number || 'UNKNOWN'}</p></div><div><h3 className="font-semibold">Consignee / Importer</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm">{doc.data.consignee.legal_name || 'UNKNOWN'}<br />{doc.data.consignee.address || 'UNKNOWN'}<br />{doc.data.consignee.country_code || 'UNKNOWN'}</p></div></div>
    <p className="whitespace-pre-wrap break-words text-sm">Delivery address: {Object.entries(order.shipping_address ?? {}).filter(([key]) => key !== 'countryCode').map(([, value]) => value).join(', ')}</p>
    <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-xs"><thead><tr>{['Goods', 'Qty / pieces', 'HS / origin', 'Net / gross kg', 'Cartons', ...(!packing ? ['Unit JPY', 'Amount JPY'] : [])].map(title => <th key={title} className="border border-line p-2">{title}</th>)}</tr></thead><tbody>{doc.order_snapshot.items.map((item, index) => { const line = doc.data.lines[index]; const price = item.set_option?.wholesalePrice ?? item.product_snapshot.wholesalePrice; return <tr key={index}><td className="border border-line p-2">{item.product_snapshot.name}</td><td className="border border-line p-2">{item.quantity} / {item.quantity * (item.set_option?.unitsPerSet ?? 1)}</td><td className="border border-line p-2">{line?.hs_code || 'UNKNOWN'} / {line?.country_of_origin || 'UNKNOWN'}</td><td className="border border-line p-2">{line?.net_weight_kg || 'UNKNOWN'} / {line?.gross_weight_kg || 'UNKNOWN'}</td><td className="border border-line p-2">{line?.cartons || 'UNKNOWN'}</td>{!packing && <><td className="border border-line p-2">{price.toLocaleString('en-US')}</td><td className="border border-line p-2">{(price * item.quantity).toLocaleString('en-US')}</td></>}</tr>; })}</tbody></table></div>
    {!packing && <dl className="ml-auto grid max-w-sm grid-cols-2 gap-2 text-sm"><dt>Goods subtotal</dt><dd>{money(order.subtotal)}</dd><dt>Freight</dt><dd>{money(order.shipping_fee)}</dd><dt>Seller tax</dt><dd>{money(order.vat)}</dd><dt className="font-semibold">Total</dt><dd className="font-semibold">{money(order.total)}</dd></dl>}
    <div className="space-y-1 break-words text-sm"><p>Incoterms: {terms?.incoterm || 'UNKNOWN'} {terms?.incoterm_version || ''}, {terms?.named_place || 'UNKNOWN'}</p>{!packing && <p>Payment terms: {terms?.payment_terms || 'UNKNOWN'}</p>}<p>Accepted quotation: {order.rfq_acceptance?.quotation_id} · revision {order.rfq_acceptance?.revision}</p></div>
    <footer className="border-t border-line pt-3 text-xs">{doc.status === 'issued' ? `Issued ${doc.issued_at ? new Date(doc.issued_at).toISOString() : ''}` : 'Draft for staff review. Unconfirmed information prevents issue.'}</footer>
  </article>;
}
