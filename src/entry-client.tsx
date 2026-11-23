import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import './index.css';
// Scoped editorial styles must be in the initial CSS to avoid unstyled SSR content.
import './pages/about.css';
import i18n, { i18nReady } from './i18n';
import {localeRoute} from './lib/localeRouting';
import {prepareTraditionalChinese} from './lib/traditionalChinese';
import App from './App';
import ScrollManager from './components/ScrollManager';
import { CurrencyProvider } from './context/CurrencyContext';
import type { Product } from './store/useStore';
import { SsrCatalogContext } from './lib/ssrCatalogContext';
import type { PublicCatalogSnapshot } from './lib/ssrCatalogContext';
import { SsrProductContext } from './lib/ssrProductContext';

declare global {
  interface Window { __WELMES_SSR_PRODUCT__?: Product; __WELMES_SSR_CATALOG__?: PublicCatalogSnapshot }
}

const legacyHash = window.location.hash;
if (legacyHash.startsWith('#/')) {
  window.history.replaceState(null, '', legacyHash.slice(1));
}

async function mountClientApp() {
  await i18nReady;
  const locale = localeRoute(window.location.pathname).locale;
  const translated = i18n.hasResourceBundle(locale, 'translation');
  // A failed locale download must not produce a blank page or hydrate English over translated SSR.
  if (!translated) await i18n.changeLanguage('en');
  if (locale === 'zh-TW') await prepareTraditionalChinese();
// The SSR product reaches ProductDetail through SsrProductContext (useProduct).
const ssrProduct = window.__WELMES_SSR_PRODUCT__;

const tree = (
  <StrictMode>
    <BrowserRouter basename={localeRoute(window.location.pathname).basename}>
      <ScrollManager />
      <SsrCatalogContext.Provider value={window.__WELMES_SSR_CATALOG__ ?? null}>
      <SsrProductContext.Provider value={ssrProduct ?? null}>
        <CurrencyProvider>
          <App />
        </CurrencyProvider>
      </SsrProductContext.Provider>
      </SsrCatalogContext.Provider>
    </BrowserRouter>
  </StrictMode>
);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
if (translated && (ssrProduct || window.__WELMES_SSR_CATALOG__)) hydrateRoot(root, tree);
else createRoot(root).render(tree);


}
void mountClientApp();
