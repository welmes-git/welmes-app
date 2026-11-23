import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCatalogFacets } from '../hooks/useCatalog';
import { useStore } from '../store/useStore';
import { brandEntries, brandInitial, brandMatches, brandPath } from '../lib/brands';
import { brandProfiles } from '../config/brandProfiles';
export default function BrandDirectory({ compact = false, onSelect }: { compact?: boolean; onSelect?: () => void }) {
  const { t, i18n } = useTranslation();
  const state = useCatalogFacets();
  const [search, setSearch] = useState('');
  const [initial, setInitial] = useState('');
  const [sort, setSort] = useState('name');
  const entries = useMemo(() => brandEntries(state.data?.brands || [], i18n.language), [state.data, i18n.language]);
  const initials = [...new Set(entries.map(b => brandInitial(b.displayName)))].sort();
  const activeInitial = initials.includes(initial) ? initial : '';
  const visible = entries.filter(b => brandMatches(b, search) && (!activeInitial || brandInitial(b.displayName) === activeInitial));
  if (sort === 'count') visible.sort((a,b) => b.count-a.count || a.displayName.localeCompare(b.displayName, i18n.language));
  const retry = () => useStore.getState().invalidateCatalog();
  return <section aria-label={t('brands.directory')} className={compact ? 'p-4' : ''}>
    <div className="flex flex-wrap gap-3 mb-4">
      <input autoFocus={compact} type="search" aria-label={t('brands.search')} placeholder={t('brands.search')} value={search} onChange={e => setSearch(e.target.value)} className="min-w-0 flex-1 h-10 rounded-sm border border-line-control px-3 text-[14px]" />
      {!compact && <select aria-label={t('brands.sort')} value={sort} onChange={e => setSort(e.target.value)} className="h-10 rounded-sm border border-line-control px-3 text-[14px]"><option value="name">{t('brands.nameOrder')}</option><option value="count">{t('brands.countOrder')}</option></select>}
    </div>
    {!compact && <div className="flex flex-wrap gap-2 mb-6" aria-label={t('brands.index')}>
      {['',...initials].map(letter => <button key={letter} aria-pressed={activeInitial === letter} onClick={() => setInitial(letter)} className={`min-w-9 h-9 px-3 border rounded-sm text-sm ${activeInitial === letter ? 'bg-ink-900 text-white border-ink-900' : 'border-line text-ink-700'}`}>{letter === '#' ? t('brands.other') : letter || t('brands.all')}</button>)}
    </div>}
    {state.loading ? <p role="status" className="py-8 text-center text-ink-500">{t('brands.loading')}</p> : state.error ? <div role="alert" className="py-8 text-center"><p>{t('brands.error')}</p><button className="mt-3 underline" onClick={retry}>{t('brands.retry')}</button></div> : !entries.length ? <p className="py-8 text-center text-ink-500">{t('brands.empty')}</p> : !visible.length ? <div className="py-8 text-center text-ink-500"><p>{t('brands.noResults')}</p><button className="mt-3 underline" onClick={() => {setSearch('');setInitial('');}}>{t('brands.clear')}</button></div> : <>
      {!compact && <p className="mb-4 text-sm text-ink-500">{t('brands.brandCount', {count: visible.length})}</p>}
      <div className={compact ? 'max-h-[min(50vh,360px)] overflow-y-auto divide-y divide-line' : 'grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}>
        {visible.map(brand => <Link key={brand.key} to={brandPath(brand.name)} onClick={onSelect} className={compact ? 'flex justify-between gap-3 py-3 text-sm hover:bg-sunken' : 'flex items-center justify-between gap-4 border border-line rounded-sm p-5 hover:bg-sunken transition-colors'}>
          <span className="min-w-0 flex items-center gap-4">{!compact && brandProfiles[brand.key]?.logo && <img src={brandProfiles[brand.key].logo} alt="" className="h-12 w-12 object-contain" />}<span className="break-words font-medium text-ink-900">{brand.displayName}{!compact && brand.displayName !== brand.name && <span lang="ja" className="mt-1 block text-xs font-normal text-ink-500">{brand.name}</span>}</span></span>
          <span className="shrink-0 text-xs text-ink-500">{brand.count ? t('brands.productCount', {count: brand.count}) : t('brands.comingSoon')} →</span>
        </Link>)}
      </div>
    </>}
    {compact && <Link to="/brands" onClick={onSelect} className="block mt-4 pt-4 border-t border-line text-sm font-medium text-ink-900">{t('brands.viewAll')} →</Link>}
  </section>;
}
