import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe2, ArrowUpRight, Search, Info, Check, ChevronDown } from 'lucide-react';
import { useMarketRanking } from '../hooks/useMarketRanking';
import { useProductsByIds } from '../hooks/useCatalog';
import { marketFlag, marketName, readRankingQuery, RANKING_MARKETS } from '../lib/marketRanking';
import { categoryTranslationKey } from '../lib/searchTaxonomy';
import ProductCard from './ProductCard';
import ProductGridSkeleton from './ProductGridSkeleton';

export default function MarketRanking() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { query, valid } = readRankingQuery(params);
  // Market research selection, independent from paid-buyer rankings.
  const curated = valid && query.country === 'KR';
  const ranking = useMarketRanking(query, valid && !curated);
  const snapshot = ranking.data;
  const products = useProductsByIds(curated ? [3810, 5988, 3811, 5842, 5414, 5456, 5866, 5867, 206, 167, 3293, 3088, 5820, 3987] : snapshot?.status === 'ready' ? snapshot.items.map(item => item.id) : []);
  const byId = new Map(products.data?.map(product => [product.id, product]));
  const [countrySearch, setCountrySearch] = useState('');
  const [mobileMarketsOpen, setMobileMarketsOpen] = useState(false);
  const mobileMarketsButton = useRef<HTMLButtonElement>(null);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key,value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };
  const reset = () => setParams({ sort: 'popular', country: 'GLOBAL', days: '30' });
  const countryLabel = (code: string) => code === 'GLOBAL' ? t('ranking.global') : marketName(code,i18n.language);
  const availableCountries = snapshot?.countries ?? [...RANKING_MARKETS];
  const countries = [...RANKING_MARKETS.filter(code => availableCountries.includes(code)), ...availableCountries.filter(code => !RANKING_MARKETS.some(market => market === code)).sort()];
  const matches = countries.filter(code => `${countryLabel(code)} ${code}`.toLocaleLowerCase(i18n.language).includes(countrySearch.toLocaleLowerCase(i18n.language)));
  const catalogue = new URLSearchParams(params); catalogue.set('sort','recent');
  for (const key of ['country','days','page']) catalogue.delete(key);
  const control = 'min-h-11 w-full rounded-sm border border-line-control bg-white px-3 py-2 text-sm text-ink-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-900';
  const grid = 'grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5';
  const selectCountry = (code: string) => {
    update('country', code);
    if (mobileMarketsOpen && mobileMarketsButton.current?.getClientRects().length) mobileMarketsButton.current.focus();
    setMobileMarketsOpen(false);
    setCountrySearch('');
  };
  const marketButton = (code: string) => (
    <button
      key={code}
      type="button"
      data-ranking-country={code}
      aria-label={countryLabel(code)}
      aria-pressed={query.country === code}
      onClick={() => selectCountry(code)}
      className={`flex min-h-11 w-full min-w-0 items-center gap-3 rounded-sm px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-900 ${query.country === code ? 'bg-ink-900 font-medium text-white' : 'text-ink-700 hover:bg-sunken'}`}
    >
      <span aria-hidden="true" className="shrink-0 text-base">{marketFlag(code)}</span>
      <span className="min-w-0 flex-1 break-words">{countryLabel(code)}</span>
      {query.country === code ? <Check size={15} className="shrink-0" aria-hidden="true" /> : <span aria-hidden="true" className="shrink-0 text-[10px] tracking-wide opacity-60">{code === 'GLOBAL' ? '' : code}</span>}
    </button>
  );
  const curatedProducts = (products.data ?? []).filter(product => {
    const term = query.search.trim().toLocaleLowerCase();
    const text = [product.name, product.nameEn, product.brand, product.jan, ...Object.values(product.nameI18n ?? {})].filter(Boolean).join(' ').toLocaleLowerCase();
    return (!query.category || product.category === query.category) && (!term || text.includes(term)) && (!query.brands.length || query.brands.includes(product.brand));
  });
  const empty = snapshot && snapshot.status !== 'ready';
  const missingProducts = snapshot?.status === 'ready' && !products.loading && snapshot.items.some(item => !byId.has(item.id));
  return <div className="min-h-screen bg-white text-ink-700">
    <div className="page-container pb-16 pt-6 md:pt-10">
      <section className="border-b border-line-control pb-7">
        <p className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em]"><Globe2 size={16} aria-hidden="true" />WELMES · {t('ranking.eyebrow')}</p>
        <h1 className="max-w-3xl font-serif text-3xl font-normal leading-tight md:text-[42px]">{t('ranking.title')}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-500">{t(curated ? 'ranking.marketPicksBasis' : 'ranking.intro')}</p>
        <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
          <button type="button" onClick={() => update('country','GLOBAL')} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ink-700 px-4" aria-pressed={query.country === 'GLOBAL'}><Globe2 size={16} aria-hidden="true" />{t('ranking.global')}</button>
          <Link className="inline-flex min-h-11 items-center gap-1 underline underline-offset-4" to={`/products?${catalogue}`}>{t('ranking.browse')}<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </section>
      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <aside aria-label={t('ranking.market')} className="min-w-0 shrink-0 rounded-sm border border-line-control lg:sticky lg:top-[128px] lg:flex lg:max-h-[calc(100dvh-152px)] lg:w-[232px] lg:flex-col lg:border-0">
          <h2 className="hidden pb-4 text-sm font-medium lg:block">{t('ranking.market')}</h2>
          <button
            type="button"
            aria-expanded={mobileMarketsOpen}
            ref={mobileMarketsButton}
            aria-controls="ranking-markets"
            onClick={() => setMobileMarketsOpen(open => !open)}
            className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink-900 lg:hidden"
          >
            <span aria-hidden="true" className="text-lg">{marketFlag(query.country)}</span>
            <span className="min-w-0 flex-1"><span className="mb-1 block text-xs text-ink-500">{t('ranking.market')}</span><span className="font-medium">{countryLabel(query.country)}</span></span>
            <ChevronDown aria-hidden="true" size={18} className={`shrink-0 transition-transform ${mobileMarketsOpen ? 'rotate-180' : ''}`} />
          </button>
          <div id="ranking-markets" className={`${mobileMarketsOpen ? 'flex' : 'hidden'} min-h-0 flex-col border-t border-line-control px-3 pb-3 pt-3 lg:flex lg:border-0 lg:p-0`}>
            <label className="relative mb-3 block shrink-0"><Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5" /><input className={`${control} pl-9`} value={countrySearch} onChange={event => setCountrySearch(event.target.value)} placeholder={t('ranking.searchCountry')} aria-label={t('ranking.searchCountry')} maxLength={100} type="search" /></label>
            <nav aria-label={t('ranking.market')} className="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-lg:max-h-72">
              <div className="mb-2 border-b border-line-control pb-2">{marketButton('GLOBAL')}</div>
              <div className="grid grid-cols-2 gap-1 lg:grid-cols-1">{matches.map(marketButton)}</div>
              {countrySearch && !matches.length && <p className="px-3 py-4 text-sm text-ink-500" role="status">{t('ranking.noCountries')}</p>}
            </nav>
          </div>
          <p className="hidden border-t border-line-control pt-4 text-xs leading-5 text-ink-500 lg:mt-4 lg:block">{t('ranking.independentLanguage')}</p>
        </aside>
        <div className="min-w-0 flex-1">
          <section aria-label={t('ranking.filters')} className="mb-6 grid gap-4 border-b border-line-control pb-5 sm:grid-cols-2">
            <div><label htmlFor="ranking-category" className="mb-2 block text-sm font-medium">{t('products.category')}</label>
              <select id="ranking-category" className={control} value={query.category} onChange={event => update('category',event.target.value)}>
                <option value="">{t('products.allProducts')}</option>
                {[...new Set([...(query.category ? [query.category] : []),...(curated ? (products.data ?? []).map(product => product.category).filter(Boolean) : snapshot?.categories ?? [])])].map(category => <option key={category} value={category}>{categoryTranslationKey(category) ? t(categoryTranslationKey(category)!) : category}</option>)}
              </select>
            </div>
            {!curated && <div><label htmlFor="ranking-days" className="mb-2 block text-sm font-medium">{t('ranking.period')}</label>
              <select id="ranking-days" className={control} value={query.days} onChange={event => update('days',event.target.value)}><option value="7">{t('ranking.days7')}</option><option value="30">{t('ranking.days30')}</option></select>
            </div>}
          </section>
      {(query.search || query.brands.length > 0) && <p className="mb-4 break-words text-sm">{t('ranking.filtered', { value: [query.search,...query.brands].filter(Boolean).join(' · ') })}</p>}
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl">{valid ? countryLabel(query.country) : t('ranking.market')} · {t(curated ? 'ranking.marketPicks' : 'ranking.metric')}</h2>
        {snapshot?.generatedAt && snapshot.until && <p className="text-xs leading-5 text-ink-500">{t('ranking.updated', { date: new Intl.DateTimeFormat(i18n.language,{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(new Date(snapshot.generatedAt)) })} UTC<br />{t('ranking.through', { date: new Intl.DateTimeFormat(i18n.language,{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(new Date(snapshot.until)) })} UTC</p>}
      </div>
      {curated && <p className="mb-5 text-sm leading-6 text-ink-500">{t('ranking.marketPicksBasis')}</p>}
      <div aria-live="polite" aria-busy={ranking.loading || products.loading}>
        {!valid ? <div role="alert" className="rounded-sm border border-line-control p-6"><p>{t('ranking.invalid')}</p><button className="mt-3 min-h-11 underline" onClick={reset}>{t('ranking.reset')}</button></div>
        : (!curated && ranking.error) || products.error || missingProducts ? <div role="alert" className="rounded-sm border border-line-control p-6"><p>{t('ranking.error')}</p><button className="mt-3 min-h-11 underline" onClick={() => { ranking.retry?.(); products.retry?.(); }}>{t('home.retryProducts')}</button></div>
        : (!curated && ranking.loading) || products.loading ? <ProductGridSkeleton count={6} className={grid} />
        : curated ? (query.page > 1 || !curatedProducts.length ? <div className="py-12 text-center"><p>{t('products.noResults')}</p></div> : <div className={grid}>{curatedProducts.map(product => <article key={product.id} data-ranking-product={product.id}><ProductCard product={product} /></article>)}</div>)
        : empty ? <div className="rounded-sm border border-line-control bg-canvas px-5 py-10 text-center md:py-14">
          <Globe2 className="mx-auto mb-4 text-ink-500" size={28} strokeWidth={1} aria-hidden="true" />
          <h3 className="font-serif text-2xl">{t(`ranking.${snapshot.status === 'insufficient' ? 'insufficient' : 'unavailable'}`)}</h3>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-ink-500">{t(snapshot.status === 'insufficient' ? 'ranking.insufficientBody' : 'ranking.unavailableBody')}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-4">
            {query.country !== 'GLOBAL' && <button onClick={() => update('country','GLOBAL')} className="min-h-11 underline underline-offset-4">{t('ranking.viewGlobal')}</button>}
            <Link to={`/products?${catalogue}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{t('ranking.browse')}</Link>
          </div>
        </div>
        : snapshot?.total === 0 || (snapshot && !snapshot.items.length) ? <div className="py-12 text-center"><p>{t('products.noResults')}</p><button className="mt-3 min-h-11 underline" onClick={() => { const next = new URLSearchParams(params); for(const key of ['category','brand','search','page']) next.delete(key); setParams(next); }}>{t('products.clearFilters')}</button></div>
        : <div className={grid}>{snapshot?.items.map(item => {
          const product = byId.get(item.id); if (!product) return null;
          return <article key={item.id} data-ranking-product={product.id}>
            <div className={`mb-3 flex min-h-8 items-center justify-between border-b pb-2 ${item.rank <= 3 ? 'border-ink-700 text-ink-900' : 'border-line-control text-ink-500'}`}><span className="text-lg font-medium tabular-nums">{t('ranking.rank', { rank: item.rank })}</span><span className="text-xs">{product.category && (categoryTranslationKey(product.category) ? t(categoryTranslationKey(product.category)!) : product.category)}</span></div>
            <ProductCard product={product} />
          </article>;
        })}</div>}
      </div>
      {snapshot?.status === 'ready' && snapshot.total > snapshot.pageSize && <nav aria-label={t('ranking.pagination')} className="mt-8 flex items-center justify-center gap-4 text-sm">
        <button className="min-h-11 rounded-sm border border-line-control px-4 disabled:opacity-40" disabled={query.page === 1} onClick={() => update('page',String(query.page-1))}>{t('ranking.previous')}</button>
        <span>{query.page} / {Math.ceil(snapshot.total/snapshot.pageSize)}</span>
        <button className="min-h-11 rounded-sm border border-line-control px-4 disabled:opacity-40" disabled={query.page >= Math.ceil(snapshot.total/snapshot.pageSize)} onClick={() => update('page',String(query.page+1))}>{t('ranking.next')}</button>
      </nav>}
      {!curated && <details className="mt-8 border-t border-line-control pt-5 text-sm leading-6">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2"><Info size={16} aria-hidden="true" />{t('ranking.methodTitle')}</summary>
        <p className="mt-3 max-w-3xl text-ink-500">{t('ranking.method')}</p>
        <p className="mt-2 max-w-3xl text-ink-500">{t('ranking.coverage')}</p>
      </details>}
        </div>
      </div>
    </div>
  </div>;
}
