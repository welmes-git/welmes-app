import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { productReviewRequest, reviewError } from '../lib/productReviews';
import { useProductReviewCopy } from '../lib/productReviewCopy';
import type { QuotationReview } from '../lib/productReviews';

export default function QuotationProductReview({ quotationId, status, admin, productIds }: { quotationId: string; status: string; admin: boolean; productIds: number[] }) {
  const {r} = useProductReviewCopy();
  const identity = useStore(state => state.currentUser?.id);
  const owner = useRef({ identity, quotationId });
  const sequence = useRef(0);
  const [state, setState] = useState<{ owner?: string; quotationId?: string; review?: QuotationReview }>({});
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [mode, setMode] = useState(''); const [carrier, setCarrier] = useState('');
  const review = state.owner === identity && state.quotationId === quotationId ? state.review : undefined;
  const current = () => owner.current.identity === identity && owner.current.quotationId === quotationId;
  useEffect(() => { owner.current = { identity, quotationId }; }, [identity, quotationId]);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    const valid = () => owner.current.identity === identity && owner.current.quotationId === quotationId && request === sequence.current;
    try { const result = await productReviewRequest<QuotationReview>({ action: 'quotation', quotation_id: quotationId }); if (valid()) { setState({ owner: identity, quotationId, review: result }); setError(''); } }
    catch (e) { if (valid()) { setState({ owner: identity, quotationId }); setError(reviewError(e)); } }
  }, [identity, quotationId]);
  useEffect(() => {
    const requests = sequence;
    const timer = window.setTimeout(() => void load(), 0);
    return () => { window.clearTimeout(timer); ++requests.current; };
  }, [load, status]);
  return <section className="space-y-2 border border-line p-3 text-sm"><h4 className="font-medium">{r('Product and destination evidence')}</h4>{error && <p role="alert">{r(error)}</p>}<p role="status">{r(review?.state ?? 'Loading review records…')}</p>{review?.snapshot && <><p>{review.snapshot.transport_mode} · {review.snapshot.carrier}</p>{review.snapshot.records.map(record => <p key={record.id}>{r('Product')} {record.product_id} · {record.destination} · {r('revision')} {record.revision} · {r('valid until:')} {new Date(record.valid_until).toLocaleString()}</p>)}</>}<p>{r('Unlinked records require staff review. Evidence is separate from supply, freight and accepted commercial conditions.')}</p><div className="flex flex-wrap gap-3">{[...new Set(productIds)].map(id => <Link className="underline" key={id} to={`${admin ? '/admin/product-reviews' : '/product-reviews'}?product=${id}`}>{r('Review product {id}',{id})}</Link>)}</div>
    {admin && status === 'draft' && <form className="grid gap-3 sm:grid-cols-3" onSubmit={async event => { event.preventDefault(); if (busy || !review) return; setBusy(true); setError(''); try { await productReviewRequest({ action: 'bind_quotation', quotation_id: quotationId, expected_bundle_id: review.bundle_id ?? null, transport_mode: mode, carrier }); await load(); } catch (e) { if (current()) setError(reviewError(e)); } finally { if (current()) setBusy(false); } }}><label>{r('Review transport mode')}<select className="mt-1 w-full min-w-0 border border-line p-2" required aria-label={r('Review transport mode')} value={mode} onChange={event => setMode(event.target.value)}><option value="">{r('Needs review')}</option><option value="air">{r('Air')}</option><option value="sea">{r('Sea')}</option><option value="courier">{r('Courier')}</option></select></label><label>{r('Review carrier')}<input className="mt-1 w-full min-w-0 border border-line p-2" required minLength={2} maxLength={200} value={carrier} onChange={event => setCarrier(event.target.value)} /></label><button disabled={busy || !review} className="self-end border border-line p-2 disabled:opacity-40">{r('Attach reviewed product versions')}</button></form>}
    <button type="button" className="underline" disabled={busy} onClick={() => void load()}>{r('Refresh product evidence')}</button>
  </section>;
}
