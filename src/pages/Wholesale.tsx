import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getWholesalePage, WHOLESALE_CATEGORIES } from '../lib/wholesale';
import { SkincarePilotReferences } from '../components/BuyerProductDetails';

/** Stable, public buying guides remain useful when the live catalogue is unavailable. */
export default function Wholesale() {
  const { category: slug } = useParams();
  const { i18n, t } = useTranslation();
  const path = slug ? `/wholesale/${slug}` : '/wholesale';
  const page = getWholesalePage(path, i18n.language);
  const hub = getWholesalePage('/wholesale', i18n.language)!;
  if (!page) return <div className="page-container py-16"><h1 className="font-serif text-3xl">404</h1><Link to="/wholesale" className="mt-6 inline-flex underline">{hub.copy.hubTitle}</Link></div>;
  const related = WHOLESALE_CATEGORIES.filter(category => category.slug !== page.category?.slug);
  const categoryNavigation = <section className="mt-12">
    <h2 className="font-serif text-2xl">{page.copy.relatedTitle}</h2>
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {related.map(category => {
        const target = getWholesalePage(`/wholesale/${category.slug}`, page.locale)!;
        return <Link key={category.slug} to={target.path} className="group overflow-hidden rounded-sm border border-line transition-colors hover:bg-sunken">
          <img src={category.image} width="700" height="500" alt="" loading="lazy" className="aspect-[1.8/1] w-full bg-sunken object-cover" />
          <div className="p-5"><h3 className="text-lg font-medium leading-7 group-hover:underline">{target.title}</h3>{!page.category && <p className="mt-3 text-sm leading-6 text-ink-500">{target.intro}</p>}</div>
        </Link>;
      })}
    </div>
  </section>;
  return <article lang={page.locale} className="mx-auto max-w-6xl px-4 py-10 text-ink-900 sm:px-8 sm:py-14">
    <nav aria-label={t('common.home')} className="mb-7 flex flex-wrap gap-2 text-xs leading-6 text-ink-500">
      <Link to="/" className="hover:underline">WELMES</Link><span aria-hidden="true">/</span>
      {page.category ? <><Link to="/wholesale" className="hover:underline">{page.copy.nav}</Link><span aria-hidden="true">/</span><span>{t(`categoryMenu.${page.category.menuKey}`)}</span></> : <span>{page.copy.nav}</span>}
    </nav>
    <div className={page.category ? 'grid gap-8 md:grid-cols-[1.5fr_1fr] md:items-center' : 'max-w-3xl'}>
      <div>
        <p className="text-xs tracking-widest text-ink-500">WELMES BUSINESS</p>
        <h1 className="mt-4 font-serif text-3xl leading-tight sm:text-4xl">{page.title}</h1>
        <p className="mt-6 text-sm leading-7 text-ink-700 sm:text-base sm:leading-8">{page.intro}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link to={page.catalogPath} className="inline-flex min-h-11 items-center rounded-sm bg-ink-900 px-5 py-3 text-sm text-white hover:bg-ink-700">{page.copy.browseCatalog}</Link>
          {page.intent && <Link to={page.intent.enquiry} className="inline-flex min-h-11 items-center rounded-sm border border-ink-900 px-5 py-3 text-sm hover:bg-sunken">Ask about availability & shipping</Link>}
          <Link to="/buying-guide" className="inline-flex min-h-11 items-center rounded-sm border border-line-control px-5 py-3 text-sm hover:bg-sunken">{page.copy.nav}</Link>
        </div>
      </div>
      {page.category && <img src={page.category.image} width="700" height="500" alt={t(`categoryMenu.${page.category.menuKey}`)} className="aspect-[1.4/1] w-full rounded-sm bg-sunken object-cover" />}
    </div>

    {page.intent && <section id="prepare-your-buying-list" className="mt-10 scroll-mt-28 border border-line bg-sunken p-6 sm:p-8">
      <h2 className="font-serif text-2xl">Prepare a buying list we can review</h2>
      <p className="mt-4 max-w-3xl text-sm leading-7 text-ink-700">{page.intent.guidance}</p>
      <dl className="mt-6 grid gap-5 text-sm leading-6 sm:grid-cols-3">
        <div><dt className="font-medium">Exact products</dt><dd className="mt-2 text-ink-700">Product links or JAN codes, sizes and variants.</dd></div>
        <div><dt className="font-medium">Your quantities</dt><dd className="mt-2 text-ink-700">Units or packs needed for each item. Available order sets vary by product.</dd></div>
        <div><dt className="font-medium">Delivery destination</dt><dd className="mt-2 text-ink-700">Country and preferred timing so shipping can be reviewed.</dd></div>
      </dl>
      {!!page.intent.groups.length && <div className="mt-6 flex flex-wrap gap-3">{page.intent.groups.map(([label, category]) => <Link className="rounded-sm border border-line-control bg-white px-4 py-3 text-sm hover:underline" key={category} to={`/products?category=${encodeURIComponent(category)}`}>{label} →</Link>)}</div>}
      <div className="mt-7 flex flex-wrap items-center gap-4"><Link to={page.intent.enquiry} className="inline-flex min-h-11 items-center rounded-sm bg-ink-900 px-5 py-3 text-sm text-white hover:bg-ink-700">Prepare an enquiry</Link><p className="text-xs leading-6 text-ink-500">No account needed to ask a question. Business approval is required for wholesale prices and ordering.</p></div>
    </section>}

    {page.checklist.length > 0 && <section id="buying-checklist" className="mt-12 scroll-mt-28 border-y border-line py-8">
      <h2 className="font-serif text-2xl">{page.copy.checklistTitle}</h2>
      <ul className="mt-5 grid gap-4 text-sm leading-7 text-ink-700 md:grid-cols-3">{page.checklist.map(check => <li key={check} className="rounded-sm bg-sunken p-5">{check}</li>)}</ul>
    </section>}

    {!page.category && categoryNavigation}
    {page.locale==='en' && page.category?.slug==='skincare' && <SkincarePilotReferences />}

    <section id="how-to-buy" className="mt-12 scroll-mt-28 rounded-sm bg-sunken p-6 sm:p-8">
      <h2 className="font-serif text-2xl">{page.copy.stepsTitle}</h2>
      <ol className="mt-6 grid gap-6 text-sm leading-7 text-ink-700 md:grid-cols-3">{page.copy.steps.map((step, index) => <li key={step}><span aria-hidden="true" className="mb-3 flex size-8 items-center justify-center rounded-full border border-line-control text-ink-900">{index + 1}</span>{step}</li>)}</ol>
      <div className="mt-7 flex flex-wrap items-center gap-5 text-sm"><Link to="/register" className="inline-flex min-h-11 items-center rounded-sm bg-ink-900 px-5 py-3 text-white hover:bg-ink-700">{page.register}</Link><Link to="/support" className="underline">{page.copy.support}</Link></div>
    </section>

    <section id="buyer-questions" className="mt-12 max-w-4xl scroll-mt-28">
      <h2 className="font-serif text-2xl">{page.copy.faqTitle}</h2>
      <div className="mt-6 space-y-7">{page.faq.map(([question, answer], index) => <section id={`buyer-question-${index + 1}`} key={question} className="scroll-mt-28"><h3 className="text-base font-medium leading-7">{question}</h3><p className="mt-2 text-sm leading-7 text-ink-700">{answer}</p></section>)}</div>
    </section>
    {page.category && categoryNavigation}
    <nav className="mt-12 flex flex-wrap gap-5 border-t border-line pt-6 text-sm underline">
      <Link to="/brands">{t('brands.viewAll')}</Link><Link to="/buying-guide">{page.guideTitle}</Link><Link to="/support">{page.copy.support}</Link>
    </nav>
  </article>;
}
