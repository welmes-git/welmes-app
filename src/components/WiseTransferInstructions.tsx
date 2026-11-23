import { CheckCircle2, Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BANK_ACCOUNT } from '../config/bankAccounts';
import { localePath } from '../lib/localeRouting';

const accountRows = [
  ['bankLabel', BANK_ACCOUNT.bankName],
  ['bankCodeLabel', BANK_ACCOUNT.bankCode],
  ['branchLabel', BANK_ACCOUNT.branchName],
  ['branchCodeLabel', BANK_ACCOUNT.branchCode],
  ['accountTypeLabel', BANK_ACCOUNT.accountType],
  ['accountNameLabel', BANK_ACCOUNT.accountName],
  ['accountNoLabel', BANK_ACCOUNT.accountNumber],
] as const;

export default function WiseTransferInstructions({ orderPlaced, copiedField, onCopy }: {
  orderPlaced?: boolean;
  copiedField: string | null;
  onCopy: (value: string, field: string) => void;
}) {
  const { t, i18n } = useTranslation();
  return (
    <section className="rounded-lg border border-line bg-white p-3 space-y-2 text-[12px] text-ink-500">
      <h4 className="font-semibold text-ink-900">{t('checkout.wise.title')}</h4>
      <p>{t('checkout.wise.instructions')}</p>
      <dl className="space-y-1.5 border-t border-line pt-2">
        {accountRows.map(([field, value]) => {
          const label = t(`checkout.${field}`);
          return (
            <div key={field} className="grid grid-cols-[minmax(5.5rem,1fr)_minmax(0,2fr)] items-center gap-2">
              <dt>{label}</dt>
              <dd className="flex items-center justify-between gap-2">
                <span className="min-w-0 font-semibold text-ink-900 whitespace-pre-wrap [overflow-wrap:anywhere]">{value}</span>
                <button
                  type="button"
                  onClick={() => onCopy(value, field)}
                  className="shrink-0 p-1 text-ink-500 hover:text-ink-900"
                  aria-label={`${t('common.copy')} · ${label}`}
                >
                  {copiedField === field ? <CheckCircle2 size={13} className="text-signal-ok" /> : <Copy size={13} />}
                </button>
              </dd>
            </div>
          );
        })}
      </dl>
      <p>{t(orderPlaced ? 'checkout.wise.afterTransfer' : 'checkout.wise.beforeOrder')}</p>
      {orderPlaced && (
        <Link to={localePath('/support', i18n.language)} target="_blank" rel="noopener" className="inline-block font-medium text-ink-900 underline">
          {t('nav.support')}
        </Link>
      )}
    </section>
  );
}
