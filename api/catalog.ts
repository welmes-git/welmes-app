import { loadPublicCatalogFacets, loadPublicCatalogPage, loadPublicProduct, loadPublicProductsByIds } from '../server/catalog.mjs';
// Keep API compilation independent of the browser's TS module-resolution rules.
type CatalogSort = 'relevance' | 'popular' | 'recent' | 'newest' | 'discount' | 'price-low' | 'price-high';
type CatalogQuery = { search?: string; category?: string | null; brands?: string[] | null; sort?: CatalogSort; limit?: number; offset?: number };

const sorts = new Set(['relevance', 'popular', 'recent', 'newest', 'discount', 'price-low', 'price-high']);
const privateFields = new Set(['stock','supplyChoices','legacy_order_limit','supply_choices','originalPrice', 'wholesalePrice', 'setOptions', 'sdDealerId', 'sdDealerName']);
const cardDetails = new Set(['description', 'descriptionI18n', 'descriptionI18nStatus', 'images']);
const integer = (value: string | null, fallback: number, max: number) => {
  if (value === null) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= max ? parsed : null;
};

/** Shared anonymous reads are safe to cache; member prices never enter this API. */
export function createCatalogHandler({ facets = loadPublicCatalogFacets, page = loadPublicCatalogPage, product = loadPublicProduct, productsByIds = loadPublicProductsByIds } = {}) {
  return async (request: Request): Promise<Response> => {
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    const params = new URL(request.url).searchParams;
    const kind = params.get('kind');
    let value: unknown;
    try {
      if (kind === 'facets') value = { ...await facets(), priceMin: 0, priceMax: 0 };
      else if (kind === 'ids') {
        const raw = params.get('ids') || '';
        if (!/^\d+(?:,\d+)*$/.test(raw)) return Response.json({ error: 'Invalid ids' }, { status: 400 });
        const ids = [...new Set(raw.split(',').map(Number))];
        if (ids.length > 100 || ids.some(id => !Number.isSafeInteger(id) || id <= 0)) return Response.json({ error: 'Invalid ids' }, { status: 400 });
        // Details only for a single product; wishlist batches need small cards.
        const products: ({ id: number; snapshotGeneratedAt?: string } | null)[] = ids.length === 1 ? [await product(ids[0])] : await productsByIds(ids);
        const byId = new Map(products.filter(Boolean).map(item => [item!.id, item]));
        value = ids.map(id => byId.get(id)).filter(Boolean);
      } else if (kind === 'page') {
        const limit = integer(params.get('limit'), 60, 100);
        const offset = integer(params.get('offset'), 0, 1_000_000);
        const search = params.get('search') || '';
        const category = params.get('category') || '';
        const brands = params.getAll('brand');
        const sort = params.get('sort') || 'popular';
        if (!limit || offset === null || search.length > 200 || category.length > 100 || brands.length > 30 || brands.some(brand => brand.length > 150) || !sorts.has(sort)) return Response.json({ error: 'Invalid query' }, { status: 400 });
        const query: CatalogQuery = { limit, offset, search, category: category || null, brands: brands.length ? brands : null, sort: sort as CatalogSort };
        value = await page(query);
      } else return Response.json({ error: 'Unknown catalogue request' }, { status: 400 });
      const body = JSON.stringify(value, (key, item) => privateFields.has(key) || (kind === 'page' && cardDetails.has(key)) ? undefined : item);
      const snapshot = Array.isArray(value) ? value.some(item => item.snapshotGeneratedAt) : Boolean((value as { snapshotGeneratedAt?: string })?.snapshotGeneratedAt);
      // A missing ID yields no row carrying provenance, even when read from the backup.
      const emptyIds = Array.isArray(value) && value.length === 0;
      const source = emptyIds ? 'unconfirmed-empty' : snapshot ? 'saved-public-catalogue' : 'live';
      return new Response(request.method === 'HEAD' ? null : body, { headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': source !== 'live' ? 'public, max-age=0, s-maxage=30, must-revalidate' : 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex',
        'X-Welmes-Catalogue-Source': source,
      } });
    } catch {
      return Response.json({ error: 'Catalogue temporarily unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' } });
    }
  };
}

const serveCatalog = createCatalogHandler();
type Req = { method?: string; url?: string };
type Res = { statusCode: number; setHeader: (key: string, value: string) => void; end: (body?: Uint8Array) => void };
export default async function handler(req: Request | Req, res?: Res) {
  const request = req instanceof Request ? req : new Request(new URL(req.url || '/api/catalog', 'https://www.welmes.business'), { method: req.method });
  const response = await serveCatalog(request);
  if (res) {
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(request.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()));
  }
  return response;
}
