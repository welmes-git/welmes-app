import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/useStore';
import type { Product } from '../store/useStore';
import * as db from '../lib/db';
import { CatalogCacheInvalidatedError, catalogQueryKey, isPublicCatalogKey, loadCached, peekCached, peekStaleCached } from '../lib/catalogCache';
import type { AdminProductQuery, CatalogFacets, CatalogPage, CatalogQuery } from '../lib/catalogQuery';
import { SsrCatalogContext } from '../lib/ssrCatalogContext';
import { SsrProductContext } from '../lib/ssrProductContext';

export interface AsyncState<T> {
  data: T | undefined;
  loading: boolean;
  error: boolean;
  retry?: () => void;
}

/**
 * Who is asking — part of every cache key, because the same query returns
 * prices for approved members and none for guests.
 */
function useViewerKey(): string {
  const version = useStore((s) => s.catalogVersion);
  const viewer = useStore((s) => (s.currentUser ? `${s.currentUser.id}:${s.currentUser.status}:${s.isAdmin ? 'a' : ''}` : 'anon'));
  return `${version}|${viewer}`;
}

/**
 * Cached async read keyed by `key` (null = don't load). With `keepPrevious`,
 * the last resolved value stays visible while the next key loads, so paging
 * swaps content instead of flashing a skeleton.
 */
export function useCachedQuery<T>(key: string | null, load: () => Promise<T>, { keepPrevious = false } = {}): AsyncState<T> {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: boolean }>({ key: null });
  const [previousKey, setPreviousKey] = useState<string | null>(null);

  const [retryVersion, setRetryVersion] = useState(0);
  const fresh = key !== null && peekCached(key).hit;
  const retry = useCallback(() => {
    setState({ key: null });
    setRetryVersion(value => value + 1);
  }, []);
  useEffect(() => {
    if (!key) return;
    const cached = peekCached<T>(key);
    if (cached.hit) {
      const timer = window.setTimeout(() => {
        setPreviousKey(key);
        setState(current => current.key === key && current.data === cached.value && !current.error ? current : { key, data: cached.value });
      }, 0);
      return () => window.clearTimeout(timer);
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = (number: number) => {
      loadCached(key, load).then(
        (data) => { if (alive) { setState({ key, data }); setPreviousKey(key); } },
        (error) => {
          if (!alive) return;
          if (error instanceof CatalogCacheInvalidatedError) { setRetryVersion(value => value + 1); return; }
          const transient = /timeout|failed to fetch|networkerror|load failed|fetch failed|temporarily|statement timeout/i.test(String(error));
          if (transient && number < 2) {
            timer = setTimeout(() => attempt(number + 1), number === 0 ? 1000 : 2500);
          } else { console.error('[catalog]', error); setState({ key, error: true }); }
        },
      );
    };
    attempt(0);
    return () => { alive = false; clearTimeout(timer); };
    // `load` is derived from `key`; re-running on its identity would refetch every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, retryVersion, fresh]);

  useEffect(() => {
    // Check only when the user returns. No background catalogue polling.
    const refreshExpired = () => {
      if (key && document.visibilityState === 'visible' && !peekCached(key).hit) setRetryVersion(value => value + 1);
    };
    window.addEventListener('focus', refreshExpired);
    document.addEventListener('visibilitychange', refreshExpired);
    return () => {
      window.removeEventListener('focus', refreshExpired);
      document.removeEventListener('visibilitychange', refreshExpired);
    };
  }, [key]);

  if (!key) return { data: undefined, loading: false, error: false, retry };
  const cached = peekCached<T>(key);
  if (cached.hit) return { data: cached.value, loading: false, error: false, retry };
  const stale = peekStaleCached<T>(key);
  // Previous pages are usable only in the same catalogue version and viewer scope.
  const sameViewer = previousKey?.split('|').slice(1, 3).join('|') === key.split('|').slice(1, 3).join('|');
  const previous = keepPrevious && sameViewer && previousKey ? peekStaleCached<T>(previousKey).value : undefined;
  // Keep the current member's mounted screen during its refresh. This is not
  // shared stale storage: a changed viewer/version or a failed request drops it.
  const refreshingPrivate = !isPublicCatalogKey(key) && state.key === key && !state.error ? state.data : undefined;
  const visible = stale.hit ? stale.value : refreshingPrivate ?? previous;
  if (state.key === key && state.error) return { data: visible, loading: false, error: true, retry };
  return { data: visible, loading: visible === undefined, error: false, retry };
}

/** One storefront page. */
export function useCatalogPage(query: CatalogQuery | null, options?: { keepPrevious?: boolean }): AsyncState<CatalogPage> {
  const viewer = useViewerKey();
  const key = query ? `list|${viewer}|${catalogQueryKey(query)}` : null;
  const result = useCachedQuery(key, () => db.fetchCatalogPage(query!), options);
  const snapshot = useContext(SsrCatalogContext);
  const fallback = !useStore(s => s.currentUser) && query ? snapshot?.pages.find(page => catalogQueryKey(page.query) === catalogQueryKey(query))?.data : undefined;
  return result.data || !fallback ? result : { ...result, data: fallback, loading: false, error: result.error && !fallback.items.length };
}

export function useCatalogFacets(): AsyncState<CatalogFacets> {
  const viewer = useViewerKey();
  const result = useCachedQuery(`facets|${viewer}`, db.fetchCatalogFacets);
  const snapshot = useContext(SsrCatalogContext);
  const anonymous = !useStore(s => s.currentUser);
  return result.data || !snapshot || snapshot.facetsUnavailable || !anonymous ? result : { data: snapshot.facets, loading: false, error: false };
}

/** Specific products, in the order given. */
export function useProductsByIds(ids: number[], options?: { keepPrevious?: boolean }): AsyncState<Product[]> {
  const viewer = useViewerKey();
  const uniqueIds = [...new Set(ids)];
  const idKey = uniqueIds.join(',');
  const key = `ids|${viewer}|${idKey}`;
  return useCachedQuery(key, () => (uniqueIds.length ? db.fetchProductsByIds(uniqueIds) : Promise.resolve([])), options);
}

/**
 * One product for the detail page. The SSR payload (no prices, no set
 * options) is shown until the real row arrives, and must then give way to it.
 */
export function useProduct(id: number): AsyncState<Product> & { placeholder: boolean } {
  const ssrProduct = useContext(SsrProductContext);
  const valid = Number.isSafeInteger(id) && id > 0;
  const ids = useMemo(() => (valid ? [id] : []), [id, valid]);
  const { data, loading, error } = useProductsByIds(ids);
  const fetched = data?.[0];
  const placeholder = ssrProduct && ssrProduct.id === id ? ssrProduct : undefined;
  return {
    data: fetched ?? (data ? undefined : placeholder),
    loading: valid && loading,
    error,
    placeholder: !fetched && !!placeholder && !data,
  };
}

export function useAdminProductPage(query: AdminProductQuery | null, options?: { keepPrevious?: boolean }): AsyncState<CatalogPage> {
  const viewer = useViewerKey();
  const key = query ? `admin|${viewer}|${catalogQueryKey(query)}` : null;
  return useCachedQuery(key, () => db.fetchAdminProductPage(query!), options);
}

export function useAdminProductCounts(): AsyncState<{ total: number; active: number }> {
  const viewer = useViewerKey();
  return useCachedQuery(`admin-counts|${viewer}`, db.fetchAdminProductCounts);
}

/** Debounced copy of a value (search boxes, price slider). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

export function useSmilyCatalog(): AsyncState<Product[]> {
 const viewer=useViewerKey();
 return useCachedQuery(`smily|${viewer}`,db.fetchSmilyCatalog);
}
