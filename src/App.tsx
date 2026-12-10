import BuyerSupportWidget from './components/support/BuyerSupport';
import TrafficPreferences from './components/analytics/TrafficPreferences';
import { useEffect, useEffectEvent, useRef, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useParams, useNavigate, useLocation } from 'react-router-dom';
import { useStore } from './store/useStore';
import { supabase } from './lib/supabase';
import { productPath } from './lib/productUrl';
import { useProduct } from './hooks/useCatalog';
import { markRecovery, clearRecovery } from './lib/passwordRecovery';
import ClientPreferences from './components/ClientPreferences';
import LanguageRecommendation from './components/LanguageRecommendation';
import Header from './components/Header';
import Footer from './components/Footer';
import Toast from './components/Toast';
import { usePublicRouteComponents } from './context/PublicRouteComponents';
import ProtectedRoute from './components/ProtectedRoute';
import NotFound from './pages/NotFound';

const Legal = lazy(() => import('./pages/Legal'));
import Home from './pages/Home';
import Partners from './pages/Partners';
import PublicPageSeo from './components/PublicPageSeo';
const ProductList = lazy(() => import('./pages/ProductList'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const AdminLanguageProvider = lazy(() => import('./components/admin/AdminLanguageProvider'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminSupply = lazy(() => import('./pages/AdminSupply'));
const OperationsHealth = lazy(() => import('./pages/OperationsHealth'));
const ProductReview = lazy(() => import('./pages/ProductReview'));
const Fulfilments = lazy(() => import('./pages/Fulfilments'));
const SupplyEvidence = lazy(() => import('./pages/SupplyEvidence'));
const CommerceMetrics = lazy(() => import('./pages/CommerceMetrics'));
const Quotations = lazy(() => import('./pages/Quotations'));
const TradeDocuments = lazy(() => import('./pages/TradeDocuments'));
const CustomerSupport = lazy(() => import('./pages/CustomerSupport'));
const Checkout = lazy(() => import('./pages/Checkout'));
const MyAccount = lazy(() => import('./pages/MyAccount'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const PendingApproval = lazy(() => import('./pages/PendingApproval'));
const OrderPrint = lazy(() => import('./pages/OrderPrint'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const AuthCallback = lazy(() => import('./pages/AuthCallback'));

/**
 * Legacy `/product/:id` → canonical `/products/{id}/{slug}` redirect.
 * The id is the authoritative key; we look the product up to build a slug and
 * replace the history entry so the old URL never stays in the address bar.
 */
function LegacyProductRedirect() {
  const { id } = useParams<{ id: string }>();
  // ProductDetail looks the product up by id and fixes the slug itself.
  const { data: product, loading } = useProduct(Number(id));
  if (loading) return null;
  if (!product) return <Navigate to={`/products/${id}`} replace />;
  return <Navigate to={productPath(product)} replace />;
}

function App() {
  const {ProductDetail,SmilyProductDetail,Brands,BrandShop,BuyingGuide,Wholesale,About}=usePublicRouteComponents();
  const initAuth = useStore(state => state.initAuth);
  const navigate = useNavigate();

  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const openRecovery = useEffectEvent(() => navigate('/reset-password', { replace: true }));

  useEffect(() => {
    void initAuth(previousPath.current === pathname ? undefined : 'navigation');
    previousPath.current = pathname;
  }, [initAuth, pathname]);

  useEffect(() => {
    // Keep auth state in sync with Supabase session changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') {
        // Run outside the auth callback so Supabase's session lock is released.
        setTimeout(() => {
          if (window.location.pathname === '/auth/callback') return;
          void useStore.getState().initAuth();
          if (session?.access_token && window.location.pathname !== '/auth/callback') void fetch('/api/affiliate-signup', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ action: 'complete' }) }).catch(() => {});
        }, 0);
      }
      if (event === 'SIGNED_OUT') {
        clearRecovery();
        useStore.getState().clearAuth();
      }
      if (event === 'PASSWORD_RECOVERY') {
        // Supabase has consumed the recovery token from the URL and given us a
        // session — send the user somewhere they can actually set a password.
        if (session) markRecovery(session.user.id, session.expires_at || Math.floor(Date.now() / 1000) + 3600);
        openRecovery();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <TrafficPreferences />
      <Suspense fallback={<main className="min-h-[50vh] flex items-center justify-center" aria-busy="true">Loading…</main>}>
        <Routes>
        {/* Admin route without header/footer */}
        <Route path="/admin" element={<AdminLanguageProvider><AdminDashboard /><Toast /></AdminLanguageProvider>} />
        <Route path="/admin/supply" element={<AdminLanguageProvider><AdminSupply /><Toast /></AdminLanguageProvider>} />
        <Route path="/admin/operations" element={<AdminLanguageProvider><OperationsHealth /><Toast /></AdminLanguageProvider>} />
        <Route path="/admin/product-reviews" element={<AdminLanguageProvider><ProductReview admin /><Toast /></AdminLanguageProvider>} />
        <Route path="/admin/fulfilments" element={<AdminLanguageProvider><Fulfilments admin /><Toast /></AdminLanguageProvider>} />
        <Route path="/admin/supply-evidence" element={<AdminLanguageProvider><SupplyEvidence admin /><Toast /></AdminLanguageProvider>} />
        <Route path="/admin/commerce-metrics" element={<AdminLanguageProvider><CommerceMetrics /><Toast /></AdminLanguageProvider>} />
        <Route path="/admin/quotations" element={<AdminLanguageProvider><Quotations admin /><Toast /></AdminLanguageProvider>} />
        <Route path="/admin/trade-documents" element={<AdminLanguageProvider><TradeDocuments admin /><Toast /></AdminLanguageProvider>} />
        {/* Sign-up is a full-screen flow with its own compact header (Faire) */}
        <Route path="/register" element={<><Register /><Toast /></>} />
        <Route path="/auth/callback" element={<AuthCallback />} />

        {/* Public routes with header/footer */}
        <Route
          path="*"
          element={
            <>
              <PublicPageSeo />
              <LanguageRecommendation />
              <Header />
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/products" element={<ProductList />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/partners" element={<Partners />} />
                  <Route path="/partners/apply" element={<Partners />} />
                  <Route path="/partners/dashboard" element={<Partners />} />
                  <Route path="/partners/products" element={<Partners />} />
                  <Route path="/partners/referrals" element={<Partners />} />
                  <Route path="/partners/links" element={<Partners />} />
                  <Route path="/partners/earnings" element={<Partners />} />
                  <Route path="/partners/analytics" element={<Partners />} />
                  <Route path="/partners/payouts" element={<Partners />} />
                  <Route path="/partners/resources" element={<Partners />} />
                  <Route path="/partners/settings" element={<Partners />} />
                  <Route path="/buying-guide" element={<BuyingGuide />} />
                  <Route path="/wholesale" element={<Wholesale />} />
                  <Route path="/wholesale/:category" element={<Wholesale />} />
                  <Route path="/brands" element={<Brands />} />
                  <Route path="/brands/smily-method/products/:jan" element={<SmilyProductDetail />} />
                  <Route path="/brands/:brand" element={<BrandShop />} />
                  {/* Canonical product path: /products/{id}/{stable-slug} */}
                  <Route path="/products/:id/:slug?" element={<ProductDetail />} />
                  {/* Legacy /product/:id → canonical redirect (server rewrite serves the SPA) */}
                  <Route path="/product/:id" element={<LegacyProductRedirect />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/terms" element={<Legal kind="terms" />} />
                  <Route path="/privacy" element={<Legal kind="privacy" />} />
                  <Route path="/support" element={<CustomerSupport />} />
                  <Route path="/pending" element={<PendingApproval />} />
                  <Route path="/reset-password" element={<ResetPassword />} />

                  <Route path="/account" element={
                    <ProtectedRoute><MyAccount /></ProtectedRoute>
                  } />
                  <Route path="/wishlist" element={
                    <ProtectedRoute><Wishlist /></ProtectedRoute>
                  } />
                  <Route path="/order/:id/print" element={
                    <ProtectedRoute><OrderPrint /></ProtectedRoute>
                  } />
                  <Route path="/checkout" element={
                    <ProtectedRoute requireApproved><Checkout /></ProtectedRoute>
                  } />
                  <Route path="/quotations" element={<ProtectedRoute requireApproved><Quotations /></ProtectedRoute>} />
                  <Route path="/product-reviews" element={<ProtectedRoute requireApproved><ProductReview /></ProtectedRoute>} />
                  <Route path="/fulfilments" element={<ProtectedRoute><Fulfilments /></ProtectedRoute>} />
                  <Route path="/supply-availability" element={<ProtectedRoute requireApproved><SupplyEvidence /></ProtectedRoute>} />
                  <Route path="/trade-documents" element={<ProtectedRoute requireApproved><TradeDocuments /></ProtectedRoute>} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </main>
              <Footer />
              <Toast />
              <BuyerSupportWidget />
            </>
          }
        />
        </Routes>
        <ClientPreferences />
      </Suspense>
    </div>
  );
}

export default App;
