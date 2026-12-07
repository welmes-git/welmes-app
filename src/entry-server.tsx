import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { serverI18n } from './lib/serverI18n';
import { recoveryCopy } from './content/recoveryCopy';
import { I18nextProvider } from 'react-i18next';
import { localeRoute, localePath, LOCALES } from './lib/localeRouting';
export { localeRoute, localePath, LOCALES };
import App from './App';
import ProductDetail from './pages/ProductDetail';
import { SmilyProductDetail } from './components/SmilyProductDrafts';
import Brands from './pages/Brands';
import BrandShop from './pages/BrandShop';
import BuyingGuide from './pages/BuyingGuide';
import Wholesale from './pages/Wholesale';
import About from './pages/About';
import { PublicRouteComponentsProvider } from './context/PublicRouteComponents';
import type { PublicRouteComponents } from './context/PublicRouteComponents';
import { CurrencyProvider } from './context/CurrencyContext';
import { useStore } from './store/useStore';
import type { Product } from './store/useStore';
import {
  buildProductSeo,
  renderProductSeoHead,
  productLocales,
} from './lib/productSeo';
import { productPath } from './lib/productUrl';
import { SsrCatalogContext } from './lib/ssrCatalogContext';
import type { PublicCatalogSnapshot } from './lib/ssrCatalogContext';
import type { CatalogFacets, CatalogQuery } from './lib/catalogQuery';
import { facetsLocally, queryCatalogLocally } from './lib/catalogQuery';
import { brandEntries, brandForPath, brandPath, hasPublicBrandContent } from './lib/brands';
import { wholesalePaths } from './lib/wholesale';
import {
  buildPublicPageSeo,
  renderPublicPageSeoHead,
} from './lib/publicPageSeo';
import { SsrProductContext } from './lib/ssrProductContext';
import {prepareTraditionalChinese} from './lib/traditionalChinese';
export {prepareTraditionalChinese};

const publicRoutes: PublicRouteComponents = { ProductDetail, SmilyProductDetail, Brands, BrandShop, BuyingGuide, Wholesale, About };

export function recoveryPageForServer(locale: string) {
  const instance = serverI18n(locale);
  return { ...(recoveryCopy[locale] || recoveryCopy.en), search: instance.t('common.search'), home: instance.t('common.backToHome') };
}

export function productSeoForServer(
  product: Product,
  origin: string,
  locale = 'en',
) {
  return buildProductSeo(product, origin, locale);
}

export function productSeoHeadForServer(
  product: Product,
  origin: string,
  locale = 'en',
): string {
  return renderProductSeoHead(buildProductSeo(product, origin, locale));
}

export function productLocalesForServer(product: Product) {
  return productLocales(product);
}
export function productPathForServer(product: Product, locale = 'en'): string {
  return localePath(productPath(product), locale);
}

export function renderProductApp(product: Product, url: string): string {
  const route = localeRoute(
    new URL(url, 'https://www.welmes.business').pathname,
  );
  const instance = serverI18n(route.locale);
  const previous = useStore.getState();
  useStore.setState({
    currentUser: null,
    isAuthenticated: false,
    isAdmin: false,
    authLoading: false,
    cart: [],
    wishlist: [],
    notifications: [],
    selectedCurrency: 'JPY',
    toast: null,
  });
  try {
    return renderToString(
      <StrictMode>
        <StaticRouter location={url} basename={route.basename}>
          <I18nextProvider i18n={instance}>
            <SsrProductContext.Provider value={product}>
              <CurrencyProvider>
                <PublicRouteComponentsProvider value={publicRoutes}><App /></PublicRouteComponentsProvider>
              </CurrencyProvider>
            </SsrProductContext.Provider>
          </I18nextProvider>
        </StaticRouter>
      </StrictMode>,
    );
  } finally {
    useStore.setState(previous, true);
  }
}

export function preparePublicCatalog(
  products: Product[],
  url: string,
): PublicCatalogSnapshot {
  const facets = facetsLocally(products, { canSeePrices: false });
  return {
    facets,
    pages: publicCatalogQueriesForServer(facets, url).map((query) => ({
      query,
      data: queryCatalogLocally(products, query, { canSeePrices: false }),
    })),
  };
}

export function publicCatalogQueriesForServer(facets: CatalogFacets, url: string): CatalogQuery[] {
  const parsed = new URL(url, 'https://www.welmes.business');
  const queries: CatalogQuery[] = [];
  if (parsed.pathname === '/') {
    queries.push(
      { sort: 'recent' as const, limit: 12 },
      { sort: 'newest' as const, limit: 12 },
    );
  } else {
    const brand = brandForPath(brandEntries(facets.brands), parsed.pathname);
    if (brand && brand.count > 0) {
      const rawPage = Number(parsed.searchParams.get('page'));
      const page =
        Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 1000000
          ? rawPage
          : 1;
      queries.push({
        brands: brand.aliases,
        category: parsed.searchParams.get('category') || null,
        sort:
          parsed.searchParams.get('sort') === 'recent'
            ? ('recent' as const)
            : ('popular' as const),
        limit: 24,
        offset: (page - 1) * 24,
      });
    }
  }
  return queries;
}

export function publicPathsForServer(products: Product[] | CatalogFacets): string[] {
  const facets = Array.isArray(products) ? facetsLocally(products, { canSeePrices: false }) : products;
  return [
    '/',
    '/brands',
    '/buying-guide',
    '/about',
    '/partners',
    ...wholesalePaths(),
    ...brandEntries(facets.brands).filter(hasPublicBrandContent).map((item) => brandPath(item.name)),
  ];
}

export function publicPageCanonicalPathForServer(pathname: string, snapshot: PublicCatalogSnapshot, locale = 'en'): string | null {
  const brand = brandForPath(brandEntries(snapshot.facets.brands), pathname);
  return brand ? localePath(brandPath(brand.name), locale) : null;
}

export function publicPageSeoForServer(
  pathname: string,
  origin: string,
  snapshot: PublicCatalogSnapshot,
  locale = 'en',
  search = '',
) {
  const seo = buildPublicPageSeo(pathname, origin, snapshot.facets, locale, search);
  return seo ? renderPublicPageSeoHead(seo) : null;
}

export function renderPublicApp(
  snapshot: PublicCatalogSnapshot,
  url: string,
): string {
  const route = localeRoute(
    new URL(url, 'https://www.welmes.business').pathname,
  );
  const instance = serverI18n(route.locale);
  const previous = useStore.getState();
  useStore.setState({
    currentUser: null,
    isAuthenticated: false,
    isAdmin: false,
    authLoading: false,
    cart: [],
    wishlist: [],
    notifications: [],
    selectedCurrency: 'JPY',
    toast: null,
  });
  try {
    return renderToString(
      <StrictMode>
        <StaticRouter location={url} basename={route.basename}>
          <I18nextProvider i18n={instance}>
            <SsrCatalogContext.Provider value={snapshot}>
              <CurrencyProvider>
                <PublicRouteComponentsProvider value={publicRoutes}><App /></PublicRouteComponentsProvider>
              </CurrencyProvider>
            </SsrCatalogContext.Provider>
          </I18nextProvider>
        </StaticRouter>
      </StrictMode>,
    );
  } finally {
    useStore.setState(previous, true);
  }
}
