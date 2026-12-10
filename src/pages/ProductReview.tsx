import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useProductReviewCopy } from '../lib/productReviewCopy';
import { useStore } from '../store/useStore';
import { productReviewRequest, reviewError, reviewFields, reviewStates } from '../lib/productReviews';
import type { ProductReviewData, ProductReviewRecord, FactValue } from '../lib/productReviews';

const input = 'mt-1 w-full min-w-0 rounded-sm border border-line bg-white p-2 text-sm';
const button = 'rounded-sm border border-ink-900 bg-ink-900 px-4 py-2 text-sm text-white disabled:opacity-40';
const label = (value: string) => value.replaceAll('_', ' ');
const time = (value: string) => new Date(value).toLocaleString();

export default function ProductReview({ admin = false }: { admin?: boolean }) {
  const {r} = useProductReviewCopy();
  const { currentUser, isAuthenticated, isAdmin, authLoading } = useStore();
  const [params] = useSearchParams();
  const [product, setProduct] = useState(params.get('product') ?? '');
  const [state, setState] = useState<{ owner?: string; data?: ProductReviewData }>({});
  const [queue, setQueue] = useState<{ id: number; name: string; blockers: string[] }[]>([]);
  const [offset, setOffset] = useState(0); const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const identity = currentUser?.id; const owner = useRef(identity);
  const sequence = useRef(0); const selection = useRef(product);
  useEffect(()=>{owner.current=identity;selection.current=product;},[identity,product]);
  const permitted = isAuthenticated && !!currentUser && (currentUser.status === 'approved' || isAdmin) && (!admin || isAdmin);
  const data = state.owner === identity && state.data?.product.id === Number(product) ? state.data : undefined;
  const load = useCallback(async () => {
    if (!permitted || !/^[1-9][0-9]*$/.test(product)) return;
    const request = ++sequence.current; setBusy(true); setError('');
    try { const next = await productReviewRequest<ProductReviewData>({ action: 'list', product_id: Number(product) }); if (owner.current === identity && selection.current === product && sequence.current === request) setState({ owner: identity, data: next }); }
    catch (e) { if (owner.current === identity && selection.current === product && sequence.current === request) { setState({ owner: identity }); setError(reviewError(e)); } }
    finally { if (owner.current === identity && selection.current === product && sequence.current === request) setBusy(false); }
  }, [identity, permitted, product]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    let active = true;
    if (admin && permitted) void productReviewRequest<{ items: typeof queue; total: number }>({ action: 'queue', offset, limit: 25 }).then(result => { if (active && owner.current === identity) { setQueue(result.items); setTotal(result.total); } }).catch(e => { if (active && owner.current === identity) { setQueue([]); setTotal(0); setError(reviewError(e)); } });
    return () => { active = false; };
  }, [admin, identity, offset, permitted]);
  const save = async (body: Record<string, unknown>) => {
    if (busy) return false;
    setBusy(true); setError(''); setNotice('');
    try { await productReviewRequest(body); if (owner.current === identity && selection.current === product) { setNotice('Review revision saved. Product catalogue values remain subject to their own review.'); await load(); } return true; }
    catch (e) { if (owner.current === identity) setError(reviewError(e)); return false; }
    finally { if (owner.current === identity) setBusy(false); }
  };
  if (authLoading) return <p role="status" className="p-8">{r('Loading product reviews…')}</p>;
  if (!permitted) return <section className="p-8"><h1 className="text-2xl">{r('Product reviews')}</h1><p className="my-4">{admin ? r('An administrator account is required.') : r('An approved business account is required.')}</p><Link to="/login" className="underline">Sign in</Link></section>;
  return <section className="mx-auto max-w-6xl space-y-5 px-4 py-8">
    <div className="flex flex-wrap justify-between gap-3"><h1 className="text-2xl">{admin ? r('Product and destination review administration') : r('Product and destination reviews')}</h1><Link className="text-sm underline" to={admin ? '/admin' : '/quotations'}>{r(admin ? 'Back to administration' : 'Back to quotations')}</Link></div>
    <p className="max-w-4xl text-sm text-ink-500">{r('These records describe staff review of source documents for a specific product version. Export, destination import and carrier acceptance require separate evidence. Missing or expired information remains UNKNOWN or NEEDS_REVIEW. A review record does not grant legal authorization or change catalogue descriptions.')}</p>
    {error && <p role="alert" className="border border-red-300 p-3 text-sm">{r(error)}</p>}{notice && <p role="status" className="border border-green-300 p-3 text-sm">{r(notice)}</p>}
    <form className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); void load(); }}><label className="text-sm">{r('Product ID')}<input className={input} type="number" min="1" step="1" required value={product} onChange={event => { setProduct(event.target.value); ++sequence.current; setState({ owner: identity }); setNotice(''); setBusy(false); }} /></label><button className={button} disabled={busy}>{r('Reload product reviews')}</button></form>
    {data && <><h2 className="break-words text-lg">{data.product.name}</h2><Link className="inline-block text-sm underline" to={`/products/${data.product.id}`}>{r('Product details')}</Link><p className="text-sm">JAN (catalogue): {data.product.jan || 'UNKNOWN'} · {data.product.category}</p>
      <div className="grid gap-4 md:grid-cols-2"><section className="space-y-3"><h3 className="font-medium">{r('Product facts')}</h3>{!data.reviews.some(row => row.kind === 'facts') && <p className="text-sm">{r('Product facts: UNKNOWN. Source documents have not been reviewed.')}</p>}{data.reviews.filter(row => row.kind === 'facts').map(row => <ReviewRecord key={row.id} record={row} admin={admin} />)}</section><section className="space-y-3"><h3 className="font-medium">{r('Destination and transport')}</h3>{!data.reviews.some(row => row.kind === 'clearance') && <p className="text-sm">{r('Export / import / carriage: UNKNOWN. No reviewed destination record.')}</p>}{data.reviews.filter(row => row.kind === 'clearance').map(row => <ReviewRecord key={row.id} record={row} admin={admin} />)}</section></div>
      {admin && <ReviewEditor key={data.product.id} data={data} busy={busy} onSave={save} />}
    </>}
    {admin && <section className="space-y-3 border-t border-line pt-5"><h2 className="text-lg">{r('Catalogue review queue')}</h2><p className="text-sm">Structural checks identify missing data; they do not verify document truth. {total} catalogue rows.</p><ul className="space-y-2 text-sm">{queue.map(item => <li key={item.id} className="break-words"><button className="text-left underline" onClick={() => { setProduct(String(item.id)); setState({ owner: identity }); }}>{item.id} · {item.name}</button><span className="ml-2">{item.blockers.join(' · ') || 'No structural blocker recorded; source truth still requires review.'}</span></li>)}</ul><div className="flex gap-4 text-sm"><button disabled={offset === 0} className="underline disabled:opacity-40" onClick={() => setOffset(Math.max(0, offset - 25))}>{r('Previous 25')}</button><button disabled={offset + 25 >= total} className="underline disabled:opacity-40" onClick={() => setOffset(offset + 25)}>Next 25</button></div></section>}
  </section>;
}

function ReviewRecord({ record, admin }: { record: ProductReviewRecord; admin: boolean }) {
  const {r} = useProductReviewCopy();
  return <article className="space-y-2 border border-line p-3 text-sm"><h4 className="font-medium">{record.kind} · revision {record.revision}{record.destination && ` · ${record.destination} · ${record.transport_mode}`} · {record.current ? r('Current source version') : 'NEEDS_REVIEW'}</h4><p>Checked: {time(record.checked_at)} · valid until: {time(record.valid_until)}</p>{record.kind === 'facts' ? <dl className="space-y-2">{reviewFields.map(field => { const fact = record.body[field] as FactValue | undefined; return <div key={field}><dt>{r(label(field))}: {fact?.status || 'UNKNOWN'}</dt><dd className="whitespace-pre-wrap break-words">{fact?.value || 'UNKNOWN'}{admin && fact?.evidence && <p>Private evidence: {fact.evidence}</p>}</dd></div>; })}</dl> : <dl className="space-y-2">{['export', 'import', 'carriage'].map(kind => <div key={kind}><dt>{r(kind)}: {String(record.body[`${kind}_status`] ?? 'UNKNOWN')}</dt>{admin && <dd className="whitespace-pre-wrap break-words">Private evidence: {String(record.body[`${kind}_evidence`] ?? 'UNKNOWN')}</dd>}</div>)}<div><dt>Carrier</dt><dd className="break-words">{String(record.body.carrier || 'UNKNOWN')}</dd></div></dl>}</article>;
}

function ReviewEditor({ data, busy, onSave }: { data: ProductReviewData; busy: boolean; onSave: (body: Record<string, unknown>) => Promise<boolean> }) {
  const {r} = useProductReviewCopy();
  const [kind, setKind] = useState('facts'); const [destination, setDestination] = useState(''); const [mode, setMode] = useState('');
  const requestKey = useRef(crypto.randomUUID());
  const current = data.reviews.find(row => row.kind === kind && row.destination === (kind === 'facts' ? '' : destination) && row.transport_mode === (kind === 'facts' ? '' : mode));
  const states = (name: string, title: string) => <label className="text-sm">{title}<select className={input} aria-label={title} name={name} defaultValue="UNKNOWN">{reviewStates.map(state => <option key={state} value={state}>{r(state)}</option>)}</select></label>;
  return <form className="space-y-4 border border-line p-4" onChange={() => { requestKey.current = crypto.randomUUID(); }} onSubmit={async event => {
    event.preventDefault(); const form = new FormData(event.currentTarget); const body: Record<string, unknown> = {};
    if (kind === 'facts') reviewFields.forEach(field => { body[field] = { status: form.get(`${field}_status`), value: String(form.get(`${field}_value`) ?? '').trim(), evidence: String(form.get(`${field}_evidence`) ?? '').trim() }; });
    else { ['export', 'import', 'carriage'].forEach(field => { body[`${field}_status`] = form.get(`${field}_status`); body[`${field}_evidence`] = String(form.get(`${field}_evidence`) ?? '').trim(); }); body.carrier = String(form.get('carrier') ?? '').trim(); }
    const checked = String(form.get('checked_at') ?? ''), expires = String(form.get('valid_until') ?? '');
    if (!checked || !expires) return;
    const saved = await onSave({ action: 'save', product_id: data.product.id, kind, destination: kind === 'facts' ? '' : destination, transport_mode: kind === 'facts' ? '' : mode, body, checked_at: new Date(checked).toISOString(), valid_until: new Date(expires).toISOString(), expected_revision: current?.revision ?? 0, request_key: requestKey.current });
    if (saved) requestKey.current = crypto.randomUUID();
  }}>
    <h3 className="font-medium">{r('Append an evidence review revision')}</h3><p className="text-sm">{r('Review the current revision above before saving. Evidence references are staff-only. VERIFIED means staff recorded supporting evidence; it is not a government or carrier authorization.')}</p>
    <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">{r('Review kind')}<select className={input} aria-label={r('Review kind')} value={kind} onChange={event => setKind(event.target.value)}><option value="facts">{r('Product facts')}</option><option value="clearance">{r('Destination and transport')}</option></select></label>{kind === 'clearance' && <><label className="text-sm">{r('Destination country code')}<input className={input} required pattern="[A-Z]{2}" maxLength={2} value={destination} onChange={event => setDestination(event.target.value.toUpperCase())} /></label><label className="text-sm">{r('Transport mode')}<select className={input} required aria-label={r('Transport mode')} value={mode} onChange={event => setMode(event.target.value)}><option value="">{r('Needs review')}</option><option value="air">Air</option><option value="sea">Sea</option><option value="courier">Courier</option></select></label></>}</div>
    <p className="text-sm">Expected revision: {current?.revision ?? 0}</p><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">{r('Review checked at')}<input className={input} type="datetime-local" name="checked_at" required /></label><label className="text-sm">{r('Review valid until')}<input className={input} type="datetime-local" name="valid_until" required /></label></div>
    <div key={kind} className="space-y-3">{(kind === 'facts' ? reviewFields : ['export', 'import', 'carriage']).map(field => <fieldset className="grid gap-3 border border-line p-3 sm:grid-cols-2" key={field}><legend className="px-1 text-sm">{r(label(field))}</legend>{states(`${field}_status`, `${r(label(field))} status`)}{kind === 'facts' && <label className="text-sm">{r(label(field))} value<input className={input} name={`${field}_value`} maxLength={3000} placeholder="UNKNOWN" /></label>}<label className="text-sm">{r(label(field))} private evidence<input className={input} name={`${field}_evidence`} maxLength={3000} placeholder={r('Document reference, source and scope')} /></label></fieldset>)}{kind === 'clearance' && <label className="block text-sm">{r('Reviewed carrier')}<input className={input} name="carrier" maxLength={200} /></label>}</div>
    <button className={button} disabled={busy}>{r('Save product review revision')}</button>
  </form>;
}
