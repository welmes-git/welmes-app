import { brandDisplayName } from '../lib/brandDisplay';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface Collection { id: string; name: string; website: string }

export default function BrandCollections({ collections, showPending = true }: { collections: Collection[]; showPending?: boolean }) {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const selected = collections.find(item => item.id === params.get('series'));
  const select = (id?: string) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (id) next.set('series', id); else next.delete('series');
    setParams(next, { preventScrollReset: true });
  };
  return <section aria-label={t('brands.series.title')} className="my-8 sm:my-10">
    <h2 className="font-serif text-2xl sm:text-3xl">{t('brands.series.title')}</h2>
    <p className="mt-3 text-sm leading-6 text-ink-500">{t('brands.series.intro')}</p>
    <div className="mt-5 flex flex-wrap gap-2">
      {[{ id: '', name: t('brands.series.all') }, ...collections].map(item => {
        const active = item.id === (selected?.id || '');
        return <button key={item.id} type="button" aria-pressed={active} onClick={() => select(item.id)}
          className={`min-h-11 max-w-full rounded-sm border px-4 py-3 text-left text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${active ? 'border-ink-900 bg-ink-900 text-white' : 'border-line bg-white text-ink-700 hover:border-ink-900'}`}>
          {i18n.language === 'fil' ? ({
            'series-2': 'THE TOKYO FAIRY Facial Mask',
            'series-6': 'HIFU Body Slimming & Face Line',
            'series-10': 'NMN Supplement Series',
            'series-11': 'Other Supplement Series',
          } as Record<string, string>)[item.id] || brandDisplayName(item.name, i18n.language) : brandDisplayName(item.name, i18n.language)}
        </button>;
      })}
    </div>
    {selected && showPending && <div role="status" className="mt-5 border border-line bg-sand p-5 sm:p-6">
      <h3 className="text-lg font-medium">{i18n.language === 'fil' ? ({ 'series-2':'THE TOKYO FAIRY Facial Mask','series-6':'HIFU Body Slimming & Face Line','series-10':'NMN Supplement Series','series-11':'Other Supplement Series' } as Record<string,string>)[selected.id] || brandDisplayName(selected.name, i18n.language) : brandDisplayName(selected.name, i18n.language)}</h3>
      <p className="mt-3 text-sm leading-7 text-ink-500">{t('brands.series.pending')}</p>
      <a href={selected.website} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm underline">{t('brands.series.official')} ↗</a>
    </div>}
  </section>;
}
