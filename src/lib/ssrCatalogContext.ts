import { createContext } from 'react';
import type { CatalogFacets, CatalogPage, CatalogQuery } from './catalogQuery';

export interface PublicCatalogSnapshot {
  facets: CatalogFacets;
  facetsUnavailable?: boolean;
  pages: { query: CatalogQuery; data: CatalogPage }[];
}
export const SsrCatalogContext = createContext<PublicCatalogSnapshot | null>(null);
