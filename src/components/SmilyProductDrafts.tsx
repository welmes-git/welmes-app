import { supplyStatus } from '../lib/supplyPolicy';
import {toTraditionalChinese} from '../lib/traditionalChinese';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ProductDetail from '../pages/ProductDetail';
import drafts from '../data/smily-method/drafts.json';
import {useSmilyCatalog} from '../hooks/useCatalog';
import {useStore} from '../store/useStore';
import {smilyRule,smilyCartPricing} from '../lib/smilyPricing';

type Draft = typeof drafts[number];

function DraftCard({ product, variants, onSelect, detail = false }: { product: Draft; variants: Draft[]; onSelect: (jan: string) => void; detail?: boolean }) {
  const { t, i18n } = useTranslation();
  const [photo, setPhoto] = useState(0);
  const catalog=useSmilyCatalog();
  const live=catalog.data?.find(item=>item.jan===product.jan);
  const user=useStore(state=>state.currentUser);
  const canSee=!!user&&(user.status==='approved'||user.isAdmin);
  const caseOption=live?.setOptions?.find(option=>option.id==='SMILY_CASE');
  const estimate=live&&caseOption?smilyCartPricing([{product:live,quantity:1,setOption:caseOption}]).total:undefined;
  const name = product.names[i18n.language as keyof typeof product.names] || (i18n.language==='fil' ? product.names.en : i18n.language==='zh-TW'&&product.names.zh?toTraditionalChinese(product.names.zh):product.name);
  const fields = ['contents', 'releaseDate', 'caseQuantity', 'unitPackage', 'innerPackage', 'outerPackage', 'ingredients'] as const;
  const labels = ['contents', 'release', 'caseQuantity', 'unitPackage', 'innerPackage', 'outerPackage', 'ingredients'];
  return <article className="min-w-0 border border-line rounded-sm overflow-hidden">
    <Link to={detail ? product.images[photo] : `/brands/smily-method/products/${product.jan}`} target={detail ? '_blank' : undefined} rel={detail ? 'noopener noreferrer' : undefined} aria-label={detail ? `${t('brands.drafts.enlarge')}: ${name}` : name} className="block bg-white">
      <ProductImage src={product.images[photo]} use={detail ? 'detail' : 'card'} width={640} height={640} alt={name} loading={detail ? 'eager' : 'lazy'} className="aspect-square w-full object-contain" />
    </Link>
    <div className="p-4 sm:p-5">
      <p className="text-xs text-ink-500">{product.brand}</p>
      <h3 className="mt-2 text-base font-medium leading-6">{detail ? name : <Link to={`/brands/smily-method/products/${product.jan}`} className="hover:underline">{name}</Link>}</h3>
      {variants.length > 1 && <label className="mt-4 block text-xs text-ink-500">{t('brands.drafts.variant')}
        <select value={product.jan} onChange={event => onSelect(event.target.value)} className="mt-2 block w-full min-w-0 h-11 border border-line rounded-sm bg-white px-3 text-sm text-ink-900">
          {variants.map(variant => <option key={variant.jan} value={variant.jan}>{variant.contents.replaceAll('\n', ' · ')}</option>)}
        </select>
      </label>}
      <p className="mt-3 text-xs text-ink-500">{t('smilyPricing.title')}</p>
      {canSee&&live&&estimate!==undefined?<><p className="mt-1 text-xl font-medium">¥{estimate.toLocaleString('en-US')} <span className="text-xs font-normal">JPY</span></p><p className="mt-1 text-xs text-ink-500">{t('smilyPricing.case',{count:smilyRule(live)?.caseUnits})}</p></>:<Link to={user?'/pending':'/login'} className="mt-2 block text-sm underline">{t(user?'productDetail.approvalToViewOptions':'productDetail.loginToOrder')}</Link>}
      {(!live||!['stock','order'].includes(supplyStatus(live)))&&<p className="mt-2 text-xs text-ink-500">{t('smilyPricing.pending')}</p>}
      <p className="mt-3 text-xs leading-5 text-ink-500">{product.contents.replaceAll('\n', ' · ')}</p>
      <p className="mt-1 text-xs text-ink-500">JAN {product.jan}</p>
      {product.reviewFlags.includes('shared_variant_image') && <p className="mt-3 text-xs leading-5 text-ink-500">{t('brands.drafts.sharedImage')}</p>}
      <div className="mt-4 flex gap-2 flex-wrap">
        {product.images.map((image, index) => <button type="button" key={image} aria-label={`${name} · ${t('brands.drafts.photo')} ${index + 1}`} aria-pressed={index === photo} onClick={() => setPhoto(index)} className={`h-12 w-12 border rounded-sm ${index === photo ? 'border-ink-900' : 'border-line'}`}>
          <ProductImage src={image} use="thumbnail" width={64} height={64} alt="" className="w-full h-full object-contain" />
        </button>)}
      </div>
      <details open={detail || undefined} className="mt-4 border-t border-line pt-4">
        <summary className="cursor-pointer text-sm">{t('brands.drafts.details')}</summary>
        <dl className="mt-4 text-xs leading-6 break-words">
          <dt className="font-medium">{t('brands.drafts.originalName')}</dt><dd className="mb-3">{product.name}</dd>
          {fields.map((key, index) => <div key={key} className="mb-3"><dt className="font-medium">{t(`brands.drafts.${labels[index]}`)}</dt><dd className="whitespace-pre-line text-ink-500">{product[key] || t('brands.drafts.unknown')}</dd></div>)}
        </dl>
        {product.reviewFlags.some(flag => flag !== 'shared_variant_image') && <div className="mt-4 text-xs leading-6"><p className="font-medium">{t('brands.drafts.review')}</p><ul className="list-disc pl-4">{product.reviewFlags.filter(flag => flag !== 'shared_variant_image').map(flag => <li key={flag}>{t(`brands.drafts.${flag}`)}</li>)}</ul></div>}
      </details>
    </div>
  </article>;
}

function ProductGroup({ variants }: { variants: Draft[] }) {
  const [jan, setJan] = useState(variants[0].jan);
  const product = variants.find(variant => variant.jan === jan) || variants[0];
  return <DraftCard key={product.jan} product={product} variants={variants} onSelect={setJan} />;
}

function groupKey(product: Draft) {
  if ([1, 2, 3].includes(product.number)) return 'original-mask';
  if ([5, 6, 7].includes(product.number)) return 'cica-mask';
  if ([11, 12, 13].includes(product.number)) return 'eye-sheets';
  return product.jan;
}

export default function SmilyProductDrafts() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const series = params.get('series');
  const validSeries = Array.from({ length: 11 }, (_, index) => `series-${index + 1}`).includes(series || '');
  const products = validSeries ? drafts.filter(product => product.seriesId === series) : drafts;
  const groups = new Map<string, Draft[]>();
  for (const product of products) {
    const key = groupKey(product);
    groups.set(key, [...(groups.get(key) || []), product]);
  }
  return <section aria-label={t('brands.drafts.title')} className="my-8">
    <h2 className="text-2xl font-serif">{t('brands.drafts.title')} <span className="text-base">({groups.size})</span></h2>
    <p className="mt-4 mb-6 border border-line bg-sand p-4 text-sm leading-7">{t('smilyPricing.availability')}</p>
    {products.length ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">{Array.from(groups, ([key, variants]) => <ProductGroup key={key} variants={variants} />)}</div> : <p className="py-8 text-sm text-ink-500">{t('brands.drafts.empty')}</p>}
  </section>;
}

export function SmilyProductDetail() {
  const {jan}=useParams();
  const {t}=useTranslation();
  const catalog=useSmilyCatalog();
  const product=catalog.data?.find(item=>item.jan===jan);
  if(catalog.loading)return <main className="page-container py-12" role="status">{t('common.loading')}</main>;
  if(catalog.error)return <main className="page-container py-12"><p>{t('common.error')}</p><button onClick={catalog.retry} className="mt-3 underline">{t('home.retryProducts')}</button></main>;
  if(!product)return <main className="page-container py-12"><p>{t('brands.notFound')}</p><Link to="/brands/smily-method">SMILY METHOD</Link></main>;
  return <ProductDetail key={product.id} catalogProductId={product.id}/>;
}
import ProductImage from './ProductImage';
