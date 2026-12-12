import { LOCALES, localePath, localeRoute } from './localeRouting.ts';
import type { CatalogFacets } from './catalogQuery';
import { brandEntries, brandForPath, brandPath, hasPublicBrandContent } from './brands.ts';
import { getWholesalePage } from './wholesale.ts';
import { publicSeoCopy, aboutSeoCopy } from '../content/publicSeoCopy.ts';
import { company } from '../content/company.ts';
import { buyingGuide } from '../content/buyingGuide.ts';
import { normalizeSiteOrigin, renderProductSeoHead } from './productSeo.ts';
import type { ProductSeoContract } from './productSeo.ts';

export function buildPublicPageSeo(
  pathname: string,
  siteOrigin: string,
  facets?: CatalogFacets,
  locale = 'en',
  search = '',
): ProductSeoContract | null {
  const origin = normalizeSiteOrigin(siteOrigin);
  const parsed = new URL(pathname + search, origin);
  pathname = localeRoute(parsed.pathname).path;
  const language = LOCALES.find(item => item.toLowerCase() === locale.toLowerCase())
    || LOCALES.find(item => item === locale.split('-')[0]) || 'en';
  const guide = buyingGuide[language] || buyingGuide.en;
  const copy = publicSeoCopy[language] || publicSeoCopy.en;
  const wholesale = getWholesalePage(pathname, language);
  let title: string;
  let description: string;
  let canonicalPath = pathname;
  let indexable = true;
  let canonicalSearch = '';
  if (pathname === '/') {
    title = `${copy[0]} | WELMES`;
    description = copy[1];
  } else if (pathname === '/brands') {
    title = `${copy[2]} | WELMES`;
    description = copy[3];
  } else if (pathname === '/buying-guide') {
    title = guide.title;
    description = guide.intro;
  } else if (pathname === '/about') {
    title = aboutSeoCopy[language].title;
    description = aboutSeoCopy[language].description;
  } else if (pathname === '/partners') {
    title = 'WELMES Partners | Affiliate program';
    description = 'WELMES Partners for members, creators and businesses worldwide. Review application requirements, current availability and advertising guidance.';
  } else if (wholesale) {
    title = wholesale.seoTitle;
    description = wholesale.description;
  } else {
    const brand = brandForPath(brandEntries(facets?.brands || [], language), pathname);
    if (!brand) return null;
    canonicalPath = brandPath(brand.name);
    title = `${brand.displayName} ${copy[4]} | WELMES`;
    description = copy[5].replace('{brand}', brand.displayName);
    indexable = hasPublicBrandContent(brand);
    const filtered = ['category', 'sort'].some(key => parsed.searchParams.has(key));
    const pageValue = parsed.searchParams.get('page');
    const page = Number(pageValue);
    const validPage = Number.isSafeInteger(page) && page > 0 && page <= Math.max(1, Math.ceil(brand.count / 24));
    if (filtered || (pageValue !== null && !validPage)) indexable = false;
    if (!filtered && validPage && page > 1) {
      canonicalSearch = `?page=${page}`;
      title = `${title} · ${page}`;
    }
  }
  const canonical = `${origin}${localePath(canonicalPath, language)}${canonicalSearch}`;
  const organization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: company.brand,
    legalName: company.legalName,
    url: origin,
    email: company.email,
    telephone: company.telephone,
    ...(pathname === '/about' ? {
      address: { '@type': 'PostalAddress', ...company.address },
      foundingDate: company.foundingDate,
      identifier: {
        '@type': 'PropertyValue',
        propertyID: 'Japan corporate number (法人番号)',
        value: company.companyRegistrationNumber,
      },
    } : {}),
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      url: `${origin}/support`,
      email: company.email,
      telephone: company.telephone,
    },
  };
  const jsonLd: Record<string, unknown>[] = [
    organization,
    {
      '@context': 'https://schema.org',
      '@type': pathname === '/about' ? 'AboutPage' : pathname.startsWith('/brands') || wholesale ? 'CollectionPage' : 'WebPage',
      '@id': `${canonical}#webpage`,
      name: title,
      description,
      inLanguage: language,
      url: canonical,
      publisher: { '@id': organization['@id'] },
    },
  ];
  if (pathname === '/') jsonLd.push({
    '@context': 'https://schema.org', '@type': 'WebSite',
    '@id': `${origin}/#website`, name: 'WELMES', url: origin,
    publisher: { '@id': organization['@id'] },
  });
  else jsonLd.push({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'WELMES', item: `${origin}${localePath('/', language)}` },
      ...(wholesale?.category ? [{ '@type': 'ListItem', position: 2, name: wholesale.copy.hubTitle, item: `${origin}${localePath('/wholesale', language)}` }] : []),
      { '@type': 'ListItem', position: wholesale?.category ? 3 : 2, name: pathname === '/about' ? aboutSeoCopy[language].label : title, item: canonical },
    ],
  });
  if (pathname === '/buying-guide')
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: language,
      mainEntity: guide.faq.map(([question, answer]) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    });
  if (wholesale) jsonLd.push({
    '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: language,
    mainEntity: wholesale.faq.map(([question, answer]) => ({
      '@type': 'Question', name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  });
  return {
    alternates: indexable ? LOCALES.map((locale) => ({
      language: String(locale),
      href: `${origin}${localePath(canonicalPath, locale)}${canonicalSearch}`,
    })).concat([{ language: 'x-default', href: `${origin}${canonicalPath}${canonicalSearch}` }]) : [],
    title,
    description,
    canonical,
    robots: indexable ? 'index,follow' : 'noindex,follow',
    indexable,
    image: `${origin}${pathname === '/about' ? '/about/welmes-about-og.png' : wholesale?.category?.image || '/hero/hero-poster.jpg'}`,
    imageAlt: pathname === '/about' ? aboutSeoCopy[language].label : 'WELMES Japanese products wholesale',
    jsonLd,
  };
}

export function renderPublicPageSeoHead(seo: ProductSeoContract): string {
  return renderProductSeoHead(seo).replace(
    'property="og:type" content="product"',
    'property="og:type" content="website"',
  ) + (seo.jsonLd.some(item => item['@type'] === 'WebSite') ? '\n<link rel="preload" as="image" href="/hero/hero-poster.jpg" fetchpriority="high" data-welmes-preload="true">' : '');
}
