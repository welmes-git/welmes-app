import {taxonomyAliases} from './searchTaxonomy.ts';
/**
 * Product search matching (Task 9).
 *
 * A single, testable predicate used by the storefront list and the header
 * search so results stay consistent. Matches are case- and hyphen-insensitive
 * and cover the English name, original name, brand, category (product type),
 * tags, search aliases, and the first slice of the description.
 */
import {brandSearchNames} from './brandDisplay.ts';
import type { Product } from '../store/useStore';

/**
 * Normalize a query/haystack for matching:
 *  - NFKD decomposition so full-width / compatibility forms fold to ASCII
 *    (e.g. "ＡＱＵＡ" → "aqua", "ｅｓｓｅｎｃｅ" → "essence").
 *  - Strip combining accent marks so "Bioré" matches "biore".
 *  - Lowercase.
 *  - Treat hyphens, underscores and any common punctuation as spaces so
 *    "SPF50+", "PA++++", "aqua_rich" and "aqua-rich" all normalize cleanly.
 *  - Squeeze runs of whitespace.
 */
export function normalizeSearch(value = ''): string {
  return value
    .normalize('NFKD')
    // Drop combining diacritical marks (accents) left over from NFKD.
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/([0-9])([a-z])/g, '$1 $2')
    .replace(/([a-z])([0-9])/g, '$1 $2')
    // Hyphens/underscores and general punctuation collapse to spaces. This keeps
    // alphanumerics and whitespace only, so "spf50+ pa++++" → "spf 50 pa".
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Fields a query is matched against, pre-normalized. */
export function searchableText(product: Pick<Product,
  'nameEn' | 'name' | 'brand' | 'category' | 'subcategory' | 'tags' | 'searchAliases' | 'description'> & Partial<Pick<Product, 'id' | 'jan' | 'nameI18n'>>): string {
  const parts = [
    product.nameEn,
    product.name,
    ...Object.values(product.nameI18n ?? {}),
    ...brandSearchNames(product.brand),
    product.id?.toString() ?? '',
    product.jan ?? '',
    product.category,
    ...taxonomyAliases(product),
    product.subcategory ?? '',
    ...(product.tags ?? []),
    ...(product.searchAliases ?? []),
    (product.description ?? '').slice(0, 200),
  ];
  return normalizeSearch(parts.join(' '));
}

/**
 * True when every whitespace-separated token in the query appears in the
 * product's searchable text. Multi-token queries are AND-matched so
 * "biore essence" narrows rather than widens.
 */
export function matchesSearch(product: Parameters<typeof searchableText>[0], query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  if (/^[0-9]{8,}$/.test(q)) return product.jan === q || String(product.id) === q;
  const haystack = searchableText(product);
  return q.split(' ').slice(0, 10).every((token) => haystack.includes(token));
}

/** Higher scores favor exact identifiers and names over descriptive matches. */
export function searchRelevance(product: Parameters<typeof searchableText>[0], query: string): number {
  const q = normalizeSearch(query.slice(0, 200));
  if (!q) return 0;
  const names = [product.name, product.nameEn, ...Object.values(product.nameI18n ?? {})].map(value => normalizeSearch(value));
  const nameText = names.join(' '), brandText = brandSearchNames(product.brand).map(normalizeSearch).join(' ');
  const exact = String(product.id) === q || (product.jan && normalizeSearch(product.jan) === q) ? 2000 : names.includes(q) ? 1000 : normalizeSearch(product.brand) === q ? 800 : 0;
  return exact + (nameText.includes(q) ? 400 : 0) + q.split(' ').slice(0, 10).reduce((score, token) => score + (nameText.includes(token) ? 30 : 0) + (brandText.includes(token) ? 10 : 0), 0);
}
