import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useCatalogFacets } from '../hooks/useCatalog';
import { buildPublicPageSeo, renderPublicPageSeoHead } from '../lib/publicPageSeo';

export default function PublicPageSeo() {
  const { i18n } = useTranslation();
  const { pathname, search } = useLocation();
  const facets = useCatalogFacets();
  useEffect(() => {
    if (/^\/products\/\d|^\/product\/\d|^\/brands\/smily-method\/products\//.test(pathname)) return;
    const seo = buildPublicPageSeo(pathname, window.location.origin, facets.data, i18n.language, search);
    const head = document.head;
    head.querySelectorAll('meta[name="description"],meta[name="robots"],meta[property^="og:"],meta[name^="twitter:"],link[rel="canonical"],link[hreflang],link[data-welmes-preload],script[data-welmes-jsonld]').forEach(node => node.remove());
    if (!seo) {
      document.title = 'WELMES Business';
      const robots = document.createElement('meta'); robots.name = 'robots'; robots.content = 'noindex,follow'; head.appendChild(robots);
      return;
    }
    const parsed = new DOMParser().parseFromString(`<head>${renderPublicPageSeoHead(seo)}</head>`, 'text/html');
    document.title = seo.title;
    for (const node of Array.from(parsed.head.children)) if (node.tagName !== 'TITLE') head.appendChild(document.importNode(node, true));
  }, [pathname, search, facets.data, i18n.language]);
  return null;
}
