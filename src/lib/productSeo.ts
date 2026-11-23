import { brandDisplayName } from './brandDisplay.ts';
import { LOCALES, localePath } from './localeRouting.ts';
import { localizedSections, sourceSections } from './productDescription.ts';
import type { Product } from '../store/useStore';
import { productPath } from './productUrl.ts';
import { localizedName } from './productName.ts';

const JAPANESE_RE = /[\u3040-\u30ff\u3400-\u9fff]/u;
const APPROVED = new Set(['auto_approved', 'human_approved']);

export interface ProductSeoContract {
  alternates?: { language: string; href: string }[];
  title: string;
  description: string;
  canonical: string;
  robots: 'index,follow' | 'noindex,follow' | 'noindex,nofollow';
  indexable: boolean;
  image: string;
  imageAlt: string;
  jsonLd: Record<string, unknown>[];
}

function plainText(value = ''): string {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function trimAtWord(value: string, max: number): string {
  if (value.length <= max) return value;
  const sliced = value.slice(0, max + 1);
  const cut = sliced.lastIndexOf(' ');
  return `${sliced.slice(0, cut > max * 0.6 ? cut : max).replace(/[\s,;:-]+$/, '')}…`;
}

export function normalizeSiteOrigin(value = ''): string {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol))
      throw new Error('invalid protocol');
    return ['welmes.com', 'www.welmes.com'].includes(url.hostname)
      ? 'https://www.welmes.business'
      : url.origin;
  } catch {
    return 'https://www.welmes.business';
  }
}

export function isProductIndexable(
  product: Pick<Product, 'status' | 'nameEnStatus' | 'nameEn' | 'seoSlug'>,
): boolean {
  return (
    product.status === 'active' &&
    APPROVED.has(product.nameEnStatus ?? '') &&
    Boolean(product.seoSlug) &&
    Boolean(product.nameEn) &&
    !JAPANESE_RE.test(product.nameEn)
  );
}

function gtinProperty(jan?: string): Record<string, string> {
  if (!jan || !/^\d{8,14}$/.test(jan)) return {};
  const key = `gtin${jan.length}`;
  if (!['gtin8', 'gtin12', 'gtin13', 'gtin14'].includes(key)) return {};
  return { [key]: jan };
}

export function productLocaleReady(product: Product, locale: string): boolean {
  if (product.seoReadinessVersion === 2) {
    return product.status === 'active' && Boolean(product.seoSlug) && Boolean(product.seoLanguages?.includes(locale));
  }
  if (!isProductIndexable(product)) return false;
  // Filipino product copy currently uses English as a display fallback. Do not
  // advertise it to crawlers as a fully translated Filipino product page.
  if (locale === 'fil') return false;
  if (product.seoLanguages) return product.seoLanguages.includes(locale);
  if (locale === 'en') return true; // Preserve existing English SEO eligibility.
  if (locale === 'ja')
    return Boolean(product.name.trim() && product.description.trim());
  if (
    !['auto_approved', 'human_locked'].includes(
      product.descriptionI18nStatus || '',
    )
  )
    return false;
  if (!product.nameI18n?.[locale]?.trim()) return false;
  const sections = localizedSections(product.descriptionI18n, locale);
  if (!sections?.length) return false;
  const source = sourceSections(product.description);
  return (
    Boolean(source?.length) &&
    source!.every(
      (section) =>
        !section.key ||
        Boolean(product.descriptionI18n?.[locale]?.[section.key]?.trim()),
    ) &&
    (product.descriptionI18n?.[locale]?.extras?.filter((e) => e.value?.trim())
      .length || 0) >= source!.filter((s) => !s.key).length
  );
}
export function productLocales(product: Product) {
  return LOCALES.filter((locale) => productLocaleReady(product, locale));
}

export function buildProductSeo(
  product: Product,
  siteOrigin: string,
  locale = 'en',
): ProductSeoContract {
  const origin = normalizeSiteOrigin(siteOrigin);
  const canonical = `${origin}${localePath(productPath(product), locale)}`;
  const name = localizedName(product, locale);
  const sections =
    locale === 'ja'
      ? sourceSections(product.description)
      : localizedSections(product.descriptionI18n, locale);
  const translatedDescription = sections?.map((s) => s.value).join(' ') || '';
  const legacyEnglish = locale === 'en' && isProductIndexable(product);
  const fallbackDescription = `${name} by ${brandDisplayName(product.brand, locale)}. ${product.category} product supplied by WELMES for verified wholesale buyers.`;
  const description = trimAtWord(
    plainText(
      legacyEnglish
        ? product.seoDescription || fallbackDescription
        : translatedDescription || fallbackDescription,
    ),
    160,
  );
  const rawTitle = plainText(
    legacyEnglish
      ? product.seoTitle || `${product.nameEn} Wholesale | WELMES`
      : `${name} ${({en:'Wholesale',ja:'卸売',ko:'도매',zh:'批发','zh-TW':'批發',vi:'bán sỉ',th:'ขายส่ง',id:'Grosir',fil:'Pakyawan',es:'al por mayor',fr:'en gros',de:'Großhandel',ru:'оптом'} as Record<string,string>)[locale] || ''} | WELMES`,
  );
  const title = trimAtWord(rawTitle, 70);
  const image = product.image
    ? new URL(product.image, origin).href
    : `${origin}/welmes-product.png`;
  const indexable =
    productLocaleReady(product, locale) &&
    Boolean(name?.trim()) &&
    Boolean(description) &&
    (locale !== 'en' || !JAPANESE_RE.test(description));

  const productLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    inLanguage: locale,
    description,
    image: (product.images?.length ? product.images : [image]).map(
      (value) => new URL(value, origin).href,
    ),
    sku: String(product.id),
    brand: { '@type': 'Brand', name: brandDisplayName(product.brand, locale), alternateName: product.brand },
    category: product.subcategory || product.category,
    url: canonical,
    ...gtinProperty(product.jan),
  };
  if (product.reviews > 0 && product.rating > 0 && product.rating <= 5) {
    productLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.rating,
      reviewCount: product.reviews,
      bestRating: 5,
      worstRating: 1,
    };
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
      {
        '@type': 'ListItem',
        position: 2,
        name: product.category,
        item: `${origin}/products?category=${encodeURIComponent(product.category)}`,
      },
      { '@type': 'ListItem', position: 3, name, item: canonical },
    ],
  };
  const organizationLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'WELMES',
    url: origin,
  };

  return {
    alternates: productLocales(product)
      .map((language) => ({
        language: String(language),
        href: `${origin}${localePath(productPath(product), language)}`,
      }))
      .concat(productLocales(product).length ? [{
        language:'x-default',
        href:`${origin}${localePath(productPath(product),productLocaleReady(product,'en')?'en':productLocales(product)[0])}`,
      }] : []),
    title,
    description,
    canonical,
    robots: indexable ? 'index,follow' : 'noindex,nofollow',
    indexable,
    image,
    imageAlt: `${name} — WELMES`,
    jsonLd: [productLd, breadcrumbLd, organizationLd],
  };
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/-->/g, '--\\u003e');
}

export function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderProductSeoHead(seo: ProductSeoContract): string {
  const esc = escapeHtmlAttribute;
  return [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${esc(seo.description)}">`,
    `<meta name="robots" content="${seo.robots}">`,
    `<link rel="canonical" href="${esc(seo.canonical)}">`,
    ...(seo.alternates || []).map(
      (link) =>
        `<link rel="alternate" hreflang="${esc(link.language)}" href="${esc(link.href)}">`,
    ),
    `<meta property="og:type" content="product">`,
    `<meta property="og:site_name" content="WELMES">`,
    `<meta property="og:title" content="${esc(seo.title)}">`,
    `<meta property="og:description" content="${esc(seo.description)}">`,
    `<meta property="og:url" content="${esc(seo.canonical)}">`,
    `<meta property="og:image" content="${esc(seo.image)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(seo.title)}">`,
    `<meta name="twitter:description" content="${esc(seo.description)}">`,
    `<meta name="twitter:image" content="${esc(seo.image)}">`,
    ...seo.jsonLd.map(
      (item) =>
        `<script type="application/ld+json" data-welmes-jsonld="true">${safeJsonLd(item)}</script>`,
    ),
  ].join('\n');
}
