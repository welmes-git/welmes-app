import { Suspense, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCatalogFacets, useCatalogPage } from '../hooks/useCatalog';
import { brandEntries, brandIdentityKey, brandKey } from '../lib/brands';
import { brandProfiles } from '../config/brandProfiles';
import { useStore } from '../store/useStore';
import BrandSlideshow from '../components/BrandSlideshow';
import BrandCollections from '../components/BrandCollections';
import ProductCard from '../components/ProductCard';
import ProductGridSkeleton from '../components/ProductGridSkeleton';
import type { CatalogQuery } from '../lib/catalogQuery';
import { categories } from '../data/products';
import DraftProducts from '../components/SmilyProductDrafts';
import CatalogSnapshotNotice from '../components/CatalogSnapshotNotice';
const SmilyProductDrafts = import.meta.env.VITE_SMILY_DRAFTS !== 'false' ? DraftProducts : null;
export default function BrandShop() {
 const {brand: routeBrand=''}=useParams();const [params,setParams]=useSearchParams();const {t,i18n}=useTranslation();
 const facets=useCatalogFacets();const entries=useMemo(()=>brandEntries(facets.data?.brands || [],i18n.language),[facets.data,i18n.language]);
 const profileKey = Object.keys(brandProfiles).find(key => brandProfiles[key].slug === routeBrand) || brandKey(routeBrand);
 const profile=brandProfiles[profileKey];
 const brand=entries.find(b=>b.key===brandIdentityKey(routeBrand) || b.key===brandIdentityKey(profileKey));
 const category=params.get('category') || '';const sort=params.get('sort')==='recent'?'recent':'popular';const rawPage=Number(params.get('page'));const page=Number.isSafeInteger(rawPage) && rawPage>0 && rawPage<=1000000 ? rawPage : 1;
 const query=useMemo<CatalogQuery | null>(()=>brand && brand.count>0 ? {brands:brand.aliases,category:category || null,sort,limit:24,offset:(page-1)*24} : null,[brand,category,sort,page]);
 const products=useCatalogPage(query);const {isAuthenticated,currentUser}=useStore();
 const update=(key:string,value:string)=>{const next=new URLSearchParams(params);next.delete('page');if(value)next.set(key,value);else next.delete(key);setParams(next);};
 const retry=()=>useStore.getState().invalidateCatalog();
 return <div className="mx-auto max-w-7xl px-4 sm:px-8 py-10">
  <Link to="/brands" className="text-sm text-ink-500 hover:underline">← {t('brands.viewAll')}</Link>
  {facets.loading && !profile ? <p role="status" className="py-12">{t('brands.loading')}</p> : facets.error && !profile ? <div role="alert" className="py-12"><p>{t('brands.error')}</p><button onClick={retry} className="mt-3 underline">{t('brands.retry')}</button></div> : !brand ? <p className="py-12">{t('brands.notFound')}</p> : <>
   <header className={`mt-6 mb-8 border border-line bg-sand p-6 sm:p-10 ${profile?.upcoming ? 'sm:py-16' : ''}`}>
    <p className="text-xs text-ink-500 tracking-[.15em] mb-3">{profile?.upcoming ? `${brand.displayName} × WELMES` : 'BRAND SHOP'}</p><h1 className={`font-serif break-words ${profile?.upcoming ? 'text-4xl sm:text-6xl tracking-wide' : 'text-3xl sm:text-4xl'}`}>{profile?.logo ? <span className="relative block w-full max-w-[240px] sm:max-w-[360px] overflow-hidden" style={{ aspectRatio: profile.logoAspectRatio || 4 }}><img src={profile.logo} alt={brand.displayName} className="absolute top-0 left-0 w-full h-auto" /></span> : brand.displayName}</h1>{brand.displayName !== brand.name && <p lang="ja" className="mt-2 text-sm text-ink-500">{brand.name}</p>}
    <p className="mt-4 text-sm leading-6 text-ink-700">{profile?.upcoming && brand.count > 0 ? t('brands.introduction',{brand:brand.displayName,count:brand.count}) : profile?.description?.[i18n.language] || profile?.description?.en || t('brands.introduction',{brand:brand.displayName,count:brand.count})}</p>
    {profile?.website && <a href={profile.website} target="_blank" rel="noopener noreferrer" className="inline-block mt-4 text-sm underline">{t('brands.officialWebsite')} ↗</a>}
   </header>
   <CatalogSnapshotNotice generatedAt={products.data?.snapshotGeneratedAt || facets.data?.snapshotGeneratedAt} />
   {profileKey==='smily method' && i18n.language==='en' && <section className="mb-8 border border-line bg-sunken p-6">
     <h2 className="font-serif text-2xl">Plan your wholesale buying list</h2>
     <p className="mt-3 max-w-3xl text-sm leading-7 text-ink-700">Compare exact product packs and JAN references before choosing quantities. Business approval unlocks wholesale prices and available order sets; you can ask about products and destination shipping before registering.</p>
     <div className="mt-4 flex flex-wrap gap-5 text-sm underline"><Link to="/wholesale/skincare#compare-product-packs">Compare skincare pack formats</Link><Link to="/buying-guide">How to buy wholesale</Link><Link to="/support?wholesale=all">Ask about your buying list</Link></div>
   </section>}
   {profile?.slides && <BrandSlideshow key={brand.key} slides={profile.slides} />}
   {profile?.collections && <BrandCollections collections={profile.collections} showPending={!SmilyProductDrafts} />}
   {currentUser?.status!=='approved' && <div className="mb-8 border border-line rounded-sm p-4 text-sm text-ink-700"><p>{isAuthenticated?t('productDetail.approvalToViewOptions'):t('brands.guestNotice')}</p><Link className="inline-block mt-2 underline" to={isAuthenticated?'/pending':'/register'}>{isAuthenticated?t('productDetail.viewApplicationStatus'):t('brands.join')}</Link></div>}
   {SmilyProductDrafts && profileKey === 'smily method' ? <Suspense fallback={<ProductGridSkeleton count={8} />}><SmilyProductDrafts /></Suspense> : profile?.upcoming && !brand.count ? <section className="py-8 sm:py-12">
     <p className="text-xs tracking-[.18em] text-ink-500 mb-3">COMING SOON</p>
     <h2 className="text-2xl sm:text-3xl font-serif text-ink-900">{t('brands.upcomingTitle')}</h2>
     <p className="mt-4 max-w-xl text-sm leading-7 text-ink-500">{t('brands.upcomingDescription')}</p>
     <div className="mt-8 grid gap-4 sm:grid-cols-3">
       {['collection','wholesale','updates'].map(key=><div key={key} className="border border-line rounded-sm p-6"><h3 className="text-sm font-medium">{t(`brands.upcoming.${key}.title`)}</h3><p className="mt-3 text-sm leading-6 text-ink-500">{t(`brands.upcoming.${key}.body`)}</p></div>)}
     </div>
     <Link to="/products" className="inline-flex mt-8 h-11 items-center bg-ink-900 text-white rounded-sm px-6 text-sm">{t('brands.browseCollection')} →</Link>
   </section> : <>
   <div className="mb-6 flex flex-wrap items-center gap-3"><h2 className="mr-auto text-lg font-medium">{t('brands.products')}</h2>
    <select aria-label={t('brands.category')} value={category} onChange={e=>update('category',e.target.value)} className="h-10 rounded-sm border border-line-control px-3 text-sm"><option value="">{t('brands.allCategories')}</option>{categories.filter(c=>c!=='All').map(c=><option key={c} value={c}>{t(`brands.categoryNames.${c}`,{defaultValue:c})}</option>)}</select>
    <select aria-label={t('brands.sort')} value={sort} onChange={e=>update('sort',e.target.value)} className="h-10 rounded-sm border border-line-control px-3 text-sm"><option value="popular">{t('brands.featured')}</option><option value="recent">{t('brands.newest')}</option></select>
   </div>
   {products.loading ? <ProductGridSkeleton count={8} /> : products.error ? <div role="alert" className="py-12"><p>{t('brands.error')}</p><button onClick={retry} className="mt-3 underline">{t('brands.retry')}</button></div> : !products.data?.items.length ? <p className="py-12 text-ink-500">{t('brands.noProducts')}</p> : <><p className="text-xs text-ink-500 mb-4">{t('brands.productCount',{count:products.data.total})}</p><div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8">{products.data.items.map(product=><ProductCard key={product.id} product={product} />)}</div></>}
   {!!products.data && products.data.total>24 && <nav aria-label={t('brands.pagination')} className="flex items-center justify-center gap-5 mt-10">{page>1 ? <Link to={`?${new URLSearchParams({...Object.fromEntries(params),page:String(page-1)})}`} rel="prev">← {t('brands.previous')}</Link> : <span className="opacity-30">← {t('brands.previous')}</span>}<span>{page} / {Math.ceil(products.data.total/24)}</span>{page*24<products.data.total ? <Link to={`?${new URLSearchParams({...Object.fromEntries(params),page:String(page+1)})}`} rel="next">{t('brands.next')} →</Link> : <span className="opacity-30">{t('brands.next')} →</span>}</nav>}
   </>}

  </>}
 </div>;
}
