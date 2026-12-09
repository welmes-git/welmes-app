import SupplyPolicyEditor from '../components/admin/SupplyPolicyEditor';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { useSupplyText } from '../lib/supplyEvidenceMessages';
import { loadSupplyEvidence, reviewSupplyCondition, supplyBlockerText, supplyEvidenceRequest } from '../lib/supplyEvidence';
import type { SupplyCheck, SupplyKind, SupplyRecord, SupplySnapshot, SupplyStatus } from '../lib/supplyEvidence';

const input = 'mt-1 w-full min-w-0 rounded-sm border border-line bg-white p-2 text-sm';
const button = 'rounded-sm border border-ink-900 bg-ink-900 px-4 py-2 text-sm text-white disabled:opacity-40';
const unknown = (value: unknown) => value === null || value === undefined || value === '' ? 'UNKNOWN' : String(value);
const time = (value?: string | null) => value ? new Date(value).toLocaleString() : 'UNKNOWN';
const iso = (value: string) => value ? new Date(value).toISOString() : null;
const numberOrNull = (value: FormDataEntryValue | null) => value === null || value === '' ? null : Number(value);

export default function SupplyEvidence({ admin = false }: { admin?: boolean }) {
  const text = useSupplyText();
  const { currentUser, isAuthenticated, isAdmin, authLoading } = useStore();
  const [params] = useSearchParams();
  const [productId, setProductId] = useState(params.get('product') ?? '');
  const [optionId, setOptionId] = useState(params.get('option') ?? '');
  const [state, setState] = useState<{ owner?: string; query?: string; data?: SupplySnapshot }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [evidenceId, setEvidenceId] = useState('');
  const [offerId, setOfferId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [review, setReview] = useState<SupplyCheck>();
  const identity = currentUser?.id;
  const identityRef = useRef(identity);
  const queryRef = useRef(0); const queryKey = `${productId}:${optionId}`; const selection = useRef(queryKey);
  useEffect(()=>{identityRef.current=identity;selection.current=queryKey;},[identity,queryKey]);
  const data = state.owner === identity && state.query === queryKey ? state.data : undefined;
  const permitted = isAuthenticated && !!currentUser && (currentUser.status === 'approved' || isAdmin) && (!admin || isAdmin);
  const load = useCallback(async () => {
    if (!permitted || !/^\d+$/.test(productId) || Number(productId) < 1) return;
    const sequence = ++queryRef.current; setBusy(true); setError(''); setReview(undefined);
    try {
      const result = await loadSupplyEvidence(Number(productId), optionId, admin);
      if (identityRef.current === identity && selection.current === queryKey && sequence === queryRef.current) {
        setState({ owner: identity, query: queryKey, data: result });
        setEvidenceId(previous => result.availability.some(row => row.id === previous) ? previous : '');
      }
    } catch (e) { if (identityRef.current === identity && selection.current === queryKey && sequence === queryRef.current) { setState({ owner: identity }); setError(e instanceof Error ? e.message : 'Supply evidence could not be loaded.'); } }
    finally { if (identityRef.current === identity && selection.current === queryKey && sequence === queryRef.current) setBusy(false); }
  }, [admin, identity, optionId, permitted, productId, queryKey]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  const act = async (body: Record<string, unknown>) => {
    if (busy) return false;
    setBusy(true); setError(''); setNotice('');
    try {
      await supplyEvidenceRequest(body);
      if (identityRef.current === identity && selection.current === queryKey) { setNotice('Evidence action saved. Review the current revision below.'); await load(); }
      return true;
    } catch (e) { if (identityRef.current === identity) setError(e instanceof Error ? e.message : 'The action could not be completed.'); return false; }
    finally { if (identityRef.current === identity) setBusy(false); }
  };
  if (authLoading) return <p className="p-8" role="status">{text("Loading supply review…")}</p>;
  if (!permitted) return <section className="mx-auto max-w-5xl p-8"><h1 className="text-2xl">{text("Supply evidence")}</h1><p className="my-4">{text(admin ? 'An administrator account is required.' : 'An approved business account is required.')}</p><Link className="underline" to="/login">{text("Sign in")}</Link></section>;
  const options = data?.product.set_options ?? [];
  const offers = (data?.records ?? []).filter(row => row.kind === 'offer' && row.is_current);
  return <section className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-medium">{text(admin ? 'Supply evidence administration' : 'Supply availability review')}</h1><Link className="text-sm underline" to={admin ? '/admin' : '/quotations'}>{text(admin ? 'Back to administration' : 'Back to quotations')}</Link></div>
    {admin && <SupplyPolicyEditor key={queryKey} productId={productId} optionId={optionId} />}
    <p className="max-w-4xl text-sm text-ink-500">{text("Availability records describe a source observation and its review period. They do not reserve stock or certify a warehouse count, supplier contract, delivery promise, or import approval. Missing values remain UNKNOWN. Purchase conditions apply to explicitly reviewed evidence; existing product policies require their own review.")}</p>
    {error && <p role="alert" className="break-words border border-red-300 p-3 text-sm">{text(error.includes('CONFLICT') ? 'The record changed. Reload and review the latest revision before saving.' : error)}</p>}
    {notice && <p role="status" className="border border-green-300 p-3 text-sm">{text(notice)}</p>}
    <form className="grid gap-3 border border-line p-4 sm:grid-cols-[1fr_1fr_auto]" onSubmit={event => { event.preventDefault(); void load(); }}>
      <label className="text-sm">{text("Product ID")}<input className={input} type="number" min="1" step="1" required value={productId} onChange={event => { setProductId(event.target.value); ++queryRef.current; setBusy(false); setState({ owner: identity }); setEvidenceId(''); setOfferId(''); setReview(undefined); }} /></label>
      <label className="text-sm">{text("Purchase option")}<select aria-label={text("Purchase option")} className={input} value={optionId} onChange={event => { setOptionId(event.target.value); ++queryRef.current; setBusy(false); setEvidenceId(''); setOfferId(''); setReview(undefined); }}><option value="">{text("Individual / no option")}</option>{options.map(option => <option value={option.id} key={option.id}>{option.description || option.id} · {option.unitsPerSet} {text("pieces / order unit")}</option>)}</select></label>
      <button className={`${button} self-end`} disabled={busy}>{text("Reload evidence")}</button>
    </form>
    {data && <>
      <h2 className="text-lg font-medium">{data.product.name} · {data.product.status}</h2>
      <div className="border border-line p-4 text-sm"><h3 className="font-medium">{text("Purchase conditions")}</h3><p className="mt-2">{text("Status")}: {text(data.purchase_rule.status)}{data.purchase_rule.revision ? ` · ${text("revision")} ${data.purchase_rule.revision}` : ''}{data.purchase_rule.expired ? ` · ${text('expired')}` : ''}{data.purchase_rule.revoked ? ` · ${text('withdrawn')}` : ''}</p><p>MOQ: {text(unknown(data.purchase_rule.minimum_order_units))} {text("order units")} · {text("order multiple")}: {text(unknown(data.purchase_rule.order_multiple))} · {text("case")}: {text(unknown(data.purchase_rule.case_pack_base_units))} {text("base pieces")}</p><p>{text("Delivery lead time: UNKNOWN until commercial quotation review.")}</p><p>{text("Checked")}: {time(data.purchase_rule.checked_at)} · {text("valid until")}: {time(data.purchase_rule.valid_until)}</p></div>
      <form className="space-y-3 border border-line p-4" onSubmit={async event => { event.preventDefault(); setBusy(true); setError(''); setReview(undefined); try { const result = await reviewSupplyCondition(data.product.id, optionId, Number(quantity), evidenceId, offerId); if (identityRef.current === identity && selection.current === queryKey) setReview(result); } catch (e) { if (identityRef.current === identity) setError(e instanceof Error ? e.message : 'Condition review failed.'); } finally { if (identityRef.current === identity) setBusy(false); } }}>
        <h3 className="font-medium">{text("Review a requested quantity")}</h3>
        <label className="block text-sm">{text("Availability evidence")}<select aria-label={text("Availability evidence")} className={input} required value={evidenceId} onChange={event => { setEvidenceId(event.target.value); setReview(undefined); }}><option value="">{text("Select a reviewed source")}</option>{data.availability.map(row => <option value={row.id} key={row.id}>{text(row.basis)} · {text(unknown(row.available_quantity))} {text("base pieces")} · r{row.revision} · {text(row.status)}{row.expired ? ` · ${text('expired')}` : ''}{row.revoked ? ` · ${text('withdrawn')}` : ''}</option>)}</select></label>
        {data.availability.length === 0 && <p className="text-sm">{text("Availability: UNKNOWN. A source observation has not been recorded.")}</p>}
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">{text("Requested order units")}<input className={input} type="number" required min="1" max="10000" step="1" value={quantity} onChange={event => { setQuantity(event.target.value); setReview(undefined); }} /></label>{admin && <label className="text-sm">{text("Offer for this review")}<select aria-label={text("Offer for this review")} className={input} value={offerId} onChange={event => { setOfferId(event.target.value); setReview(undefined); }}><option value="">{text("No offer selected")}</option>{offers.map(row => <option value={row.id} key={row.id}>{data.suppliers?.find(supplier => supplier.id === row.supplier_id)?.name ?? 'Source'} · r{row.revision} · {text(row.status)}</option>)}</select></label>}</div>
        <button className={button} disabled={busy}>{text("Check current conditions")}</button>
        {review && <div role="status" className={`space-y-2 border p-3 text-sm ${review.valid ? 'border-green-300' : 'border-amber-300'}`}><p className="font-medium">{text(review.valid ? 'Recorded conditions match this quantity' : 'Staff review required')}</p><p>{review.snapshot.requested_order_units} {text("order units")} × {review.snapshot.units_per_order_unit} = {review.snapshot.requested_base_units} {text("base pieces")} · {text("basis")}: {text(review.snapshot.basis)}</p>{review.blockers.length > 0 && <ul className="list-inside list-disc">{review.blockers.map(blocker => <li key={blocker}>{text(supplyBlockerText[blocker] ?? blocker)}</li>)}</ul>}<p>{text("This check does not reserve quantity. The current evidence is checked again for any quotation explicitly bound to it.")}</p></div>}
      </form>
      {data.availability.map(row => <article className="space-y-1 border border-line p-4 text-sm" key={row.id}><h3 className="font-medium">{text(row.basis)} · {text("revision")} {row.revision} · {text(row.status)}</h3><p>{text("Available")}: {text(unknown(row.available_quantity))} · {text("observed physical")}: {text(unknown(row.observed_quantity))} · {text("reserved")}: {text(unknown(row.reserved_quantity))} · {text("incoming")}: {text(unknown(row.incoming_quantity))} {text("base pieces")}</p><p>{text("Checked")}: {time(row.checked_at)} · {text("valid until")}: {time(row.valid_until)}</p><p className="whitespace-pre-wrap break-words">{row.public_note}</p></article>)}
      {admin && <><RecordEditor key={`${data.product.id}:${optionId}`} snapshot={data} optionId={optionId} busy={busy} onSave={act} /><QuotationBinding productId={data.product.id} optionId={optionId} evidenceId={evidenceId} offerId={offerId} busy={busy} onSave={act} /><div className="space-y-3"><h3 className="font-medium">{text("Private evidence history and source offers")}</h3><p className="text-sm">{text("Costs and source evidence below are restricted to staff. Updating a stream appends a revision; existing versions stay immutable.")}</p>{(data.records ?? []).map(row => <article key={row.id} className="space-y-2 border border-line p-4 text-sm"><h4 className="break-words font-medium">{row.kind} · {row.source_key} · r{row.revision} · {text(row.status)}</h4>{row.supplier_id && <p>Source: {data.suppliers?.find(supplier => supplier.id === row.supplier_id)?.name ?? row.supplier_id}</p>}<dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3">{Object.entries(row.data).map(([key, value]) => <div className="contents" key={key}><dt className="break-words">{key.replaceAll('_', ' ')}</dt><dd className="break-words">{text(unknown(value))}</dd></div>)}</dl><p className="break-words">Private evidence: {text(unknown(row.evidence_reference))}</p><RevokeRecord record={row} busy={busy} onSave={act} /></article>)}</div></>}
    </>}
  </section>;
}

function RecordEditor({ snapshot, optionId, busy, onSave }: { snapshot: SupplySnapshot; optionId: string; busy: boolean; onSave: (body: Record<string, unknown>) => Promise<boolean> }) {
  const text = useSupplyText();
  const [kind, setKind] = useState<SupplyKind>('availability');
  const [status, setStatus] = useState<SupplyStatus>('draft');
  const [source, setSource] = useState('');
  const [supplier, setSupplier] = useState('');
  const [basis, setBasis] = useState('unknown');
  const key = useRef(crypto.randomUUID());
  const sourceKey = kind === 'offer' ? supplier : kind === 'purchase_rule' ? 'purchase' : source.trim();
  const current = snapshot.records?.find(row => row.kind === kind && row.source_key === sourceKey && row.is_current);
  const numeric = (label: string, name: string, min = 0, step = '1') => <label className="text-sm">{text(label)}<input className={input} name={name} type="number" min={min} step={step} placeholder={text("UNKNOWN")} /></label>;
  return <form className="space-y-3 border border-line p-4" onChange={() => { key.current = crypto.randomUUID(); }} onSubmit={async event => {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const fields = kind === 'availability' ? ['available_quantity', 'observed_quantity', 'reserved_quantity', 'incoming_quantity'] : kind === 'purchase_rule' ? ['minimum_order_units', 'order_multiple', 'case_pack_base_units'] : ['unit_cost', 'units_per_purchase'];
    const values: Record<string, unknown> = Object.fromEntries(fields.map(field => [field, numberOrNull(form.get(field))]));
    if (kind === 'availability') { values.basis = basis; values.public_note = form.get('public_note'); }
    if (kind === 'offer') { values.currency = form.get('currency') || null; values.lead_time_note = form.get('lead_time_note') || null; }
    const saved = await onSave({ action: kind === 'availability' ? 'save_availability' : kind === 'offer' ? 'save_offer' : 'save_rule', key: key.current, product_id: snapshot.product.id, set_option_id: optionId, source_key: source.trim(), supplier_id: kind === 'purchase_rule' ? null : supplier || null, expected_revision: current?.revision ?? 0, status, checked_at: iso(String(form.get('checked_at') ?? '')), valid_until: iso(String(form.get('valid_until') ?? '')), evidence_reference: form.get('evidence_reference') || null, data: values });
    if (saved) key.current = crypto.randomUUID();
  }}>
    <h3 className="font-medium">{text("Append an evidence revision")}</h3><p className="text-sm">{text("Leave unknown facts blank. Confirm only after inspecting the cited source; a saved confirmation does not independently verify that source. All quantity fields here use base pieces. MOQ and order multiples use purchase order units.")}</p>
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">{text("Record kind")}<select aria-label={text("Record kind")} className={input} value={kind} onChange={event => setKind(event.target.value as SupplyKind)}><option value="availability">{text("Availability observation")}</option><option value="offer">{text("Supplier offer (private)")}</option><option value="purchase_rule">{text("MOQ / packing rule")}</option></select></label><label className="text-sm">{text("Record status")}<select aria-label={text("Record status")} className={input} value={status} onChange={event => setStatus(event.target.value as SupplyStatus)}><option value="draft">{text("Draft / unconfirmed")}</option><option value="confirmed">{text("Confirmed after source review")}</option><option value="paused">{text("Paused")}</option></select></label>
      {kind === 'availability' && <><label className="text-sm">{text("Source stream key")}<input className={input} required maxLength={100} value={source} onChange={event => setSource(event.target.value)} /></label><label className="text-sm">{text("Availability basis")}<select aria-label={text("Availability basis")} className={input} value={basis} onChange={event => setBasis(event.target.value)}><option value="unknown">{text("UNKNOWN")}</option><option value="physical">{text("Physical observation")}</option><option value="supplier">{text("Supplier statement")}</option><option value="incoming">{text("Incoming plan")}</option></select></label></>}
      {kind !== 'purchase_rule' && <label className="text-sm">{text("Supplier source")}<select aria-label={text("Supplier source")} className={input} required={kind === 'offer' || basis === 'supplier'} value={supplier} onChange={event => setSupplier(event.target.value)}><option value="">{text("No supplier / internal observation")}</option>{snapshot.suppliers?.map(row => <option value={row.id} key={row.id}>{row.name} · {text(row.status)}</option>)}</select></label>}
      <label className="text-sm">{text("Source checked at")}<input className={input} name="checked_at" type="datetime-local" required={status === 'confirmed'} /></label><label className="text-sm">{text("Evidence valid until")}<input className={input} name="valid_until" type="datetime-local" required={status === 'confirmed'} /></label>
    </div>
    <div key={kind} className="grid gap-3 sm:grid-cols-2">{kind === 'availability' ? <>{numeric('Available quantity (base pieces)', 'available_quantity')}{numeric('Observed physical quantity (base pieces)', 'observed_quantity')}{numeric('Reserved quantity (base pieces)', 'reserved_quantity')}{numeric('Incoming quantity (base pieces)', 'incoming_quantity')}<label className="text-sm sm:col-span-2">{text("Buyer-visible note")}<textarea className={input} name="public_note" maxLength={1000} /></label></> : kind === 'purchase_rule' ? <>{numeric('Minimum order units', 'minimum_order_units', 1)}{numeric('Order multiple', 'order_multiple', 1)}{numeric('Case pack (base pieces)', 'case_pack_base_units', 1)}</> : <>{numeric('Private cost per purchase unit', 'unit_cost', 0, '0.0001')}<label className="text-sm">{text("Cost currency")}<input className={input} name="currency" maxLength={3} pattern="[A-Z]{3}" placeholder={text("UNKNOWN")} /></label>{numeric('Base pieces per supplier purchase unit', 'units_per_purchase', 1)}<label className="text-sm">{text("Source lead time statement")}<input className={input} name="lead_time_note" maxLength={2000} placeholder={text("UNKNOWN")} /></label></>}</div>
    <label className="block text-sm">{text("Private evidence reference")}<textarea className={input} name="evidence_reference" required={status === 'confirmed'} minLength={3} maxLength={4000} /></label><p className="text-sm">{text("Expected current revision")}: {current?.revision ?? 0}. {text("Saving creates revision")} {(current?.revision ?? 0) + 1}.</p><button className={button} disabled={busy}>{text("Save evidence revision")}</button>
  </form>;
}

function QuotationBinding({ productId, optionId, evidenceId, offerId, busy, onSave }: { productId: number; optionId: string; evidenceId: string; offerId: string; busy: boolean; onSave: (body: Record<string, unknown>) => Promise<boolean> }) {
  const text = useSupplyText();
  const key = useRef(crypto.randomUUID());
  return <form className="space-y-3 border border-line p-4" onChange={() => { key.current = crypto.randomUUID(); }} onSubmit={async event => { event.preventDefault(); const form = new FormData(event.currentTarget); if (await onSave({ action: 'bind_quotation', key: key.current, quotation_id: form.get('quotation_id'), expected_revision: Number(form.get('revision')), product_id: productId, set_option_id: optionId, evidence_id: evidenceId, offer_id: offerId || null })) key.current = crypto.randomUUID(); }}><h3 className="font-medium">{text("Bind reviewed evidence to a draft quotation")}</h3><p className="text-sm">{text("Select an availability record above. The server checks the quotation line quantity, current evidence, MOQ, pack and any selected offer. Issuing, accepting and converting this bound revision checks them again. Only a draft can be bound; a new quotation revision requires a new review.")}</p><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">{text("Draft quotation ID")}<input className={input} name="quotation_id" required /></label><label className="text-sm">{text("Quotation revision")}<input className={input} name="revision" type="number" min="1" step="1" required /></label></div><button className={button} disabled={busy || !evidenceId}>{text("Bind selected evidence")}</button></form>;
}

function RevokeRecord({ record, busy, onSave }: { record: SupplyRecord; busy: boolean; onSave: (body: Record<string, unknown>) => Promise<boolean> }) {
  const text = useSupplyText();
  const key = useRef(crypto.randomUUID());
  return <form className="flex flex-wrap items-end gap-2" onChange={() => { key.current = crypto.randomUUID(); }} onSubmit={async event => { event.preventDefault(); const form = new FormData(event.currentTarget); if (await onSave({ action: 'revoke', key: key.current, record_id: record.id, reason: form.get('reason') })) key.current = crypto.randomUUID(); }}><label className="min-w-0 grow text-sm">{text("Withdrawal reason")}<input className={input} name="reason" required minLength={3} maxLength={2000} /></label><button className={button} disabled={busy}>{text("Withdraw revision")} {record.revision}</button></form>;
}
