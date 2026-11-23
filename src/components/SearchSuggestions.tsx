import {useMemo} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useCatalogPage,useDebounced} from '../hooks/useCatalog';
import {localizedName} from '../lib/productName';
import {productPath} from '../lib/productUrl';
import {brandDisplayName} from '../lib/brandDisplay';
export default function SearchSuggestions({search,visible,onChoose}:{search:string;visible:boolean;onChoose:()=>void}) {
 const {t,i18n}=useTranslation();
 const term=useDebounced(search.trim().slice(0,200),300);
 const query=useMemo(()=>visible&&term.length>=2?{search:term,sort:'relevance' as const,limit:5}:null,[visible,term]);
 const current = term === search.trim().slice(0,200);
 const {data,loading,error,retry}=useCatalogPage(query);
 if(!visible||search.trim().length<2)return null;
 return <nav aria-label={t('products.suggestedProducts')} className="rounded-sm border border-line bg-white p-3 shadow-lg">
  <p className="mb-2 text-xs text-ink-500">{t('products.suggestedProducts')}</p>
  {(loading||!current)&&<p role="status" className="py-2 text-sm text-ink-500">{t('common.loading')}</p>}
  {current&&data?.items.slice(0,5).map(product=><Link key={product.id} to={productPath(product)} onClick={onChoose} className="block rounded-sm px-2 py-2 text-sm hover:bg-[#FAFAF8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink-900"><span className="block line-clamp-2 text-ink-900">{localizedName(product,i18n.language)}</span><span className="text-xs text-ink-500">{brandDisplayName(product.brand,i18n.language)}</span></Link>)}
  {current&&error&&<div role="status" className="py-2 text-sm text-ink-500"><p>{t('home.catalogUnavailable')}</p><button type="button" onClick={retry} className="mt-2 underline">{t('home.retryProducts')}</button></div>}
  {current&&!loading&&!error&&data?.total===0&&<p className="py-2 text-sm text-ink-500">{t('products.noResults')}</p>}
  <Link to={`/products?search=${encodeURIComponent(search.trim().slice(0,200))}`} onClick={onChoose} className="mt-2 block border-t border-line pt-3 text-sm underline">{t('products.viewSearchResults')}</Link>
 </nav>;
}
