import { useTranslation } from 'react-i18next';
import { supplyConfirmationCopy } from '../content/supplyConfirmationCopy';
import { useBuyerSupport } from '../lib/buyerSupport';
import type { InquiryContext } from '../lib/buyerSupport';

/** A catalogue quantity is not a new physical-stock or lead-time representation. */
export default function SupplyConfirmationNotice({ context, onBeforeOpen }: { context?: InquiryContext; onBeforeOpen?: () => void }) {
  const { i18n } = useTranslation();
  const copy = supplyConfirmationCopy[i18n.language] || supplyConfirmationCopy.en;
  return <aside data-supply-confirmation className="my-4 border border-line bg-sunken p-3 text-xs leading-5 text-ink-500">
    <p>{copy.notice}</p>
    <button type="button" onClick={() => { onBeforeOpen?.(); useBuyerSupport.getState().show(context); }} className="mt-2 min-h-8 underline text-ink-900">{copy.action}</button>
  </aside>;
}
