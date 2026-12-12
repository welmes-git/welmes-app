import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { affiliateIntakeCopy } from '../content/affiliateIntake';

export default function PublicBuyerInvite() {
  const { i18n, t } = useTranslation();
  const copy = affiliateIntakeCopy(i18n.language);
  const [result, setResult] = useState('');
  async function share() {
    const url = new URL('/register', window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setResult(t('productDetail.shareLink'));
    } catch {
      setResult(url);
    }
  }
  return <section lang={copy.language} className="my-6 max-w-2xl border border-line p-5 text-sm">
    <h2 className="text-lg font-semibold">{copy.invite}</h2>
    <p className="my-3 leading-6 text-ink-700">{copy.publicInfo}</p>
    <div className="flex flex-wrap items-center gap-4">
      <button type="button" className="min-h-11 bg-ink-900 px-4 text-white" onClick={share}>{copy.copy}</button>
      <Link to="/products" className="underline">{t('home.browseProducts')}</Link>
      <Link to="/partners/apply" className="underline">{copy.apply}</Link>
    </div>
    {result && <p role="status" className="mt-3 select-all break-all">{result}</p>}
  </section>;
}
