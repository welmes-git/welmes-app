import { createContext, createElement, lazy, useContext } from 'react';
import type { ComponentType } from 'react';
import PublicRouteLoadBoundary from '../components/PublicRouteLoadBoundary';

export interface PublicRouteComponents {
  ProductDetail: ComponentType;
  SmilyProductDetail: ComponentType;
  Brands: ComponentType;
  BrandShop: ComponentType;
  BuyingGuide: ComponentType;
  Wholesale: ComponentType;
  About: ComponentType;
}

// The server supplies eager implementations before renderToString. In a browser,
// only the selected route is downloaded, and App's existing Suspense boundary
// keeps the server-rendered content until the route can hydrate.
function deferredRoute(loader: () => Promise<{ default: ComponentType }>): ComponentType {
  const Page = lazy(loader);
  return function DeferredPublicRoute() {
    return createElement(PublicRouteLoadBoundary, null, createElement(Page));
  };
}
const browserRoutes: PublicRouteComponents = {
  ProductDetail: deferredRoute(() => import('../pages/ProductDetail')),
  SmilyProductDetail: deferredRoute(() => import('../components/SmilyProductDrafts').then(module => ({ default: module.SmilyProductDetail }))),
  Brands: deferredRoute(() => import('../pages/Brands')),
  BrandShop: deferredRoute(() => import('../pages/BrandShop')),
  BuyingGuide: deferredRoute(() => import('../pages/BuyingGuide')),
  Wholesale: deferredRoute(() => import('../pages/Wholesale')),
  About: deferredRoute(() => import('../pages/About')),
};

const Context = createContext<PublicRouteComponents>(browserRoutes);
export const PublicRouteComponentsProvider = Context.Provider;
export const usePublicRouteComponents = () => useContext(Context);
