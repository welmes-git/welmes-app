import type { CatalogFacets, CatalogPage, CatalogQuery } from './catalogQuery';
import type { Product } from '../store/useStore';

/** The endpoint contains public fields only. Zero placeholders stay local. */
function publicProduct(product: Product): Product {
  return { ...product, publicOnly: true, originalPrice: 0, wholesalePrice: 0, setOptions: [] };
}
export function shouldUseSharedPublicCatalog(hostname: string, hasSession: boolean) {
  return !hasSession && ['welmes.business', 'www.welmes.business'].includes(hostname);
}
export async function fetchPublicCatalog(kind: 'facets', query?: undefined): Promise<CatalogFacets>;
export async function fetchPublicCatalog(kind: 'page', query: CatalogQuery): Promise<CatalogPage>;
export async function fetchPublicCatalog(kind: 'ids', query: number[]): Promise<Product[]>;
export async function fetchPublicCatalog(kind: 'facets' | 'page' | 'ids', query?: CatalogQuery | number[]): Promise<CatalogFacets | CatalogPage | Product[]> {
  const params = new URLSearchParams({ kind });
  if (kind === 'ids') params.set('ids', (query as number[]).join(','));
  if (kind === 'page') {
    const page = query as CatalogQuery;
    for (const key of ['search', 'category', 'sort', 'limit', 'offset'] as const) if (page[key] != null) params.set(key, String(page[key]));
    for (const brand of page.brands || []) params.append('brand', brand);
  }
  const response = await fetch(`/api/catalog?${params}`, { signal: AbortSignal.timeout(10_000), credentials: 'omit' });
  if (!response.ok) throw new Error(`Public catalogue temporarily unavailable (${response.status})`);
  const value = await response.json();
  if (kind === 'ids') return (value as Product[]).map(publicProduct);
  if (kind === 'page') return { ...value, items: (value.items as Product[]).map(publicProduct) };
  return value;
}
