import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import QuotationProductReview from '../components/QuotationProductReview';
import { useTranslation } from 'react-i18next';
import { useStore } from '../store/useStore';
import { commercialChecks, convertQuotation, fetchQuotations, pendingQuotationTerms, quotationRequest } from '../lib/quotation';
import type { CommercialQuotation, CommercialRfq, QuotationTerms } from '../lib/quotation';

const input = 'mt-1 w-full min-w-0 rounded-sm border border-line bg-white p-2 text-sm';
const button = 'rounded-sm border border-ink-900 bg-ink-900 px-4 py-2 text-sm text-white disabled:opacity-40';
const money = (amount: number) => `JPY ${amount.toLocaleString('en-US')}`;

export default function Quotations({ admin = false }: { admin?: boolean }) {
  const { t } = useTranslation();
  const text = (key: string, fallback: string) => t(`rfq.${key}`, { defaultValue: fallback });
  const { currentUser, isAuthenticated, isAdmin, authLoading, cart } = useStore();
  const [rowState, setRowState] = useState<{ owner?: string; rows: CommercialRfq[] }>({ rows: [] });
  const rows = rowState.owner === currentUser?.id ? rowState.rows : [];
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [country, setCountry] = useState('');
  const [note, setNote] = useState('');
  const requestKey = useRef(crypto.randomUUID());
  type RequestedLine={id:number;option:string|null;qty:number;pack:number;label:string};
  const draft=useLocation().state;
  const fromProduct=!admin && draft?.owner===currentUser?.id && Array.isArray(draft?.supplyQuote);
  const requested:RequestedLine[]=fromProduct ? draft.supplyQuote.filter((line:RequestedLine)=>line && Number.isSafeInteger(line.id) && line.id>0 && Number.isInteger(line.qty) && line.qty>0 && line.qty<=10000 && Number.isSafeInteger(line.pack) && line.pack>0 && line.qty*line.pack<=1000000 && typeof line.label==='string' && typeof line.option==='string') :
    cart.map(i=>({id:i.product.id,option:i.setOption?.id??null,qty:i.quantity,pack:i.setOption?.unitsPerSet??1,label:[i.product.name,i.setOption?.description].filter(Boolean).join(' · ')}));
  const requestCart=JSON.stringify(requested.map(line=>[line.id,line.option,line.qty]));

  useEffect(() => { requestKey.current = crypto.randomUUID(); }, [requestCart]);
  const identity = currentUser?.id;
  const identityRef = useRef(identity);
  useEffect(()=>{identityRef.current=identity;},[identity]);
  const permitted = isAuthenticated && !!currentUser && (currentUser.status === 'approved' || isAdmin) && (!admin || isAdmin);
  const reload = useCallback(async () => {
    if (!permitted) return;
    setLoading(true); setError('');
    try { const result = await fetchQuotations(admin); if (identityRef.current === identity) setRowState({ owner: identity, rows: result }); }
    catch { if (identityRef.current === identity) setError('load'); }
    finally { if (identityRef.current === identity) setLoading(false); }
  }, [admin, identity, permitted]);
  useEffect(() => {
    const timer = window.setTimeout(() => { setRowState({ owner: identity, rows: [] }); setSelected(''); void reload(); }, 0);
    return () => window.clearTimeout(timer);
  }, [reload, identity]);
  const act = async (body: Record<string, unknown>) => {
    if (busy) return false;
    setBusy(true); setError(''); setNotice('');
    try { await quotationRequest(body); await reload(); return true; }
    catch (e) { setError(e instanceof Error ? e.message : 'save'); return false; }
    finally { setBusy(false); }
  };
  const errorText = error === 'load' ? text('loadError', 'Quotations could not be loaded. Try again or contact support.')
    : error.includes('TERMS_PENDING') || error.includes('SUPPLY_UNCONFIRMED') ? text('pendingError', 'Confirm every commercial condition and record its evidence before issuing a quotation.')
    : error.includes('EXPIRED') ? text('expiredError', 'This quotation has expired. Request a new revision.')
    : error.includes('REVISION_CONFLICT') || error.includes('STATE_CONFLICT') ? text('conflictError', 'The quotation changed. Refresh and review the latest revision.')
    : text('saveError', 'The action could not be completed. Review the fields and try again.');
  if (authLoading) return <p className="p-8" role="status">{text('loading', 'Loading quotations…')}</p>;
  if (!permitted) return <div className="mx-auto max-w-5xl px-4 py-12"><h1 className="text-2xl">{text('title', 'Quotations')}</h1><p className="my-4">{text('approvedOnly', 'An approved business account is required.')}</p><Link className="underline" to="/login">{text('signIn', 'Sign in')}</Link></div>;
  const current = rows.find(row => row.id === selected) ?? rows[0];
  return <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-12">
    <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-2xl font-medium">{admin ? text('adminTitle', 'Commercial RFQ review') : text('title', 'Quotations')}</h1><div className="flex gap-4 text-sm"><Link className="underline" to={admin ? '/admin?tab=support' : '/account'}>{text('back', 'Back to account')}</Link><button className="underline" disabled={loading || busy} onClick={() => void reload()}>{text('refresh', 'Refresh')}</button></div></div>
    <p className="my-4 max-w-3xl text-sm text-ink-500">{fromProduct ? t('supply.note') : text('intro', 'Request a quotation for the products in your cart. Supply, freight, tax and trade conditions require staff review. Sending a request does not place an order.')}</p>
    {error && <div className="my-4 border border-red-300 p-4 text-sm" role="alert">{errorText}</div>}
    {notice && <p className="my-4 border border-green-300 p-4 text-sm" role="status">{notice}</p>}
    {!admin && <form className="my-6 space-y-3 rounded-sm border border-line p-4" onSubmit={async event => {
      event.preventDefault(); const result = await act({ action: 'request', key: requestKey.current, destination: country, note, items: requested.map(item => ({ product_id: item.id, quantity: item.qty, set_option_id: item.option })) });
      if (result) { requestKey.current = crypto.randomUUID(); setNotice(text('requested', 'Quotation request saved. Staff will review the commercial conditions.')); }
    }}>
      <h2 className="font-medium">{text('requestTitle', 'Request a quotation')}</h2>
      {requested.length ? <ul className="space-y-2 text-sm">{requested.map(item => <li key={`${item.id}:${item.option??''}`}>{item.label} · {item.option} · {item.qty} × {item.pack} = {item.qty*item.pack}</li>)}</ul> : <p className="text-sm">{text('emptyCart', 'Add products to your cart to request a quotation.')} <Link className="underline" to="/products">{text('browse', 'Browse products')}</Link></p>}
      <label className="block max-w-sm text-sm">{text('country', 'Destination country code (ISO, e.g. KR)')}<input className={input} required minLength={2} maxLength={2} pattern="[A-Za-z]{2}" value={country} onChange={event => { setCountry(event.target.value.toUpperCase()); requestKey.current = crypto.randomUUID(); }} /></label>
      <label className="block text-sm">{text('note', 'Requested delivery date and questions')}<textarea className={input} maxLength={4000} value={note} onChange={event => { setNote(event.target.value); requestKey.current = crypto.randomUUID(); }} /></label>
      <button className={button} disabled={busy || !requested.length}>{text('request', 'Send quotation request')}</button>
    </form>}
    {loading ? <p role="status">{text('loading', 'Loading quotations…')}</p> : rows.length === 0 && !error ? <p>{text('empty', 'No quotation requests yet.')}</p> : current && <div className="grid gap-5 md:grid-cols-[240px_minmax(0,1fr)]">
      <nav aria-label={text('list', 'Quotation requests')} className="space-y-2">{rows.map(row => <button key={row.id} type="button" onClick={() => setSelected(row.id)} aria-current={row.id === current.id ? 'true' : undefined} className={`block w-full rounded-sm border p-3 text-left text-sm ${row.id === current.id ? 'border-ink-900' : 'border-line'}`}><span className="block break-all font-medium">{row.number}</span><span className="mt-1 block">{row.destination} · {row.status}</span>{admin && <span className="mt-1 block">{row.buyer_snapshot.company}</span>}</button>)}</nav>
      <article className="min-w-0 space-y-4 rounded-sm border border-line p-4">
        <h2 className="break-all text-lg">{current.number}</h2><p className="whitespace-pre-wrap break-words text-sm">{current.buyer_note}</p>
        <ul className="space-y-2 text-sm">{current.lines.map(line => <li key={`${line.product_id}:${line.set_option_id}`}>{line.product_snapshot.name} · {line.set_option?.description} × {line.quantity} ({line.quantity * line.units_per_set} {text('pieces', 'pieces')})</li>)}</ul>
        {admin && current.status === 'requested' && <button className={button} disabled={busy} onClick={() => void act({ action: 'review', rfq_id: current.id })}>{text('startReview', 'Start review')}</button>}
        {admin && current.status !== 'accepted' && current.status !== 'declined' && <QuotationEditor key={`${current.id}:${current.current_revision}`} rfq={current} busy={busy} onSave={act} />}
        {current.quotations.map(q => <div key={q.id} className="space-y-3 border-t border-line pt-4"><h3 className="font-medium">{text('revision', 'Revision')} {q.revision} · {q.status}{q.expired ? ` · ${text('expired', 'Expired')}` : ''}</h3>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">{text('product', 'Product')}</th><th className="p-2">{text('quantity', 'Quantity')}</th><th className="p-2">{text('unitPrice', 'Unit price')}</th></tr></thead><tbody>{q.lines.map(line => <tr key={`${line.product_id}:${line.set_option_id}`}><td className="p-2">{line.product_snapshot.name}</td><td className="p-2">{line.quantity}</td><td className="whitespace-nowrap p-2">{money(line.unit_price ?? 0)}</td></tr>)}</tbody></table></div>
          <QuotationProductReview quotationId={q.id} status={q.status} admin={admin} productIds={q.lines.map(line => line.product_id)} />
          {q.status !== 'draft' && <><dl className="grid grid-cols-2 gap-2 text-sm"><dt>{text('subtotal', 'Goods subtotal')}</dt><dd>{money(q.subtotal)}</dd><dt>{text('freight', 'Freight')}</dt><dd>{money(q.terms.freight_amount)}</dd><dt>{text('tax', 'Seller tax')}</dt><dd>{money(q.terms.tax_amount)}</dd><dt>{text('total', 'Total')}</dt><dd className="font-medium">{money(q.total)}</dd><dt>{text('validUntil', 'Valid until')}</dt><dd className="break-words">{q.expires_at && new Date(q.expires_at).toLocaleString()}</dd></dl>
            <p className="break-words text-sm">{q.terms.incoterm} {q.terms.incoterm_version} · {q.terms.named_place}</p><p className="break-words text-sm">{text('exporter', 'Exporter')}: {q.terms.exporter} · {text('importer', 'Importer')}: {q.terms.importer}</p><p className="whitespace-pre-wrap break-words text-sm">{q.terms.payment_terms} · {q.terms.lead_time}</p><p className="whitespace-pre-wrap break-words text-sm">{q.terms.import_duties_responsibility} · {q.terms.insurance_terms}</p></>}
          {admin && q.status === 'draft' && q.revision === current.current_revision && <button className={button} disabled={busy} onClick={() => void act({ action: 'issue', rfq_id: current.id, quotation_id: q.id })}>{text('issue', 'Issue reviewed quotation')}</button>}
          {!admin && q.status === 'issued' && q.revision === current.current_revision && <form className="space-y-3" onSubmit={event => { event.preventDefault(); void act({ action: 'accept', rfq_id: current.id, quotation_id: q.id }); }}><label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" required disabled={busy || q.expired} />{text('reviewed', 'I have reviewed this revision, its total, validity and commercial conditions.')}</label><div className="flex flex-wrap gap-3"><button className={button} disabled={busy || q.expired}>{text('accept', 'Accept quotation')}</button><button className="underline text-sm" type="button" disabled={busy || q.expired} onClick={() => void act({ action: 'decline', rfq_id: current.id, quotation_id: q.id })}>{text('decline', 'Decline')}</button></div></form>}
          {!admin && q.status === 'accepted' && <QuotationOrder key={q.id} quote={q} destination={current.destination} onError={() => setError('order')} />}
        </div>)}
      </article>
    </div>}
  </section>;
}

function QuotationEditor({ rfq, busy, onSave }: { rfq: CommercialRfq; busy: boolean; onSave: (body: Record<string, unknown>) => Promise<boolean> }) {
  const latest = rfq.quotations[0];
  const [terms, setTerms] = useState<QuotationTerms>(() => { const pending = pendingQuotationTerms(); return { ...pending, ...latest?.terms, checks: { ...pending.checks, ...latest?.terms?.checks } }; });
  const [prices, setPrices] = useState(() => rfq.lines.map((line, index) => ({ product_id: line.product_id, set_option_id: line.set_option_id, unit_price: latest?.lines[index]?.unit_price ?? 0, supply_reference: latest?.lines[index]?.supply_reference ?? '' })));
  const [expiry, setExpiry] = useState('');
  const { t } = useTranslation(); const text = (key: string, fallback: string) => t(`rfq.${key}`, { defaultValue: fallback });
  return <details className="border-t border-line pt-4"><summary className="cursor-pointer font-medium">{text('newRevision', 'Prepare a new revision')}</summary><form className="mt-4 space-y-4" onSubmit={event => { event.preventDefault(); void onSave({ action: 'draft', rfq_id: rfq.id, expected_revision: rfq.current_revision, prices, terms, expires_at: expiry ? new Date(expiry).toISOString() : null }); }}>
    <p className="text-sm text-ink-500">{text('reviewHelp', 'Enter verified terms and evidence references. Zero freight or tax still requires explicit review. Saving a draft does not issue it to the buyer.')}</p>
    {prices.map((price, index) => <fieldset key={index} className="min-w-0 rounded-sm border border-line p-3"><legend className="px-1 text-sm">{rfq.lines[index].product_snapshot.name}</legend><label className="block text-sm">{text('unitPrice', 'Unit price')} (JPY)<input className={input} type="number" min={0} step={1} max={100000000} required value={price.unit_price} onChange={event => setPrices(prices.map((value, i) => i === index ? { ...value, unit_price: Number(event.target.value) } : value))} /></label><label className="mt-2 block text-sm">{text('supplyReference', 'Line supply evidence reference')}<input className={input} maxLength={2000} value={price.supply_reference} onChange={event => setPrices(prices.map((value, i) => i === index ? { ...value, supply_reference: event.target.value } : value))} /></label></fieldset>)}
    <div className="grid gap-3 sm:grid-cols-2">{(['freight_amount', 'tax_amount'] as const).map(key => <label key={key} className="text-sm">{key === 'freight_amount' ? text('freight', 'Freight') : text('tax', 'Seller tax')} (JPY)<input className={input} type="number" min={0} step={1} max={2000000000} required value={terms[key]} onChange={event => setTerms({ ...terms, [key]: Number(event.target.value) })} /></label>)}
      <label className="text-sm">{text('paymentMethod', 'Order settlement method')}<select aria-label={text('paymentMethod', 'Order settlement method')} className={input} value={terms.payment_method} onChange={event => setTerms({ ...terms, payment_method: event.target.value as QuotationTerms['payment_method'] })}><option value="">{text('pending', 'Pending review')}</option><option value="bank_transfer">{text('bankTransfer', 'Bank transfer')}</option></select></label>
      <label className="text-sm">{text('incoterm', 'Incoterm')}<select aria-label={text('incoterm', 'Incoterm')} className={input} value={terms.incoterm} onChange={event => setTerms({ ...terms, incoterm: event.target.value })}><option value="">{text('pending', 'Pending review')}</option>{['EXW','FCA','FAS','FOB','CFR','CIF','CPT','CIP','DAP','DPU','DDP'].map(value => <option key={value}>{value}</option>)}</select></label>
      <label className="text-sm">{text('incotermVersion', 'Incoterms version')}<input className={input} placeholder="2020" value={terms.incoterm_version} onChange={event => setTerms({ ...terms, incoterm_version: event.target.value })} /></label>
      {(['named_place', 'exporter', 'importer', 'payment_terms', 'lead_time', 'import_duties_responsibility', 'insurance_terms'] as const).map(key => <label className="text-sm" key={key}>{text(key, key.replaceAll('_', ' '))}<input className={input} maxLength={2000} value={terms[key]} onChange={event => setTerms({ ...terms, [key]: event.target.value })} /></label>)}
      <label className="text-sm">{text('validUntil', 'Valid until')}<input className={input} type="datetime-local" value={expiry} onChange={event => setExpiry(event.target.value)} /></label>
    </div>
    {commercialChecks.map(key => <fieldset key={key} className="min-w-0 border border-line p-3"><legend className="px-1 text-sm">{text(key, key)}</legend><label className="flex gap-2 text-sm"><input type="checkbox" checked={terms.checks[key]?.confirmed ?? false} onChange={event => setTerms({ ...terms, checks: { ...terms.checks, [key]: { ...terms.checks[key], confirmed: event.target.checked } } })} />{text('confirmed', 'Confirmed after review')}</label><label className="mt-2 block text-sm">{text('evidence', 'Evidence reference')}<input className={input} maxLength={2000} value={terms.checks[key]?.evidence ?? ''} onChange={event => setTerms({ ...terms, checks: { ...terms.checks, [key]: { ...terms.checks[key], evidence: event.target.value } } })} /></label></fieldset>)}
    <button className={button} disabled={busy}>{text('saveDraft', 'Save new draft revision')}</button>
  </form></details>;
}

function QuotationOrder({ quote, destination, onError }: { quote: CommercialQuotation; destination: string; onError: () => void }) {
  const [busy, setBusy] = useState(false); const [order, setOrder] = useState('');
  const [shipping, setShipping] = useState<Record<string, string>>({ countryCode: destination, country: '', recipient: '', phone: '', addressLine1: '', city: '', zipCode: '' });
  const { t } = useTranslation(); const text = (key: string, fallback: string) => t(`rfq.${key}`, { defaultValue: fallback });
  if (order) return <p role="status" className="text-sm">{text('orderCreated', 'Pending order created')}: {order}. <Link className="underline" to="/account?tab=orders">{text('viewOrders', 'View orders')}</Link></p>;
  return <form className="space-y-3 border-t border-line pt-4" onSubmit={async event => { event.preventDefault(); setBusy(true); try { setOrder((await convertQuotation(quote.id, shipping)).order_id); } catch { onError(); } finally { setBusy(false); } }}>
    <p className="text-sm">{text('orderHelp', 'Confirm the delivery address to create an unpaid bank transfer order. Available stock and the quotation validity will be checked again.')} ({destination})</p>
    <div className="grid gap-3 sm:grid-cols-2">{Object.keys(shipping).filter(key => key !== 'countryCode').map(key => <label className="text-sm" key={key}>{text(key === 'country' ? 'countryName' : key, key === 'addressLine1' ? 'Street address' : key === 'zipCode' ? 'Postal code' : key === 'country' ? 'Country name' : key)}<input className={input} required maxLength={1000} value={shipping[key]} onChange={event => setShipping({ ...shipping, [key]: event.target.value })} /></label>)}</div>
    <button className={button} disabled={busy || quote.expired}>{text('createOrder', 'Create pending order')}</button>
  </form>;
}
