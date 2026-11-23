import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function PublicRouteRecovery() {
  const { t } = useTranslation();
  return <section data-public-route-error role="alert" className="mx-auto max-w-2xl px-4 py-16">
    <h1 className="font-serif text-2xl">{t('common.error')}</h1>
    <div className="mt-5 flex flex-wrap gap-5 text-sm">
      <button type="button" className="underline" onClick={() => window.location.reload()}>{t('brands.retry')}</button>
      <Link className="underline" to="/products">{t('common.search')}</Link>
      <Link className="underline" to="/">{t('common.backToHome')}</Link>
    </div>
  </section>;
}
