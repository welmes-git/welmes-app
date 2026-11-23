import { useTranslation } from 'react-i18next';
import BrandDirectory from '../components/BrandDirectory';
export default function Brands() {
 const {t}=useTranslation();
 return <div className="mx-auto max-w-7xl px-4 sm:px-8 py-10 sm:py-14"><div className="border-b border-line pb-8 mb-8"><p className="text-xs tracking-[.2em] text-ink-500 mb-3">WELMES BUSINESS</p><h1 className="font-serif text-3xl sm:text-4xl text-ink-900">{t('brands.title')}</h1><p className="mt-4 text-sm text-ink-500">{t('brands.subtitle')}</p></div><BrandDirectory /></div>;
}
