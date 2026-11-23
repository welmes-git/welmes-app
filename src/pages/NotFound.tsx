import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { recoveryCopy } from '../content/recoveryCopy';
import { localePath } from '../lib/localeRouting';

export default function NotFound() {
  const { t, i18n } = useTranslation();
  const copy = recoveryCopy[i18n.language] || recoveryCopy.en;
  useEffect(() => {
    const previousTitle = document.title;
    const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previousRobots = robots?.content;
    const tag = robots || document.createElement('meta');
    tag.name = 'robots'; tag.content = 'noindex,follow';
    if (!robots) document.head.append(tag);
    document.title = `${copy.title} | WELMES`;
    return () => {
      document.title = previousTitle;
      if (!robots) tag.remove();
      else robots.content = previousRobots || '';
    };
  }, [copy.title]);
  return <div className="page-container py-20 text-center max-w-2xl">
    <p className="text-xs tracking-[.2em] text-ink-500">WELMES / 404</p>
    <h1 className="mt-4 font-serif text-3xl">{copy.title}</h1>
    <p className="mt-5 text-sm text-ink-500">{copy.description}</p>
    <div className="mt-8 flex flex-wrap justify-center gap-4 text-sm">
      <a className="bg-ink-900 text-white px-5 py-3" href={localePath('/products', i18n.language)}>{t('common.search')}</a>
      <a className="border border-line px-5 py-3" href={localePath('/', i18n.language)}>{t('common.backToHome')}</a>
    </div>
  </div>;
}
