/** Bounded, viewer-scoped request cache. Never persist member prices to disk. */
export const PUBLIC_CATALOG_TTL = 5 * 60_000;
export const PRIVATE_CATALOG_TTL = 30_000;
const PUBLIC_STALE_WINDOW = 60 * 60_000;

export function isPublicCatalogKey(key: string): boolean {
  const [kind, , viewer] = key.split('|');
  return viewer === 'anon' && ['list', 'ids', 'facets', 'smily'].includes(kind);
}

export class CatalogCacheInvalidatedError extends Error {
  constructor() { super('Catalogue request invalidated'); this.name = 'CatalogCacheInvalidatedError'; }
}

/** Filter sets may be reordered; ordered product/wishlist IDs use their own key. */
export function catalogQueryKey(query: object): string {
  return JSON.stringify(Object.fromEntries(Object.entries(query)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => [key, Array.isArray(value) && ['brands', 'ids'].includes(key)
      ? [...new Set(value)].sort((a, b) => typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b)))
      : value])));
}

export function createCatalogCache({ now = Date.now, capacity = 200 } = {}) {
  const values = new Map<string, { value: unknown; expiresAt: number; staleUntil: number }>();
  const inflight = new Map<string, Promise<unknown>>();
  let generation = 0;

  function peek<T>(key: string, allowStale = false): { hit: boolean; value?: T } {
    const entry = values.get(key);
    if (!entry) return { hit: false };
    if (now() >= (allowStale ? entry.staleUntil : entry.expiresAt)) {
      if (now() >= entry.staleUntil) values.delete(key);
      return { hit: false };
    }
    return { hit: true, value: entry.value as T };
  }

  function load<T>(key: string, loader: () => Promise<T>): Promise<T> {
    const cached = peek<T>(key);
    if (cached.hit) return Promise.resolve(cached.value as T);
    const pending = inflight.get(key);
    if (pending) return pending as Promise<T>;
    const startedIn = generation;
    const promise = Promise.resolve().then(loader).then(value => {
      // Both checks matter: an old completion must not overwrite or delete a new request.
      if (startedIn !== generation || inflight.get(key) !== promise) throw new CatalogCacheInvalidatedError();
      const publicRead = isPublicCatalogKey(key);
      const expiresAt = now() + (publicRead ? PUBLIC_CATALOG_TTL : PRIVATE_CATALOG_TTL);
      values.delete(key);
      values.set(key, { value, expiresAt, staleUntil: expiresAt + (publicRead ? PUBLIC_STALE_WINDOW : 0) });
      if (values.size > capacity) values.delete(values.keys().next().value as string);
      return value;
    }).finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });
    inflight.set(key, promise);
    return promise;
  }

  return {
    peekCached: <T>(key: string) => peek<T>(key),
    peekStaleCached: <T>(key: string) => peek<T>(key, isPublicCatalogKey(key)),
    loadCached: load,
    clearCatalogCache() { generation++; values.clear(); inflight.clear(); },
  };
}

const cache = createCatalogCache();
export const { peekCached, peekStaleCached, loadCached, clearCatalogCache } = cache;
