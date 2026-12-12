import { supplyConfirmationCopy } from '../content/supplyConfirmationCopy';
import { exceedsSupply, supplyStatus } from '../lib/supplyPolicy';
import {smilyRule,smilyUnitPrice,smilyCartPricing} from '../lib/smilyPricing';
import { buyerSupportEnabled, useBuyerSupport } from '../lib/buyerSupport';
import { brandDisplayName } from '../lib/brandDisplay';
import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate, Navigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import type { ReactNode } from 'react';
import type { Product, SetOption } from '../store/useStore';
import { useCatalogPage, useProduct } from '../hooks/useCatalog';
import { useIsMobile } from '../hooks/use-mobile';
import { affiliateIntakeCopy } from '../content/affiliateIntake';
import { productSlug, productPath } from '../lib/productUrl';
import { displaySections, sectionLabelKey } from '../lib/productDescription';
import { useCurrency } from '../context/CurrencyContext';
import { useTranslation } from 'react-i18next';
import { localizedName } from '../lib/productName';
import { buildProductSeo } from '../lib/productSeo';
import ProductSeo from '../components/ProductSeo';
import ProductCard from '../components/ProductCard';
import BuyerProductDetails from '../components/BuyerProductDetails';
import ProductImage from '../components/ProductImage';
import CatalogSnapshotNotice from '../components/CatalogSnapshotNotice';
import Nmn60000Description from '../components/Nmn60000Description';
import { quoteOnlyCopy } from '../content/quoteOnlyCopy';
import { sunFlorePricingCopy } from '../content/sunFlorePricingCopy';
import { BADGE_TAGS, hasJapanese, maskDigits } from '../lib/utils';
import * as db from '../lib/db';
import type { Review } from '../lib/db';
import {
  Heart,
  Share2,
  Minus,
  Plus,
  ShoppingCart,
  MessageCircle,
  Lock,
  Star,
  CheckCircle2,
} from 'lucide-react';

export default function ProductDetail({ previewProduct, previewControls, catalogProductId }: { previewProduct?: Product; previewControls?: ReactNode; catalogProductId?:number } = {}) {
  const { id, slug } = useParams<{ id: string; slug?: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { addCartBatch, cartLoading, isAuthenticated, currentUser, showToast, toggleWishlist, isWishlisted, wishlistLoading, wishlistSaving, wishlistError } =
    useStore();
  const { formatPrice, currencyInfo } = useCurrency();
  const identity=String(catalogProductId ?? id ?? previewProduct?.id ?? '')+'|'+(currentUser?.id || '');
  const [quantities,setQuantities]=useState<{identity:string;values:Record<string,number>}>({identity,values:{}});
  const setQty=quantities.identity===identity?quantities.values:{};
  const setSetQty=(update:Record<string,number>|((previous:Record<string,number>)=>Record<string,number>))=>setQuantities(previous=>({
    identity,values:typeof update==='function'?update(previous.identity===identity?previous.values:{}):update,
  }));
  const [activeTab, setActiveTab] = useState<'info' | 'reviews' | 'shipping'>('info');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const isMobile = useIsMobile();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewContent, setReviewContent] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const productId = Number(catalogProductId ?? id);

  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);
    const data = await db.fetchReviewsByProductId(productId);
    setReviews(data);
    setReviewsLoading(false);
    if (currentUser) {
      const reviewed = await db.hasReviewedProduct(currentUser.id, productId);
      setAlreadyReviewed(reviewed);
    }
  }, [productId, currentUser]);

  useEffect(() => {
    if (!previewProduct && activeTab === 'reviews') queueMicrotask(() => { void loadReviews(); });
  }, [activeTab, loadReviews, previewProduct]);

  async function submitReview() {
    if (!currentUser) return;
    if (reviewContent.trim().length < 10) {
      setReviewError(t('review.placeholder'));
      return;
    }
    setReviewSubmitting(true);
    setReviewError('');
    const { error } = await db.insertReview({
      productId,
      memberId: currentUser.id,
      memberName: currentUser.companyName,
      rating: reviewRating,
      content: reviewContent.trim(),
    });
    setReviewSubmitting(false);
    if (error) {
      setReviewError(t('common.error'));
      return;
    }
    setReviewContent('');
    setReviewRating(5);
    setAlreadyReviewed(true);
    showToast(t('review.submitted'), 'success');
    loadReviews();
  }

  // Only this product is fetched (by id). The SSR payload is a PLACEHOLDER
  // only: it is deliberately stripped of set options and prices (they must not
  // reach an unauthenticated page), so once the real row lands it must win —
  // otherwise the page permanently shows "no set options". useProduct handles
  // that hand-over; the spinner covers the fetch so a real product never
  // flashes as "not found".
  const fetched = useProduct(previewProduct ? NaN : productId);
  const product = previewProduct || fetched.data;
  const productsLoading = !previewProduct && fetched.loading;
  // Related = newest products in the same category (one small query).
  const relatedCategory = previewProduct ? undefined : product?.category;
  const relatedQuery = relatedCategory ? { category: relatedCategory, sort: 'recent' as const, limit: 7 } : null;
  const related = useCatalogPage(relatedQuery);
  // Readable name for the active language; falls back to English, then Japanese.
  const displayName = product ? localizedName(product, i18n.language) : '';
  const buyerSummary = product ? buildProductSeo(product,'https://www.welmes.business',i18n.language).description : '';

  const isVerified = currentUser?.status === 'approved';
  const quoteOnly = product?.tags.includes('quote-only') ?? false;
  const quoteCopy = quoteOnlyCopy[i18n.language] || quoteOnlyCopy.en;
  const canSeePrice = isAuthenticated && isVerified && !fetched.placeholder && !product?.publicOnly && !product?.snapshotGeneratedAt;
  const smily=product?smilyRule(product):undefined;
  const sunFlore = product?.jan === '4595434919012';
  const sunFloreCopy = sunFlorePricingCopy(i18n.language);
  const caseOption=product?.setOptions?.find(option=>option.id==='SMILY_CASE');
  const selection=(product?.setOptions??[]).filter(option=>(setQty[option.id]??0)>0).map(option=>({product:product!,quantity:setQty[option.id],setOption:option}));
  const selectionPrice=smilyCartPricing(selection.length?selection:product&&caseOption?[{product,quantity:1,setOption:caseOption}]:[]);
  const optionPrice=(option:SetOption)=>smily&&option.id==='SMILY_CASE'?smilyUnitPrice(smily.referencePriceJPY,selectionPrice.percent)*smily.caseUnits:option.wholesalePrice;
  const optionLabel=(option:SetOption)=>sunFlore ? sunFloreCopy.options[option.unitsPerSet] || option.description : option.id==='SMILY_CASE'?t('smilyPricing.case',{count:option.unitsPerSet}):option.id.startsWith('SMILY_TEST_')?t('smilyPricing.test',{count:option.unitsPerSet}):option.description;


  const changeQty = (setId: string, delta: number) => {
    setSetQty((prev) => ({
      ...prev,
      [setId]: Math.min(1000000, Math.max(0, (prev[setId] ?? 0) + delta)),
    }));
  };

  const grandTotal = product
    ? (product.setOptions ?? []).reduce((sum, opt) => {
        return sum + optionPrice(opt) * (setQty[opt.id] ?? 0);
      }, 0)
    : 0;

  const selectedSets = product
    ? (product.setOptions ?? []).filter((opt) => (setQty[opt.id] ?? 0) > 0)
    : [];

  const handleAddToCart = async () => {
    if (previewProduct) return;
    if (!isAuthenticated) {
      showToast(t('productDetail.loginToAddCart'), 'info');
      navigate('/login');
      return;
    }
    if (!isVerified) {
      showToast(t('productDetail.verifyToOrder'), 'info');
      return;
    }
    if (!product || quoteOnly || !canSeePrice) return;
    if (selectedSets.length === 0) {
      showToast(t('productDetail.selectAtLeastOne'), 'info');
      return;
    }
    if (exceedsSupply([...useStore.getState().cart,...selection], product)) {
      showToast(t('supply.limit'), 'info');
      return;
    }
    if (!await addCartBatch(selection)) return;
    showToast(`${selectedSets.length} set(s) ${t('productDetail.addedToCart')}`, 'success');
    setSetQty({});
  };

  const handleOrderInquiry = () => {
    if(!product)return;
    if(buyerSupportEnabled){
      const selected=(product.setOptions || []).filter(option=>setQty[option.id]>0).map(option=>({id:product.id,label:displayName,brand:brandDisplayName(product.brand,i18n.language),jan:product.jan,quantity:setQty[option.id],optionId:option.id,unitsPerSet:option.unitsPerSet,totalUnits:setQty[option.id]*option.unitsPerSet,variant:sunFlore ? optionLabel(option) : option.description}));
      useBuyerSupport.getState().show({items:selected.length?selected:[{id:product.id,label:displayName,brand:brandDisplayName(product.brand,i18n.language),jan:product.jan}]});
    }
    else navigate(`/support?product=${product.id}&name=${encodeURIComponent(displayName.slice(0,120))}`);
  };

  const ratingLabels = ['', t('review.poor'), t('review.fair'), t('review.good'), t('review.veryGood'), t('review.excellent')];

  if (!product) {
    if (productsLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-line border-t-ink-700 rounded-full animate-spin" />
        </div>
      );
    }
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-[18px] text-ink-500 mb-4">{t('productDetail.notFound')}</p>
          <Link to="/" className="text-ink-900 font-bold underline underline-offset-2">
            {t('common.backToHome')}
          </Link>
        </div>
      </div>
    );
  }

  // Canonical slug redirect: the id is authoritative, so a missing or stale slug
  // is corrected with a single replace navigation to /products/{id}/{slug}.
  const canonicalSlug = productSlug(product);
  if (!previewProduct && slug !== canonicalSlug) {
    return <Navigate to={`/products/${product.id}/${canonicalSlug}`} replace />;
  }

  // Locked price: currency symbol stays crisp, only digits blur (DESIGN.md §4 가격 게이팅)
  const lockedPrice = (amount: number) => (
    <span className="inline-flex items-baseline gap-[2px]">
      <span>{currencyInfo.symbol}</span>
      <span className="tabular-nums select-none blur-[4px]" aria-hidden="true">
        {maskDigits(formatPrice(amount), currencyInfo.symbol)}
      </span>
    </span>
  );

  const stepper = (setId: string, qty: number, size: 'sm' | 'lg') => {
    const box = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';
    return (
      <div className="inline-flex overflow-hidden rounded-md border border-line-strong">
        <button type="button" aria-label="-" onClick={() => changeQty(setId, -1)} disabled={!canSeePrice}
          className={`${box} flex items-center justify-center text-ink-700 hover:bg-sunken disabled:opacity-30`}>
          <Minus size={11} />
        </button>
        <input aria-label={`${setId} · ${t('supply.sets')}`} inputMode="numeric" value={qty || ''} placeholder="0" disabled={!canSeePrice}
          onChange={e => { const raw=e.target.value; if (/^\d{0,7}$/.test(raw) && Number(raw)<=1000000) setSetQty(prev=>({...prev,[setId]:Number(raw)})); }}
          className={`${size === 'sm' ? 'h-7 w-12' : 'h-9 w-14'} text-center border-x border-line-strong text-[13px] font-medium tabular-nums`} />
        <button type="button" aria-label="+" onClick={() => changeQty(setId, 1)} disabled={!canSeePrice || qty>=1000000}
          className={`${box} flex items-center justify-center text-ink-700 hover:bg-sunken disabled:opacity-30`}>
          <Plus size={11} />
        </button>
      </div>
    );
  };

  // Selected set: sunken ground + 2px ink stripe on the left, never a color
  const selectedRow = 'bg-sunken shadow-[inset_2px_0_0_var(--wm-ink-900)]';
  const wishlisted = isWishlisted(product.id);

  const relatedProducts = (related.data?.items ?? [])
    .filter((p) => p.id !== product.id)
    .slice(0, 6);

  return (
    <div className="min-h-screen bg-white">
      {!previewProduct && <ProductSeo product={product} />}
      <div className="page-container py-8">
        <CatalogSnapshotNotice generatedAt={product.snapshotGeneratedAt} />
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-[13px] text-ink-500 mb-6">
          <Link to="/" className="hover:text-ink-700">
            {t('common.home')}
          </Link>
          <span>&gt;</span>
          <Link to={`/products?category=${product.category}`} className="hover:text-ink-700">
            {product.category}
          </Link>
          <span>&gt;</span>
          <span className="text-ink-700 truncate max-w-[200px]">{displayName}</span>
        </div>

        {/* Product Info */}
        <div className="grid grid-cols-1 gap-10 mb-12 md:grid-cols-2 lg:grid-cols-[minmax(0,600px)_minmax(0,720px)] lg:gap-12">
          {/* Left - Image Gallery */}
          <div>
            {(() => {
              const imgs = product.images && product.images.length > 0
                ? product.images
                : product.image ? [product.image] : [];
              const current = imgs[activeImageIdx] || imgs[0] || '';
              return (
                <>
                  <div className="aspect-square bg-canvas border border-line rounded-md overflow-hidden mb-3 relative">
                    <ProductImage
                      src={current}
                      use="detail"
                      width={1280}
                      height={1280}
                      loading="eager"
                      fetchPriority="high"
                      alt={`${displayName} wholesale product image`}
                      className="w-full h-full object-cover"
                    />
                    {imgs.length > 1 && (
                      <>
                        <button
                          onClick={() => setActiveImageIdx((i) => (i - 1 + imgs.length) % imgs.length)}
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-canvas/90 border border-line-strong rounded-full flex items-center justify-center text-ink-700 hover:bg-canvas"
                        >‹</button>
                        <button
                          onClick={() => setActiveImageIdx((i) => (i + 1) % imgs.length)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-canvas/90 border border-line-strong rounded-full flex items-center justify-center text-ink-700 hover:bg-canvas"
                        >›</button>
                      </>
                    )}
                  </div>
                  {imgs.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {imgs.map((url, idx) => (
                        <button
                          key={idx}
                          onClick={() => setActiveImageIdx(idx)}
                          className={`shrink-0 w-16 h-16 rounded-md border-2 overflow-hidden bg-canvas transition-colors ${
                            idx === activeImageIdx ? 'border-ink-700' : 'border-line'
                          }`}
                        >
                          <ProductImage src={url} use="thumbnail" width={64} height={64} alt={`thumb ${idx + 1}`} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Right - Info */}
          <div>
            {/* Brand */}
            <Link
              to={`/products?brand=${brandDisplayName(product.brand, i18n.language)}`}
              className="text-[14px] text-ink-500 hover:text-ink-900 transition-colors"
            >
              {brandDisplayName(product.brand, i18n.language)}
            </Link>

            {/* Name */}
            <h1 className={`mt-1 font-serif text-[30px] font-normal leading-[38px] text-ink-700 ${hasJapanese(displayName) ? 'font-jp' : ''}`}>
              {displayName}
            </h1>
            {product.name !== displayName && (
              <p className={`mb-3 text-[13px] text-ink-500 ${hasJapanese(product.name) ? 'font-jp' : ''}`}>
                {product.name}
              </p>
            )}
            {product.name === product.nameEn && <div className="mb-3" />}

            {buyerSummary && (
              <p className="mb-4 max-w-2xl text-[14px] leading-6 text-ink-500" lang={i18n.language}>
                {buyerSummary}
              </p>
            )}

            {!previewProduct && <>
            {/* Rating */}
            <div className="flex items-center gap-2 mb-4">
              <div className="flex">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={16}
                    className={
                      star <= Math.round(product.rating)
                        ? 'text-ink-700 fill-ink-700'
                        : 'text-line-strong'
                    }
                  />
                ))}
              </div>
              <span className="text-[13px] text-ink-700 font-medium">
                {product.rating}
              </span>
              <span className="text-[13px] text-ink-500">
                ({t('review.basedOn', { count: product.reviews })})
              </span>
            </div>

            {/* Tags */}
            <div className="mb-5 flex items-center gap-2">
              {product.tags.filter((tag) => BADGE_TAGS.includes(tag)).map((tag) => (
                <span key={tag} className="rounded-sm border border-line-strong bg-canvas px-[7px] py-[3px] text-[11px] font-bold tracking-[0.02em] text-ink-700">
                  {tag}
                </span>
              ))}

            </div>

            </>}
            {!previewProduct && <aside data-supply-confirmation className="my-4 border border-line bg-sunken p-3 text-xs leading-5">
              <strong>{t('supply.'+supplyStatus(product))}</strong>
              {['order','request'].includes(supplyStatus(product)) && <p>{t('supply.note')}</p>}
              <button type="button" className="mt-1 underline" onClick={handleOrderInquiry}>{(supplyConfirmationCopy[i18n.language] || supplyConfirmationCopy.en).action}</button>
            </aside>}
            {canSeePrice && selection.length>0 && selection.every(line=>line.quantity<=10000 && line.quantity*line.setOption.unitsPerSet<=1000000) &&
              <Link className="mb-2 inline-block text-xs underline" to="/quotations" state={{owner:currentUser?.id,supplyQuote:selection.map(line=>({id:product.id,option:line.setOption.id,pack:line.setOption.unitsPerSet,qty:line.quantity,label:displayName}))}}>
                {t('rfq.requestTitle',{defaultValue:'Request a quotation'})}
              </Link>}
            {smily&&<div className="mb-5 rounded-sm border border-line bg-[#FAFAF8] p-4 text-sm leading-6">
              <h2 className="font-medium">{t('smilyPricing.title')}</h2>
              {canSeePrice&&<><p className="mt-2">{t('smilyPricing.tiers')}</p><p className="mt-2">{t('smilyPricing.trial')}</p><p className="mt-2">{t('smilyPricing.terms')}</p><p className="mt-3 font-medium">{t('smilyPricing.applied',{percent:selectionPrice.percent})}</p></>}
              {!product.supplyChoices && supplyStatus(product)==='request'&&<p className="mt-3 text-ink-500">{t('smilyPricing.availability')}</p>}
              {!product.supplyChoices && caseOption&&(product.legacyOrderLimit??product.stock??0)<caseOption.unitsPerSet&&<p className="mt-3 text-ink-500">{t('smilyPricing.caseUnavailable',{count:caseOption.unitsPerSet})}</p>}
            </div>}
            {/* Set Order Table */}
            {previewProduct ? previewControls : quoteOnly ? (
              <div className="mb-5 rounded-lg border border-line bg-sunken p-4">
                <h2 className="text-base font-medium">{quoteCopy.price}</h2>
                <p className="mt-2 text-sm leading-6 text-ink-500">{quoteCopy.terms}</p>
              </div>
            ) : !canSeePrice ? (
              <div className="mb-5 rounded-lg border border-line bg-sunken p-4">
                <div className="flex items-start gap-2">
                  <Lock size={16} className="mt-0.5 shrink-0 text-ink-500" />
                  <p className="text-[14px] leading-6 text-ink-700">
                    {isAuthenticated ? t('productDetail.approvalToViewOptions') : t('productDetail.loginToOrder')}
                  </p>
                </div>
                <button onClick={() => navigate(isAuthenticated ? '/pending' : '/login')} className="mt-3 text-[13px] font-bold text-ink-900 underline underline-offset-2">
                  {isAuthenticated ? t('productDetail.viewApplicationStatus') : t('productDetail.loginArrow')}
                </button>
                {!isAuthenticated&&<div className="mt-3 flex flex-wrap gap-4 text-sm"><Link to="/register" className="font-bold underline">{t('productDetail.buyerRegister')}</Link><Link to="/buying-guide" className="underline text-ink-500">{t('productDetail.buyerGuide')}</Link></div>}

              </div>
            ) : product.setOptions && product.setOptions.length > 0 ? (
              <div className="mb-5">
                {isMobile ? (
                  /* Mobile: Card layout */
                  <div className="flex flex-col gap-2">
                    {product.setOptions.map((opt: SetOption) => {
                      const qty = setQty[opt.id] ?? 0;
                      const unitWholesale = Math.round(optionPrice(opt) / opt.unitsPerSet);
                      const originalSetPrice = Number.isFinite(opt.originalPrice) && opt.originalPrice > 0 ? opt.originalPrice : null;
                      const unitOriginal = originalSetPrice === null ? null : Math.round(originalSetPrice / opt.unitsPerSet);
                      return (
                        <div key={opt.id} className={`rounded-sm border border-line p-3 transition-colors ${qty > 0 ? selectedRow : 'bg-canvas'}`}>
                          <div className="mb-2 flex items-center gap-2">
                            {!sunFlore && <span className="rounded-sm border border-line-strong bg-canvas px-[7px] py-[3px] text-[11px] font-bold tracking-[0.02em] text-ink-700">{opt.id}</span>}
                            <span className="text-[13px] font-semibold text-ink-700">{optionLabel(opt)}</span>
                            {sunFlore && opt.unitsPerSet === 6 && <span className="rounded-sm bg-ink-700 px-2 py-1 text-xs text-white">{sunFloreCopy.recommended}</span>}
                          </div>
                          <p className="mb-2 text-[11px] text-ink-500">{t('productDetail.unitsPerSet', { count: opt.unitsPerSet })}</p>
                          <div className="mb-2.5 flex items-end justify-between">
                            <div>
                              <p className="text-[10px] font-semibold text-ink-500">{t('productDetail.unitPrice')}</p>
                              {canSeePrice ? (
                                <>
                                  {unitOriginal !== null && <p className="text-[11px] tabular-nums text-ink-300 line-through">{formatPrice(unitOriginal)}</p>}
                                  <p className="text-[13px] font-semibold tabular-nums text-ink-700">{formatPrice(unitWholesale)} <span className="text-[10px] font-normal text-ink-500">/ {t('productDetail.units')}</span></p>
                                </>
                              ) : (
                                <p className="text-[13px] font-semibold text-ink-700">{lockedPrice(unitWholesale)}</p>
                              )}
                            </div>
                            <div className="text-right">
                              <p className="text-[10px] font-semibold text-ink-500">{t('productDetail.setTotal')}</p>
                              {canSeePrice ? (
                                <>
                                  {originalSetPrice !== null && <p className="text-[11px] tabular-nums text-ink-300 line-through">{formatPrice(originalSetPrice)}</p>}
                                  <p className="text-[15px] font-bold tabular-nums text-ink-900">{formatPrice(optionPrice(opt))}</p>
                                </>
                              ) : (
                                <p className="text-[15px] font-bold text-ink-900">{lockedPrice(optionPrice(opt))}</p>
                              )}
                              <p className="text-[10px] text-ink-500">1 set ({opt.unitsPerSet}pcs)</p>
                            </div>
                          </div>
                          <div className="flex items-center border-t border-line pt-2">
                            <span className="flex-1 text-[12px] text-ink-500">{t('productDetail.qty')}</span>
                            {stepper(opt.id, qty, 'lg')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Desktop: Table layout */
                  <div className="overflow-hidden rounded-sm border border-line">
                    <div className="grid grid-cols-[1fr_92px_112px_auto] gap-x-3 bg-sunken px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.02em] text-ink-500">
                      <span>Set</span>
                      <span className="text-right">{t('productDetail.unitPrice')}</span>
                      <span className="text-right">{t('productDetail.setTotal')}</span>
                      <span className="text-right">{t('productDetail.qty')}</span>
                    </div>
                    <div className="divide-y divide-line border-t border-line">
                      {product.setOptions.map((opt: SetOption) => {
                        const qty = setQty[opt.id] ?? 0;
                        const unitWholesale = Math.round(optionPrice(opt) / opt.unitsPerSet);
                        const originalSetPrice = Number.isFinite(opt.originalPrice) && opt.originalPrice > 0 ? opt.originalPrice : null;
                        const unitOriginal = originalSetPrice === null ? null : Math.round(originalSetPrice / opt.unitsPerSet);
                        return (
                          <div key={opt.id} className={`grid grid-cols-[1fr_92px_112px_auto] gap-x-3 items-center px-3 py-3 transition-colors ${qty > 0 ? selectedRow : 'hover:bg-sunken'}`}>
                            <div className="min-w-0">
                              <p className="text-[13px] font-medium text-ink-700">{!sunFlore && <span className="mr-1.5 font-bold text-ink-900">{opt.id}</span>}{optionLabel(opt)}</p>
                              {sunFlore && opt.unitsPerSet === 6 && <span className="mt-1 inline-block rounded-sm bg-ink-700 px-2 py-1 text-xs text-white">{sunFloreCopy.recommended}</span>}
                              <p className="mt-0.5 text-[11px] text-ink-500">{t('productDetail.unitsPerSet', { count: opt.unitsPerSet })}</p>
                            </div>
                            <div className="text-right">
                              {canSeePrice ? (
                                <>
                                  {unitOriginal !== null && <p className="text-[11px] tabular-nums text-ink-300 line-through">{formatPrice(unitOriginal)}</p>}
                                  <p className="text-[13px] font-semibold tabular-nums text-ink-700">{formatPrice(unitWholesale)}</p>
                                </>
                              ) : (
                                <p className="text-[13px] font-semibold text-ink-700">{lockedPrice(unitWholesale)}</p>
                              )}
                              <p className="text-[10px] text-ink-500">/ {t('productDetail.units')}</p>
                            </div>
                            <div className="text-right">
                              {canSeePrice ? (
                                <>
                                  {originalSetPrice !== null && <p className="text-[11px] tabular-nums text-ink-300 line-through">{formatPrice(originalSetPrice)}</p>}
                                  <p className="text-[15px] font-bold tabular-nums text-ink-900">{formatPrice(optionPrice(opt))}</p>
                                </>
                              ) : (
                                <p className="text-[15px] font-bold text-ink-900">{lockedPrice(optionPrice(opt))}</p>
                              )}
                              <p className="text-[10px] text-ink-500">1 set ({opt.unitsPerSet}pcs)</p>
                            </div>
                            <div className="flex justify-end">{stepper(opt.id, qty, 'sm')}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Grand Total */}
                {canSeePrice && grandTotal > 0 && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                    <div className="min-w-0 flex-1 text-[13px] tabular-nums text-ink-500">
                      {selectedSets.map((opt) => (
                        <span key={opt.id} className="mr-3">
                          {sunFlore ? optionLabel(opt) : opt.id} × {setQty[opt.id]}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[13px] text-ink-500">{t('productDetail.grandTotal')}</span>
                      <span className="text-[22px] font-medium tabular-nums text-ink-700">
                        {formatPrice(grandTotal)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Fallback: no set options */
              <div className="bg-sunken rounded-lg p-4 mb-5 text-[14px] text-ink-500">
                {t('productDetail.setOptionsNA')}
              </div>
            )}

            {sunFlore && <div className="mb-5 flex justify-end border-t border-line pt-3">
              <button type="button" onClick={handleOrderInquiry} className="group inline-flex min-h-10 items-center gap-2 rounded-sm px-2 text-[13px] font-medium text-ink-500 transition-colors hover:bg-sunken hover:text-ink-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-700">
                <MessageCircle size={15} aria-hidden="true" />
                <span>{sunFloreCopy.bulk}</span>
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
              </button>
            </div>}
            {/* Actions */}
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  if (!isAuthenticated) {
                    showToast(t('wishlist.loginRequired'), 'info');
                    navigate('/login');
                    return;
                  }
                  if (!(await toggleWishlist(product.id))) return;
                  showToast(t(wishlisted ? 'wishlist.removedFromWishlist' : 'wishlist.addedToWishlist'), 'success');
                }}
                disabled={!!previewProduct || wishlistLoading || wishlistError || wishlistSaving.includes(product.id)}
                aria-pressed={wishlisted}
                aria-label={t('wishlist.title')}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  wishlisted ? 'border-ink-900 text-ink-900' : 'border-line-strong text-ink-500 hover:border-ink-900 hover:text-ink-900'
                }`}
              >
                <Heart size={18} className={wishlisted ? 'fill-ink-900' : ''} />
              </button>
              <button
                type="button"
                disabled={!!previewProduct}
                aria-label={affiliateIntakeCopy(i18n.language).productCopy}
                title={affiliateIntakeCopy(i18n.language).productCopy}
                onClick={async () => {
                  const url = new URL(productPath(product), window.location.origin).href;
                  try {
                    await navigator.clipboard.writeText(url);
                    showToast(t('productDetail.shareLink'), 'success');
                  } catch {
                    window.prompt(affiliateIntakeCopy(i18n.language).productCopy, url);
                  }
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line-strong text-ink-500 transition-colors hover:border-ink-900 hover:text-ink-900"
              >
                <Share2 size={18} />
              </button>
              {!quoteOnly && <button
                disabled={!!previewProduct || cartLoading || (canSeePrice && !['stock','order'].includes(supplyStatus(product)))}
                onClick={handleAddToCart}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border-[1.5px] border-ink-900 bg-canvas text-[14px] font-bold text-ink-900 transition-colors hover:bg-sunken"
              >
                <ShoppingCart size={16} />
                {t('productDetail.addToCart')}
              </button>}
              <button
                disabled={!!previewProduct && !buyerSupportEnabled}
                onClick={handleOrderInquiry}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-ink-700 text-[14px] text-white transition-colors hover:bg-ink-900"
              >
                <MessageCircle size={16} />
                {t('productDetail.orderInquiry')}
              </button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-line mb-6">
          <div className="flex gap-0">
            {(previewProduct ? ['info'] as const : ['info', 'reviews', 'shipping'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-3 text-[14px] font-medium border-b-2 transition-colors capitalize ${
                  activeTab === tab
                    ? 'border-ink-900 font-bold text-ink-900'
                    : 'border-transparent text-ink-500 hover:text-ink-900'
                }`}
              >
                {tab === 'info'
                  ? t('productDetail.productInfo')
                  : tab === 'reviews'
                  ? `${t('productDetail.reviews')} (${reviews.length || product.reviews})`
                  : t('productDetail.shipping')}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="mb-16">
          {activeTab === 'info' && (
            <div className="prose max-w-none">
              <BuyerProductDetails product={product} locale={i18n.language} />
              {[5988, 5989, 5990].includes(product.id) && (
                <div className="mb-12 border-b border-line pb-12">
                  <Nmn60000Description supplierId={product.id === 5988 ? 'nmn36000' : product.id === 5990 ? 'nmn12000' : 'nmn60000'} />
                </div>
              )}
              {(() => {
                // Translation for the active language when available, otherwise the
                // parsed Japanese source — so section headings show in every
                // language (description_i18n never carries a `ja` entry).
                const sections = displaySections(product.descriptionI18n, i18n.language, product.description);
                if (sections) {
                  // Localized, template-ordered sections (overview, usage, size, spec, shipping, extras)
                  return (
                    <div className="space-y-5">
                      {sections.map((s, idx) => (
                        <div key={s.key ?? `extra-${idx}`}>
                          {s.key && (
                            <h4 className="text-[15px] font-medium text-ink-700 mb-1.5">
                              {t(sectionLabelKey(s.key))}
                            </h4>
                          )}
                          <div
                            className="text-[14px] text-ink-500 leading-relaxed"
                            dangerouslySetInnerHTML={{
                              __html: s.value
                                .replace(/&/g, '&amp;')
                                .replace(/</g, '&lt;')
                                .replace(/>/g, '&gt;')
                                .replace(/\r?\n/g, '<br />'),
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  );
                }
                // Fallback: raw source (Japanese) description
                return (
                  <div
                    className="text-[14px] text-ink-500 leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: (product.description || '')
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;')
                        .replace(/\r?\n/g, '<br />'),
                    }}
                  />
                );
              })()}
              <div className="mt-6 bg-sunken rounded-lg p-6">
                <h3 className="text-[16px] font-medium text-ink-700 mb-4">
                  {t('productDetail.productDetails')}
                </h3>
                <table className="w-full text-[13px]">
                  <tbody>
                    <tr className="border-b border-line">
                      <td className="py-2.5 text-ink-500 w-[120px]">{t('productDetail.brand')}</td>
                      <td className="py-2.5 text-ink-700">{brandDisplayName(product.brand, i18n.language)}</td>
                    </tr>
                    <tr className="border-b border-line">
                      <td className="py-2.5 text-ink-500">{t('products.category')}</td>
                      <td className="py-2.5 text-ink-700">{product.category}</td>
                    </tr>
                    <tr className="border-b border-line">
                      <td className="py-2.5 text-ink-500">{t('productDetail.stock')}</td>
                      <td className="py-2.5 text-ink-700">
                        {previewProduct ? t('brands.drafts.unknown') : t('supply.'+supplyStatus(product))}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 text-ink-500">{t('productDetail.status')}</td>
                      <td className="py-2.5">
                        <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-700">
                          <span className={`h-1.5 w-1.5 rounded-full ${quoteOnly ? 'bg-ink-300' : supplyStatus(product)==='out' ? 'bg-signal-error' : 'bg-ink-300'}`} />
                          {/* The displayed quantity is not audited physical stock, so
                              "in stock" is only claimed for confirmed availability. */}
                          {previewProduct ? t('productDetail.comingSoon') : t('supply.'+supplyStatus(product))}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-6">

              {/* ── Rating Summary ── */}
              <div className="bg-sunken rounded-sm p-5 flex flex-col sm:flex-row gap-6 items-center">
                <div className="text-center shrink-0">
                  <p className="text-[40px] font-medium tabular-nums text-ink-700 leading-none">
                    {reviews.length > 0
                      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
                      : product.rating.toFixed(1)}
                  </p>
                  <div className="flex justify-center gap-0.5 my-1.5">
                    {[1,2,3,4,5].map((s) => {
                      const avg = reviews.length > 0
                        ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length
                        : product.rating;
                      return (
                        <Star key={s} size={16}
                          className={s <= Math.round(avg) ? 'text-ink-700 fill-ink-700' : 'text-line-strong'} />
                      );
                    })}
                  </div>
                  <p className="text-[13px] text-ink-500">{t('review.basedOn', { count: reviews.length })}</p>
                </div>

                <div className="flex-1 w-full space-y-1.5">
                  {[5,4,3,2,1].map((star) => {
                    const count = reviews.filter((r) => r.rating === star).length;
                    const pct = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
                    return (
                      <div key={star} className="flex items-center gap-2 text-[12px]">
                        <span className="w-4 text-ink-500 text-right">{star}</span>
                        <Star size={11} className="text-ink-700 fill-ink-700 shrink-0" />
                        <div className="flex-1 h-2 bg-line rounded-full overflow-hidden">
                          <div
                            className="h-full bg-ink-700 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-6 text-ink-500">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ── Write Review Form ── */}
              {isAuthenticated && isVerified && !alreadyReviewed && (
                <div className="bg-white border border-line rounded-sm p-5">
                  <h3 className="text-[15px] font-medium text-ink-700 mb-4">{t('review.writeReview')}</h3>

                  <div className="mb-4">
                    <p className="text-[12px] text-ink-500 mb-2">{t('review.yourRating')}</p>
                    <div className="flex gap-1">
                      {[1,2,3,4,5].map((s) => (
                        <button
                          key={s}
                          onMouseEnter={() => setHoverRating(s)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setReviewRating(s)}
                          className="transition-transform hover:scale-110"
                        >
                          <Star
                            size={28}
                            className={
                              s <= (hoverRating || reviewRating)
                                ? 'text-ink-700 fill-ink-700'
                                : 'text-line-strong'
                            }
                          />
                        </button>
                      ))}
                      <span className="ml-2 text-[13px] text-ink-500 self-center">
                        {ratingLabels[hoverRating || reviewRating]}
                      </span>
                    </div>
                  </div>

                  <div className="mb-4">
                    <p className="text-[12px] text-ink-500 mb-2">{t('review.review')}</p>
                    <textarea
                      value={reviewContent}
                      onChange={(e) => setReviewContent(e.target.value)}
                      rows={4}
                      maxLength={500}
                      placeholder={t('review.placeholder')}
                      className="w-full px-3 py-2.5 border border-line rounded-lg text-[13px] text-ink-700 focus:outline-none focus:border-ink-900 resize-none transition-colors"
                    />
                    <div className="flex justify-between mt-1">
                      {reviewError
                        ? <p className="text-[11px] text-signal-error">{reviewError}</p>
                        : <span />}
                      <span className="text-[11px] text-ink-300">{reviewContent.length}/500</span>
                    </div>
                  </div>

                  <button
                    onClick={submitReview}
                    disabled={reviewSubmitting}
                    className="px-6 py-2.5 bg-ink-700 text-white rounded-lg text-[13px] hover:bg-ink-900 transition-colors disabled:opacity-50"
                  >
                    {reviewSubmitting ? t('review.submitting') : t('review.submit')}
                  </button>
                </div>
              )}

              {/* Already reviewed */}
              {isAuthenticated && isVerified && alreadyReviewed && (
                <div className="flex items-center gap-2 px-4 py-3 border border-line rounded-lg text-[13px] text-ink-700">
                  <CheckCircle2 size={15} className="text-signal-ok" />
                  {t('review.alreadyReviewed')}
                </div>
              )}

              {/* Login prompt */}
              {!isAuthenticated && (
                <div className="text-center py-6 border border-line rounded-sm">
                  <Lock size={24} className="mx-auto text-ink-300 mb-2" />
                  <p className="text-[13px] text-ink-500 mb-3">{t('review.loginToReview')}</p>
                  <button
                    onClick={() => navigate('/login')}
                    className="px-5 py-2 bg-ink-700 text-white rounded-lg text-[13px] font-medium hover:bg-ink-900 transition-colors"
                  >
                    {t('common.login')}
                  </button>
                </div>
              )}

              {/* ── Review List ── */}
              {reviewsLoading ? (
                <div className="flex justify-center py-10">
                  <div className="w-7 h-7 border-2 border-ink-900 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : reviews.length === 0 ? (
                <div className="text-center py-12 text-ink-300">
                  <MessageCircle size={40} className="mx-auto mb-3 opacity-40" />
                  <p className="text-[14px]">{t('review.noReviews')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map((review) => (
                    <div key={review.id} className="bg-white border border-line rounded-sm p-5">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="text-[14px] font-semibold text-ink-900">{review.memberName}</p>
                          <div className="flex gap-0.5 mt-0.5">
                            {[1,2,3,4,5].map((s) => (
                              <Star key={s} size={13}
                                className={s <= review.rating ? 'text-ink-700 fill-ink-700' : 'text-line-strong'} />
                            ))}
                          </div>
                        </div>
                        <span className="text-[11px] text-ink-300 shrink-0">
                          {new Date(review.createdAt).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' })}
                        </span>
                      </div>
                      <p className="text-[13px] text-ink-500 leading-relaxed">{review.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'shipping' && (
            <div className="bg-sunken rounded-lg p-6">
              <h3 className="text-[16px] font-medium text-ink-700 mb-4">
                {t('productDetail.shippingInfo')}
              </h3>
              <div className="space-y-4 text-[13px] text-ink-500">
                <div>
                  <p className="font-medium text-ink-700 mb-1">{t('productDetail.standardShipping')}</p>
                  <p>{t('productDetail.standardShippingDesc1')}</p>
                  <p>{t('productDetail.standardShippingDesc2')}</p>
                </div>
                <div>
                  <p className="font-medium text-ink-700 mb-1">{t('productDetail.bulkOrders')}</p>
                  <p>{t('productDetail.bulkOrdersDesc1')}</p>
                  <p>{t('productDetail.bulkOrdersDesc2')}</p>
                </div>
                <div>
                  <p className="font-medium text-ink-700 mb-1">{t('productDetail.returnPolicy')}</p>
                  <p>{t('productDetail.returnPolicyDesc1')}</p>
                  <p>{t('productDetail.returnPolicyDesc2')}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div>
            <h2 className="font-serif text-[22px] font-normal leading-8 text-ink-700 mb-5">
              {t('productDetail.relatedProducts')}
            </h2>
            <div className="product-grid">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
