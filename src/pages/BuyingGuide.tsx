import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buyingGuide } from '../content/buyingGuide';

export default function BuyingGuide() {
  const { i18n, t } = useTranslation();
  const copy = buyingGuide[i18n.language as keyof typeof buyingGuide] || buyingGuide.en;
  return <article className="mx-auto max-w-4xl px-4 sm:px-8 py-12 text-ink-900">
    <p className="text-xs tracking-widest text-ink-500">WELMES BUSINESS</p>
    <h1 className="mt-4 font-serif text-3xl sm:text-4xl">{copy.title}</h1>
    <p className="mt-6 leading-8 text-ink-700">{copy.intro}</p>
    <Link to="/register" className="inline-flex mt-6 px-6 py-3 bg-ink-900 text-white rounded-sm">{copy.action}</Link>
    {i18n.language==='en' && <section className="mt-10 border border-line bg-sunken p-6">
      <h2 className="font-serif text-2xl">Start with the products your business needs</h2>
      <p className="mt-4 text-sm leading-7 text-ink-700">Prepare product links or JAN codes, sizes, quantities and your destination country. You can ask an availability or shipping question before opening an account; business approval is needed to view wholesale prices and order.</p>
      <div className="mt-5 flex flex-wrap gap-5 text-sm underline"><Link to="/wholesale/skincare">Japanese skincare wholesale</Link><Link to="/wholesale/haircare">Japanese haircare wholesale</Link><Link to="/wholesale">Explore wholesale categories</Link><Link to="/support?wholesale=all">Prepare a product enquiry</Link></div>
    </section>}
    <div className="mt-12 space-y-8">{copy.faq.map(([question, answer]) => <section key={question}><h2 className="text-xl font-medium">{question}</h2><p className="mt-3 leading-8 text-ink-700">{answer}</p></section>)}</div>
    <nav className="mt-12 flex flex-wrap gap-5 border-t border-line pt-6 text-sm underline">
      <Link to="/brands">{t('brands.viewAll')}</Link><Link to="/products">{t('brands.browseCollection')}</Link><Link to="/support">{t('footer.support')}</Link><Link to="/terms">{t('footer.terms')}</Link><Link to="/privacy">{t('footer.privacy')}</Link>
    </nav>
  </article>;
}
